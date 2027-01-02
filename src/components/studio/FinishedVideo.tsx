'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, Volume1, VolumeX } from 'lucide-react';
import type { Attachment } from '@/types';
import { attachmentUrl } from '@/utils/attachments';
import { FOCUS } from './Choice';

const FRAMES = 6;

const clock = (seconds: number) => {
  // 5.04 seconds is a 5-second video; 4.99 played isn't 0:05 yet
  const s = Math.floor(seconds + 0.05);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Small pictures from along the video, read in the browser. Empty until they are there. */
function useFrames(id: string) {
  const [frames, setFrames] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let url = '';
    void (async () => {
      try {
        // ?raw=1: a page can't read the pixels of a file served from the storage's own domain
        const res = await fetch(`${attachmentUrl(id)}?raw=1`, { signal });
        if (!res.ok) return;
        const blob = await res.blob();
        if (signal.aborted) return;
        url = URL.createObjectURL(blob);
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        const once = (event: string) =>
          new Promise<void>((resolve, reject) => {
            video.addEventListener(event, () => resolve(), { once: true, signal });
            video.addEventListener('error', () => reject(new Error('unreadable video')), { once: true, signal });
          });
        const loaded = once('loadeddata');
        video.src = url;
        video.load();
        await loaded;
        const canvas = document.createElement('canvas');
        canvas.height = 126;
        canvas.width = Math.max(1, Math.round((126 * video.videoWidth) / video.videoHeight));
        const found: string[] = [];
        for (let i = 0; i < FRAMES && !signal.aborted; i++) {
          const moved = once('seeked');
          video.currentTime = ((i + 0.5) / FRAMES) * video.duration;
          await moved;
          canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
          found.push(canvas.toDataURL('image/jpeg', 0.7));
        }
        if (!signal.aborted) setFrames(found);
      } catch {
        // Trimming works without the pictures
      }
    })();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return frames;
}

interface FinishedVideoProps {
  video: Attachment;
  // The video's real shape, once it is known
  onShape?: (width: number, height: number) => void;
  // Keep the first seconds only. Missing while another video is being made: no trimming then
  onTrim?: (seconds: number) => void;
}

/** A finished video: the player, and the timeline to trim it. Give it the video's id as its key. */
export const FinishedVideo: React.FC<FinishedVideoProps> = ({ video, onShape, onTrim }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [shape, setShape] = useState('16 / 9');
  // The part to keep, in whole seconds (trimming works in those); null: the whole video
  const [range, setRange] = useState<[number, number] | null>(null);

  const whole = Math.max(1, Math.round(duration));
  const [start, end] = range ?? [0, whole];
  const endTime = end >= whole ? duration : end;

  // The picture-by-picture position, so the bar moves smoothly; stops at the end of the kept part
  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const tick = () => {
      const el = videoRef.current;
      if (el) {
        if (el.currentTime >= endTime) el.pause();
        setTime(Math.min(el.currentTime, endTime));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, endTime]);

  useEffect(() => {
    const onChange = () => setIsFull(document.fullscreenElement === boxRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const seek = (to: number) => {
    const el = videoRef.current;
    if (!el || !duration) return;
    el.currentTime = Math.min(Math.max(0, to), duration);
    setTime(el.currentTime);
  };

  const toggle = () => {
    const el = videoRef.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    if (el.currentTime < start || el.currentTime >= endTime - 0.05) seek(start);
    void el.play().catch(() => undefined);
  };

  const changeVolume = (to: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = to;
    el.muted = to === 0;
  };
  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.volume === 0) return changeVolume(1);
    el.muted = !el.muted;
  };

  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    const box = boxRef.current;
    if (box?.requestFullscreen) return void box.requestFullscreen().catch(() => undefined);
    // iPhones: only the video itself can fill the screen
    (videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };

  const played = duration ? (time / duration) * 100 : 0;
  const isSilent = isMuted || volume === 0;
  const icon = `flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 ${FOCUS}`;
  return (
    <>
      <div
        ref={boxRef}
        role="group"
        aria-label="Video player"
        style={{ '--shape': shape } as React.CSSProperties}
        className={`group/player relative mt-3.5 w-full overflow-hidden bg-black ${isFull ? '' : 'aspect-video rounded-[28px] border border-leo-line max-md:aspect-(--shape) max-md:max-h-[65dvh] max-md:rounded-[22px] max-md:border-0'}`}
      >
        <video
          ref={videoRef}
          // Some phones only show the first picture when a moment is asked for
          src={`${attachmentUrl(video.id)}#t=0.001`}
          playsInline
          preload="metadata"
          aria-label="Video created by Leo"
          onClick={toggle}
          onLoadedMetadata={(e) => {
            const { duration: d, videoWidth, videoHeight } = e.currentTarget;
            if (Number.isFinite(d)) setDuration(d);
            if (!videoWidth || !videoHeight) return;
            setShape(`${videoWidth} / ${videoHeight}`);
            onShape?.(videoWidth, videoHeight);
          }}
          onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setTime(duration)}
          onVolumeChange={(e) => {
            setVolume(e.currentTarget.volume);
            setIsMuted(e.currentTarget.muted);
          }}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full cursor-pointer object-contain"
        />
        {failed ? (
          <p role="alert" className="absolute inset-0 flex items-center justify-center bg-black/70 p-6 text-center text-sm text-white">The video couldn&apos;t be played here. You can still download it.</p>
        ) : (
          <>
            <button
              type="button"
              onClick={toggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className={`absolute left-1/2 top-1/2 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#f4f2f8]/95 text-[#0b0a10] transition hover:scale-105 hover:bg-white active:scale-95 max-md:h-14 max-md:w-14 ${FOCUS} ${isPlaying ? 'pointer-events-none opacity-0 focus-visible:opacity-100 group-hover/player:pointer-events-auto group-hover/player:opacity-100' : ''}`}
            >
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent pb-[5px] pl-[18px] pr-2.5 pt-12 text-white *:pointer-events-auto max-md:pb-0 max-md:pl-3 max-md:pr-0.5">
              <span className="mr-2.5 shrink-0 text-[13px] font-medium tabular-nums leading-9 max-md:text-xs">
                {clock(time)} / {clock(duration)}
              </span>
              <span className="relative flex h-9 min-w-0 flex-1 items-center">
                <span className="h-1 w-full overflow-hidden rounded-full bg-white/30" aria-hidden="true">
                  <span className="block h-full rounded-full bg-white" style={{ width: `${played}%` }} />
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.05}
                  value={time}
                  onChange={(e) => seek(Number(e.target.value))}
                  aria-label="Position in the video"
                  aria-valuetext={`${clock(time)} of ${clock(duration)}`}
                  className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
                <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full bg-white opacity-0 transition-opacity peer-hover:opacity-100 peer-focus-visible:opacity-100 peer-focus-visible:ring-2 peer-focus-visible:ring-leo-link" style={{ left: `${played}%` }} aria-hidden="true" />
              </span>
              <span className="group/volume ml-1.5 flex shrink-0 items-center max-md:hidden">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isSilent ? 0 : volume}
                  onChange={(e) => changeVolume(Number(e.target.value))}
                  aria-label="Volume"
                  // Phones have their own volume buttons
                  className="w-0 cursor-pointer accent-white opacity-0 transition-all focus-visible:w-16 focus-visible:opacity-100 group-hover/volume:w-16 group-hover/volume:opacity-100 max-md:hidden"
                />
                <button type="button" onClick={toggleMute} aria-label={isSilent ? 'Turn sound on' : 'Turn sound off'} className={icon}>
                  {isSilent ? <VolumeX className="h-4 w-4" /> : <Volume1 className="h-4 w-4" />}
                </button>
              </span>
              <button type="button" onClick={toggleFull} aria-label={isFull ? 'Leave full screen' : 'Full screen'} className={`${icon} -ml-1`}>
                {isFull ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              </button>
            </div>
          </>
        )}
      </div>

      {onTrim && !failed && (
        <TrimTimeline
          id={video.id}
          duration={duration}
          whole={whole}
          start={start}
          end={end}
          played={played}
          onChange={(from, to, shown) => {
            videoRef.current?.pause();
            setRange(from === 0 && to >= whole ? null : [from, to]);
            seek(shown);
          }}
          onSeek={seek}
          onReset={() => setRange(null)}
          onTrim={range ? () => onTrim(end) : undefined}
        />
      )}
    </>
  );
};

interface TrimTimelineProps {
  id: string;
  duration: number;
  // The video's length in whole seconds
  whole: number;
  start: number;
  end: number;
  // Position of the player, in percent
  played: number;
  // The kept part, and the moment to show
  onChange: (start: number, end: number, shown: number) => void;
  onSeek: (seconds: number) => void;
  onReset: () => void;
  // Missing while the whole video is kept
  onTrim?: () => void;
}

const TrimTimeline: React.FC<TrimTimelineProps> = ({ id, duration, whole, start, end, played, onChange, onSeek, onReset, onTrim }) => {
  const frames = useFrames(id);
  const stripRef = useRef<HTMLDivElement>(null);
  const place = (seconds: number) => (seconds >= whole ? 100 : (seconds / Math.max(duration, 1)) * 100);
  const left = place(start);
  const right = place(end);

  const secondsAt = (x: number) => {
    const box = stripRef.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - box.left) / box.width)) * duration;
  };
  const move = (edge: 'start' | 'end', seconds: number) => {
    if (!duration) return;
    const to = Math.round(seconds);
    // At least a second is kept
    if (edge === 'start') {
      const from = Math.min(Math.max(0, to), end - 1);
      if (from !== start) onChange(from, end, from);
    } else {
      const until = Math.max(Math.min(whole, to), start + 1);
      if (until !== end) onChange(start, until, until >= whole ? duration : until);
    }
  };

  return (
    <section aria-label="Trim" className="mt-4 rounded-[22px] border border-leo-line bg-leo-card px-3.5 pb-[13px] pt-3 max-md:mt-[15px] max-md:px-3 max-md:pb-3 max-md:pt-2.5">
      <div className="flex items-center justify-between leading-5">
        <h3 className="text-sm font-semibold text-leo-text/80">Trim</h3>
        <p className="text-[13px] tabular-nums text-leo-dim">
          {clock(start)} – {clock(end)}
        </p>
      </div>
      <div
        ref={stripRef}
        onPointerDown={(e) => {
          onSeek(secondsAt(e.clientX));
          // Fingers can slide along it, too
          if (e.pointerType === 'touch') e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => e.pointerType === 'touch' && e.currentTarget.hasPointerCapture(e.pointerId) && onSeek(secondsAt(e.clientX))}
        className="relative mt-2 h-16 cursor-pointer select-none rounded-xl max-md:mt-[5px] max-md:h-12 max-md:touch-pan-y"
      >
        <div className="grid h-full grid-cols-6 overflow-hidden rounded-xl bg-leo-side" aria-hidden="true">
          {frames.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- pictures read from the video in the browser
            <img key={i} src={src} alt="" draggable={false} className="h-full w-full object-cover" />
          ))}
        </div>
        {/* What is cut off */}
        <span className="absolute inset-y-0 left-0 rounded-l-xl bg-leo-bg/75" style={{ width: `${left}%` }} aria-hidden="true" />
        <span className="absolute inset-y-0 right-0 rounded-r-xl bg-leo-bg/75" style={{ width: `${100 - right}%` }} aria-hidden="true" />
        <span className="absolute inset-y-0 rounded-xl border-[3px] border-leo-text" style={{ left: `${left}%`, right: `${100 - right}%` }} aria-hidden="true" />
        {/* At either end the frame's own edge marks the place */}
        {played > 1 && played < 99 && <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-leo-text shadow-[0_0_0_1.5px_rgba(0,0,0,0.35)]" style={{ left: `${played}%` }} aria-hidden="true" />}
        <TrimHandle label="Start" at={left} value={start} min={0} max={end - 1} onDrag={(x) => move('start', secondsAt(x))} onStep={(by) => move('start', start + by)} />
        <TrimHandle label="End" at={right} value={end} min={start + 1} max={whole} onDrag={(x) => move('end', secondsAt(x))} onStep={(by) => move('end', end + by)} />
      </div>
      {onTrim && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <p role="status" className="min-w-[160px] flex-1 max-md:min-w-full text-xs leading-4 text-leo-muted">
            {start > 0 ? "Leo can only cut the end for now. Move the start back to 0:00 to trim." : `Keeps the first ${end} ${end === 1 ? 'second' : 'seconds'}, as a new video.`}
          </p>
          <button type="button" onClick={onReset} className={`h-10 rounded-xl px-3.5 text-sm font-medium text-leo-text/80 transition-colors hover:bg-leo-text/5 hover:text-leo-text ${FOCUS}`}>
            Reset
          </button>
          <button type="button" disabled={start > 0} onClick={onTrim} className={`h-10 rounded-xl bg-leo-text px-4 text-sm font-semibold text-leo-bg transition enabled:hover:bg-leo-text/90 enabled:active:scale-[0.97] disabled:opacity-45 ${FOCUS}`}>
            Trim video
          </button>
        </div>
      )}
    </section>
  );
};

const TrimHandle: React.FC<{ label: string; at: number; value: number; min: number; max: number; onDrag: (x: number) => void; onStep: (by: number) => void }> = ({ label, at, value, min, max, onDrag, onStep }) => (
  <div
    role="slider"
    tabIndex={0}
    aria-label={label}
    aria-valuemin={min}
    aria-valuemax={max}
    aria-valuenow={value}
    aria-valuetext={clock(value)}
    onPointerDown={(e) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onDrag(e.clientX)}
    onKeyDown={(e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      onStep(by);
    }}
    className={`absolute inset-y-0 w-7 -translate-x-1/2 cursor-ew-resize touch-none rounded-lg ${FOCUS}`}
    style={{ left: `${at}%` }}
  />
);
