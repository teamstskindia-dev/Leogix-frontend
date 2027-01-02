'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, ArrowRightLeft, ChevronLeft, Download, LayoutTemplate, Loader2, MessageSquare, Pencil, Play, Plus, RectangleVertical, RotateCw, Share, Sparkle, Video, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useIsMobile } from '@/hooks/useIsMobile';
import type { Attachment, ChatMessage } from '@/types';
import { IMAGE_ACCEPT, MAX_FILE_BYTES, attachmentDownloadUrl, attachmentUrl, formatBytes, isImageType, prepareForUpload, uploadFile } from '@/utils/attachments';
import { Notifications } from '../HeaderBar';
import { hasProPlan } from '../Sidebar';
import { Choice, FOCUS } from './Choice';
import { Choices, GENERATE, LABEL, NOTE, PANEL, PlanPill, SELECTED, UNSELECTED, Waves } from './ImageStudio';
import { FinishedVideo } from './FinishedVideo';
import { PhoneVideoResult } from './PhoneVideoResult';
import { DEFAULT_MOVEMENT, requestOf, shareImage } from './finishedImages';
import {
  ANOTHER_TAKE,
  CAMERA_MOVES,
  EXTEND,
  FREE_SECONDS,
  MAKE_VERTICAL,
  MORE_VIDEO_IDEAS,
  VIDEO_IDEAS,
  VIDEO_IDEA_FILTERS,
  VIDEO_LENGTHS,
  VIDEO_SIZES,
  VIDEO_SUGGESTIONS,
  PHONE_IDEA_COUNT,
  trimTo,
  videoRequestText,
  writtenVideoPrompt,
  type CameraMove,
  type StudioVideoOptions,
  type VideoIdeaFilter,
  type VideoLength,
  type VideoSize,
  type VideoSuggestion,
} from './videoContent';

interface VideoRequest {
  videoOptions: StudioVideoOptions;
  attachments: Attachment[];
}

interface VideoStudioProps {
  // The chat of the video being made or just made (empty before the first one)
  messages: ChatMessage[];
  isLoading: boolean;
  onGenerate: (prompt: string, request: VideoRequest) => void;
  // Change a finished video: the next video of the same chat
  onEdit: (prompt: string, request: VideoRequest) => void;
  // The same request again, in the same chat
  onRegenerate: (prompt: string, request: VideoRequest) => void;
  // Missing while payments are off on the backend
  onUpgrade?: () => void;
  onOpenChat?: () => void;
  // Phones: the back button of the studio's own header
  onBack: () => void;
}

type Slot = 'start' | 'end';

interface Frame {
  localId: string;
  file: File;
  previewUrl: string;
  attachment?: Attachment;
  error?: string;
}

const SEGMENT = 'grid rounded-2xl bg-leo-side p-1 max-md:bg-leo-card';
const segmentItem = (checked: boolean) => `h-10 rounded-xl text-sm font-semibold! ${checked ? 'bg-leo-text text-leo-bg' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'}`;

const finishedVideos = (messages: ChatMessage[]) =>
  messages.flatMap((m) => (m.role === 'assistant' ? (m.attachments ?? []) : [])).filter((a) => a.mimeType.startsWith('video/'));

const deleteUpload = (id: string) => void fetch(attachmentUrl(id), { method: 'DELETE' }).catch(() => {});

/** The video studio: describe a clip on the left, see it on the right (phones: one column). */
export const VideoStudio: React.FC<VideoStudioProps> = ({ messages, isLoading, onGenerate, onEdit, onRegenerate, onUpgrade, onOpenChat, onBack }) => {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const isPro = hasProPlan(user);
  const [prompt, setPrompt] = useState('');
  const [frames, setFrames] = useState<Partial<Record<Slot, Frame>>>({});
  const [frameError, setFrameError] = useState<string | null>(null);
  const [length, setLength] = useState<VideoLength>(5);
  const [size, setSize] = useState<VideoSize>('16:9');
  const [camera, setCamera] = useState<CameraMove>('push');
  const [hasSound, setHasSound] = useState(true);
  // What the video on screen was asked for with
  const [sent, setSent] = useState<{ prompt: string; request: VideoRequest } | null>(null);
  // "Keep browsing" hides the message over the preview; the video goes on being made
  const [isStatusHidden, setIsStatusHidden] = useState(false);
  // Phones: "Edit prompt" shows the form again instead of the finished video
  const [wantsForm, setWantsForm] = useState(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const showResultsRef = useRef(false);
  const uploadingRef = useRef(new Set<string>());
  const removedRef = useRef(new Set<string>());
  // Frames that went out with a request belong to its chat: they are never deleted from here
  const sentRef = useRef(new Set<string>());

  const { start, end } = frames;
  // The clip goes on being made on the server when the connection drops; the page then checks on it
  const isCreating = isLoading || !!messages.at(-1)?.generatingVideo;
  const request = messages.findLast((m) => m.role === 'user');
  // Phones: a screen of its own while a video is made
  const isPhoneCreating = isMobile && isCreating && !isStatusHidden && !!request;
  const wasPhoneCreatingRef = useRef(false);
  const isUploading = !!start && !start.attachment && !start.error;
  const isBlocked = isCreating || isUploading || !!start?.error;

  const patchFrame = (localId: string, change: Partial<Frame>) =>
    setFrames((prev) => {
      const slot = (['start', 'end'] as const).find((s) => prev[s]?.localId === localId);
      return slot ? { ...prev, [slot]: { ...prev[slot]!, ...change } } : prev;
    });

  const upload = async ({ localId, file: original }: Frame) => {
    if (uploadingRef.current.has(localId)) return;
    uploadingRef.current.add(localId);
    patchFrame(localId, { error: undefined });
    try {
      const file = await prepareForUpload(original);
      if (file.size > MAX_FILE_BYTES) throw new Error(`Too big (max ${formatBytes(MAX_FILE_BYTES)})`);
      const attachment = await uploadFile(file);
      if (removedRef.current.has(localId)) deleteUpload(attachment.id);
      else patchFrame(localId, { attachment });
    } catch (err) {
      patchFrame(localId, { error: (err as Error).message });
    } finally {
      uploadingRef.current.delete(localId);
    }
  };

  const addFrame = (slot: Slot, file?: File) => {
    if (!file) return;
    if (!isImageType(file.type)) return setFrameError('Only JPG, PNG, WebP and GIF pictures can be used.');
    setFrameError(null);
    const frame: Frame = { localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file, previewUrl: URL.createObjectURL(file) };
    setFrames((prev) => ({ ...prev, [slot]: frame }));
    // Video creation takes no end frame yet, so that one stays on this device
    if (slot === 'start') void upload(frame);
  };

  const removeFrame = (slot: Slot) => {
    const frame = frames[slot];
    if (!frame) return;
    URL.revokeObjectURL(frame.previewUrl);
    removedRef.current.add(frame.localId);
    // Uploaded but never sent: remove it from storage too
    if (frame.attachment && !sentRef.current.has(frame.attachment.id)) deleteUpload(frame.attachment.id);
    setFrames((prev) => ({ ...prev, [slot]: undefined }));
    setFrameError(null);
  };

  const swapFrames = () => {
    setFrames({ start: end, end: start });
    if (end && !end.attachment) void upload(end);
  };

  const pick = (idea: VideoSuggestion) => {
    setPrompt(idea.prompt);
    setCamera(idea.camera);
    // Phones: the keyboard would cover what was just filled in
    if (!isMobile) promptRef.current?.focus({ preventScroll: true });
    promptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const generate = () => {
    if (isBlocked) return;
    // Nothing described yet: the prompt is what is missing
    if (!prompt.trim() && !start?.attachment) return promptRef.current?.focus();
    const move = CAMERA_MOVES.find((c) => c.value === camera)!.camera;
    const text = videoRequestText(prompt.trim() || DEFAULT_MOVEMENT, camera, length);
    const request: VideoRequest = {
      videoOptions: { aspectRatio: size, audio: hasSound, ...(move ? { camera: move } : {}) },
      attachments: start?.attachment ? [start.attachment] : [],
    };
    request.attachments.forEach((a) => sentRef.current.add(a.id));
    send(onGenerate, text, request);
  };

  const send = (how: VideoStudioProps['onGenerate'], text: string, request: VideoRequest) => {
    setSent({ prompt: text, request });
    setIsStatusHidden(false);
    setWantsForm(false);
    showResultsRef.current = true;
    how(text, request);
  };

  // The latest finished video of the chat: it stays until the next one is made
  const shownVideo = finishedVideos(messages).at(-1);
  const hasPhoneResult = isMobile && !!shownVideo;
  const shownRequest = shownVideo && requestOf(messages, shownVideo);

  const editVideo = (wish: string, shape?: VideoSize) => {
    if (isCreating) return;
    // Keeps the shape and sound of the video it changes
    const made = (shownRequest?.videoOptions ?? sent?.request.videoOptions) as StudioVideoOptions | undefined;
    send(onEdit, wish, { videoOptions: { aspectRatio: shape ?? made?.aspectRatio ?? size, audio: made?.audio ?? hasSound }, attachments: [] });
  };

  // Asked as a new message of the chat: answering the old one again would delete its video at once.
  // A change is not asked for again, as it would be made on top of itself: another take instead
  const regenerate = () => {
    if (isCreating || !shownRequest) return;
    if (shownRequest.content !== messages.find((m) => m.role === 'user')?.content) return editVideo(ANOTHER_TAKE);
    const videoOptions = (shownRequest.videoOptions ?? sent?.request.videoOptions ?? { aspectRatio: size, audio: hasSound }) as StudioVideoOptions;
    send(onEdit, shownRequest.content, { videoOptions, attachments: shownRequest.attachments ?? [] });
  };

  // One column: the results are below the form, and on phones appear with the first request
  useEffect(() => {
    if (!showResultsRef.current || !messages.length) return;
    showResultsRef.current = false;
    if (window.matchMedia('(max-width: 1119px)').matches) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [messages]);

  // Phones: a camera move picked with an idea can be outside the part of the row in view
  useEffect(() => {
    const row = cameraRef.current;
    const choice = row?.querySelector<HTMLElement>('[aria-checked=true]');
    if (!isMobile || !row || !choice) return;
    const left = choice.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (left < 0 || left + choice.offsetWidth > row.clientWidth) row.scrollBy({ left: left - (row.clientWidth - choice.offsetWidth) / 2, behavior: 'smooth' });
  }, [camera, isMobile, isPhoneCreating]);

  // Phones: from the creating screen to the video, the error, or the page behind "Keep browsing"
  useEffect(() => {
    if (wasPhoneCreatingRef.current && !isPhoneCreating) resultsRef.current?.scrollIntoView({ block: 'start' });
    wasPhoneCreatingRef.current = isPhoneCreating;
  }, [isPhoneCreating]);

  const generateLabel = (
    <>
      {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkle className="h-4 w-4" />}
      {isCreating ? 'Creating…' : `Generate ${length}-second video`}
    </>
  );

  const phoneHeader = (
      <header className="relative flex h-[46px] items-center justify-between md:hidden">
        <button type="button" onClick={hasPhoneResult && wantsForm ? () => setWantsForm(false) : onBack} aria-label="Back" className={`flex h-[46px] w-[46px] items-center justify-center rounded-2xl border border-leo-line bg-leo-card text-leo-text transition active:scale-95 ${FOCUS}`}>
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-lg font-semibold leading-6 text-leo-text">Video studio</h1>
        <PlanPill isPro={isPro} onUpgrade={onUpgrade} />
      </header>
  );

  if (isPhoneCreating) {
    return (
      <PhoneCreating
        header={phoneHeader}
        prompt={writtenVideoPrompt(request.content)}
        aspectRatio={((request.videoOptions ?? sent?.request.videoOptions)?.aspectRatio as VideoSize | undefined) ?? size}
        video={shownVideo}
        startFrame={request.attachments?.find((a) => a.mimeType.startsWith('image/'))}
        onHide={() => setIsStatusHidden(true)}
      />
    );
  }

  const retry = sent ? () => send(onRegenerate, sent.prompt, sent.request) : undefined;
  if (hasPhoneResult && !wantsForm) {
    return (
      <PhoneVideoResult
        key={shownVideo.id}
        header={phoneHeader}
        video={shownVideo}
        messages={messages}
        isCreating={isCreating}
        creatingPill={<CreatingPill onClick={() => setIsStatusHidden(false)} className="left-3 top-3" />}
        recent={<RecentVideos refreshKey={isCreating} />}
        onEdit={editVideo}
        onRetry={retry}
        onOpenChat={onOpenChat}
        onEditPrompt={() => setWantsForm(true)}
      />
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col md:contents">
      <div className="min-w-0 flex-1 overflow-y-auto px-4 pb-6 pt-[max(14px,env(safe-area-inset-top))] sm:px-6 md:px-10 md:pb-12 md:pt-[25px]">
        {phoneHeader}
        <header className="hidden items-center gap-3 md:flex md:h-11">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-leo-line bg-leo-card text-leo-text">
            <Video className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-semibold leading-[26px] text-leo-text">Video studio</h1>
            <p className="mt-1 text-sm leading-[18px] text-leo-muted">Turn an idea or a photo into a short video. Leo handles the rest.</p>
          </div>
          <PlanPill isPro={isPro} onUpgrade={onUpgrade} />
          <Notifications />
        </header>

        <div className="mt-3.5 grid gap-6 max-md:gap-4 md:mt-5 min-[1120px]:grid-cols-[384px_minmax(0,1fr)] min-[1120px]:items-start min-[1120px]:gap-[18px]">
          {/* ---------- Create a video ---------- */}
          <form
            id="video-form"
            aria-label="Create a video"
            onSubmit={(e) => {
              e.preventDefault();
              generate();
            }}
            className={`${PANEL} min-w-0 overflow-hidden max-md:overflow-visible max-md:rounded-none max-md:border-0 max-md:bg-transparent`}
          >
            <div className="leo-studio leo-studio-video relative h-24 overflow-hidden rounded-[28px] px-[18px] pt-[22px] text-white md:h-[93px] md:rounded-none md:px-[21px] md:pt-[18px]">
              <div className="max-md:hidden">
                <Waves />
              </div>
              <PhoneWaves />
              <h2 className="relative text-2xl font-semibold leading-[30px] md:leading-8">Create a video</h2>
              <p className="relative text-base leading-6">From a prompt, a photo, or both</p>
            </div>

            <div className="pt-[17px] md:px-[19px] md:pb-4">
              <label htmlFor="video-prompt" className={`${LABEL} max-md:mb-1.5`}>
                Prompt
              </label>
              <textarea
                id="video-prompt"
                ref={promptRef}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    generate();
                  }
                }}
                placeholder="Describe what happens in the video…"
                className="block h-[116px] w-full resize-none rounded-[20px] border border-leo-line bg-leo-card px-[15px] py-3 text-[15px] leading-[23px] text-leo-text outline-none transition-colors placeholder:text-leo-dim focus:border-leo-dim max-md:h-[122px] max-md:py-[13px] max-md:text-base md:rounded-[18px] md:bg-leo-side"
              />

              <div className={`${LABEL} mt-[23px] max-md:mb-[7px] max-md:mt-5`} id="video-frames">
                Frames <span className="font-normal text-leo-dim">(optional)</span>
              </div>
              <div role="group" aria-labelledby="video-frames" className="grid grid-cols-[minmax(0,1fr)_36px_minmax(0,1fr)] items-center gap-2">
                <FrameTile label="Start frame" frame={start} isUploading={isUploading} onAdd={(file) => addFrame('start', file)} onRemove={() => removeFrame('start')} />
                <button type="button" onClick={swapFrames} disabled={!start && !end} aria-label="Swap start and end frame" title="Swap start and end frame" className={`relative flex h-9 w-9 items-center justify-center rounded-full border border-leo-line bg-leo-text/[0.04] text-leo-text/80 transition after:absolute after:-inset-1 enabled:hover:border-leo-dim enabled:hover:text-leo-text enabled:active:scale-95 ${FOCUS}`}>
                  <ArrowRightLeft className="h-3.5 w-3.5 max-md:hidden" />
                  <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 md:hidden" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2.5 4.2H12L9.8 2M11.5 9.8H2L4.2 12" />
                  </svg>
                </button>
                <FrameTile label="End frame" frame={end} onAdd={(file) => addFrame('end', file)} onRemove={() => removeFrame('end')} />
              </div>
              {(frameError || start?.error) && <p role="alert" className="mt-1.5 text-xs leading-4 text-rose-600 dark:text-rose-400">{frameError ?? start?.error}</p>}
              {end && (
                <p role="status" className={NOTE}>
                  End frames aren&apos;t used yet. {start ? 'Your video begins with the start frame.' : 'Swap to begin with this photo instead.'}
                </p>
              )}

              <div className="grid grid-cols-[143fr_187fr] gap-3.5 max-md:-mb-[3px] max-md:grid-cols-[157fr_189fr] max-md:gap-3">
                <Choices label="Length" className={`${SEGMENT} grid-cols-2 max-md:mt-0.5 max-md:gap-1`}>
                  {VIDEO_LENGTHS.map((n) => (
                    <Choice key={n} checked={length === n} onSelect={() => setLength(n)} className={segmentItem(length === n)}>
                      {n} sec
                    </Choice>
                  ))}
                </Choices>
                <Choices label="Size" className={`${SEGMENT} grid-cols-3 max-md:mt-0.5 max-md:gap-1`}>
                  {VIDEO_SIZES.map((s) => (
                    <Choice key={s} checked={size === s} onSelect={() => setSize(s)} className={segmentItem(size === s)}>
                      {s}
                    </Choice>
                  ))}
                </Choices>
              </div>
              {!isPro && length > FREE_SECONDS && (
                <p role="status" className={NOTE}>{length} seconds needs the Pro plan. On the Free plan your video will be {FREE_SECONDS} seconds.</p>
              )}

              <Choices
                label="Camera"
                listRef={cameraRef}
                // Phones: a row to swipe
                className="leo-swipe flex gap-2 max-md:-mx-4 max-md:-mb-1 max-md:-mt-0.5 max-md:overflow-x-auto max-md:px-4 max-md:py-1 sm:max-md:-mx-6 sm:max-md:px-6 md:flex-wrap"
              >
                {CAMERA_MOVES.map((c) => (
                  <Choice key={c.value} checked={camera === c.value} onSelect={() => setCamera(c.value)} className={`h-11 rounded-[14px] border px-[13px] text-[13px] max-md:shrink-0 max-md:whitespace-nowrap max-md:px-[15px] max-md:text-sm ${camera === c.value ? SELECTED : UNSELECTED}`}>
                    {c.label}
                  </Choice>
                ))}
              </Choices>

              <button
                type="button"
                role="switch"
                aria-checked={hasSound}
                onClick={() => setHasSound(!hasSound)}
                className={`mt-[18px] flex h-[46px] w-full items-center justify-between rounded-2xl border border-leo-line bg-leo-card px-3.5 text-sm font-medium text-leo-text transition-colors hover:border-leo-dim max-md:h-[50px] max-md:text-[15px] md:bg-leo-side ${FOCUS}`}
              >
                Add sound
                <span className={`flex h-[26px] w-11 items-center rounded-full p-[3px] transition-colors ${hasSound ? 'bg-leo-text' : 'bg-leo-text/20'}`} aria-hidden="true">
                  <span className={`h-5 w-5 rounded-full transition-transform ${hasSound ? 'translate-x-[18px] bg-leo-bg' : 'bg-white'}`} />
                </span>
              </button>

              <button type="submit" disabled={isBlocked} className={`${GENERATE} mt-[18px] hidden md:flex`}>
                {generateLabel}
              </button>
              {!isPro && <p className="mt-2.5 text-center text-xs leading-4 text-leo-dim max-md:hidden">Counts toward your free plan limit</p>}

              {(messages.length === 0 || hasPhoneResult) && <PhoneSuggestions onPick={pick} />}
            </div>
          </form>

          {/* ---------- Results ---------- */}
          <div className="min-w-0">
            {/* Phones, editing the prompt of a finished video: the form as it was before that video */}
            {!hasPhoneResult && (
              <Results
                sectionRef={resultsRef}
                messages={messages}
                isCreating={isCreating}
                onSuggestion={pick}
                video={shownVideo}
                videoRequest={shownRequest}
                isStatusHidden={isStatusHidden}
                onHideStatus={setIsStatusHidden}
                onEdit={editVideo}
                onRegenerate={regenerate}
                onRetry={retry}
                onOpenChat={onOpenChat}
              />
            )}
            {messages.length === 0 || hasPhoneResult ? <Ideas isMobile={isMobile} prompt={prompt} onPick={pick} /> : <RecentVideos refreshKey={isCreating} hide={shownVideo?.id} />}
          </div>
        </div>
      </div>

      {/* Phones: always in reach, below the part that scrolls */}
      <div className="shrink-0 border-t border-leo-line bg-leo-bg px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 sm:px-6 md:hidden">
        <button type="submit" form="video-form" disabled={isBlocked} className={`${GENERATE} flex`}>
          {generateLabel}
        </button>
      </div>
    </div>
  );
};

/** Phones: the lines and the light on the banner, as in the phone design. */
const PhoneWaves: React.FC = () => (
  <svg viewBox="0 0 358 96" preserveAspectRatio="none" className="absolute inset-0 h-full w-full md:hidden" fill="none" stroke="#fff" aria-hidden="true">
    <defs>
      <linearGradient id="video-wave" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff" stopOpacity="0.16" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <g fill="url(#video-wave)" stroke="none">
      <path d="M0 23C28 4 48 13 76 29S120 39 150 42S205 60 235 75H0Z" />
      <path d="M0 66C80 64 110 40 165 41C215 42 225 62 278 63S330 65 358 68V96H0Z" />
      <path d="M220 51C245 32 258 20 280 20S325 27 358 24V50H220Z" />
    </g>
    {[
      ['M0 23C28 4 48 13 76 29S120 39 150 42', 0.12],
      ['M0 66C80 64 110 40 165 41C215 42 225 62 278 63S330 65 358 68', 0.18],
      ['M88 0C130 14 175 10 215 17C280 29 300 49 358 50', 0.13],
      ['M124 0C150 26 168 29 190 23C230 12 262 20 284 11S300 4 310 0', 0.15],
      ['M220 51C245 32 258 20 280 20S325 27 358 24', 0.24],
    ].map(([d, opacity]) => (
      <path key={d} d={d as string} strokeOpacity={opacity} vectorEffect="non-scaling-stroke" />
    ))}
  </svg>
);

/** Phones: scenes to start from. Larger screens have them in the empty results panel. */
const PhoneSuggestions: React.FC<{ onPick: (suggestion: VideoSuggestion) => void }> = ({ onPick }) => (
  <div role="group" aria-labelledby="video-suggestions" className="mt-4 md:hidden">
    <h3 id="video-suggestions" className={`${LABEL} mb-1.5!`}>
      Or try one of these
    </h3>
    <div className="flex flex-col gap-2">
      {VIDEO_SUGGESTIONS.map((s) => (
        <button
          key={s.prompt}
          type="button"
          onClick={() => onPick(s)}
          className={`flex min-h-[58px] items-center gap-3 rounded-[18px] border border-leo-line bg-leo-card py-2 pl-2 pr-3 text-left text-sm font-medium leading-[19px] text-leo-text transition active:scale-[0.99] ${FOCUS}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image} alt="" className="h-10 w-16 shrink-0 rounded-[10px] object-cover" />
          <span className="min-w-0 flex-1">{s.prompt}</span>
        </button>
      ))}
    </div>
  </div>
);

/** The first or last picture of the video: an empty tile to add one, or the picture itself. */
const FrameTile: React.FC<{ label: string; frame?: Frame; isUploading?: boolean; onAdd: (file?: File) => void; onRemove: () => void }> = ({ label, frame, isUploading, onAdd, onRemove }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!frame) onAdd(e.dataTransfer.files[0]);
      }}
      className="h-[92px] min-w-0 max-md:h-[88px]"
    >
      {frame ? (
        <div className={`relative h-full overflow-hidden rounded-[18px] border ${frame.error ? 'border-rose-500' : 'border-leo-line'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
          <img src={frame.previewUrl} alt={`${label}: ${frame.file.name}`} className="h-full w-full object-cover" />
          <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium leading-4 text-white">{label}</span>
          {isUploading && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
              <Loader2 className="h-5 w-5 animate-spin" aria-label="Uploading" />
            </span>
          )}
          <button type="button" onClick={onRemove} aria-label={`Remove ${label.toLowerCase()}`} className={`absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 ${FOCUS}`}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => fileRef.current?.click()} className={`flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-[18px] border border-dashed border-leo-text/25 text-[13px] font-medium leading-[18px] text-leo-text/80 transition-colors hover:border-leo-text/50 hover:bg-leo-text/5 ${FOCUS}`}>
          <Plus className="h-4 w-4" />
          {label}
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        aria-label={label}
        onChange={(e) => {
          onAdd(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
};

interface ResultsProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  messages: ChatMessage[];
  isCreating: boolean;
  // The latest finished video, and what it was asked for with
  video?: Attachment;
  videoRequest?: ChatMessage;
  isStatusHidden: boolean;
  onHideStatus: (hidden: boolean) => void;
  onSuggestion: (suggestion: VideoSuggestion) => void;
  onEdit: (wish: string, shape?: VideoSize) => void;
  onRegenerate: () => void;
  // The request that failed, again
  onRetry?: () => void;
  onOpenChat?: () => void;
}

const ACTION = `flex h-11 items-center gap-2.5 rounded-[14px] border px-[15px] text-sm font-medium transition enabled:active:scale-[0.98] ${FOCUS}`;
const ACTION_PLAIN = 'border-leo-line bg-leo-card text-leo-text/90 enabled:hover:border-leo-dim enabled:hover:text-leo-text';
const ACTION_MAIN = 'border-leo-text bg-leo-text px-[19px]! font-semibold! text-leo-bg hover:bg-leo-text/90';

/** The right side: suggestions at first, then the video being made, the finished one or an error. */
const Results: React.FC<ResultsProps> = ({ sectionRef, messages, isCreating, video, videoRequest, isStatusHidden, onHideStatus, onSuggestion, onEdit, onRegenerate, onRetry, onOpenChat }) => {
  const [words, setWords] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  // Which video turned out taller than wide
  const [verticalId, setVerticalId] = useState<string | null>(null);
  const wordsRef = useRef<HTMLInputElement>(null);
  const request = messages.findLast((m) => m.role === 'user');
  const last = messages.at(-1);
  const reply = last?.role === 'assistant' ? last : undefined;
  const text = reply?.content.replace(/^⚠️\s*/, '').trim();

  if (!request) {
    return (
      // Phones: the ideas come right after the form
      <section ref={sectionRef} aria-label="Results" className="scroll-mt-4 max-md:hidden">
        <h2 className="text-xl font-semibold leading-6 text-leo-text">Ready when you are</h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-leo-dim">Nothing yet. Your video shows up here.</p>
        <div className={`${PANEL} mt-3.5 flex flex-col items-center px-4 py-7`}>
          <span className="flex h-[55px] w-[62px] items-center justify-center rounded-[20px] border border-leo-line bg-leo-text/[0.04] text-leo-text/80">
            <Video className="h-6 w-6" />
          </span>
          <h3 className="mt-[15px] text-center text-[22px] font-semibold leading-[30px] text-leo-text">Your video will appear here</h3>
          <p className="mt-0.5 text-center text-[15px] leading-[22px] text-leo-muted">Describe a scene, add a start frame, or try one of these.</p>
          <div className="mt-[17px] flex w-full max-w-[460px] flex-col gap-2.5">
            {VIDEO_SUGGESTIONS.map((s) => (
              <button
                key={s.prompt}
                type="button"
                onClick={() => onSuggestion(s)}
                className={`group flex min-h-[58px] items-center gap-3 rounded-[18px] border border-leo-line bg-leo-text/[0.03] py-2 pl-2 pr-4 text-left text-sm font-medium leading-[19px] text-leo-text transition hover:border-leo-dim hover:bg-leo-text/[0.07] active:scale-[0.99] ${FOCUS}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image} alt="" className={`h-10 w-16 shrink-0 rounded-[10px] object-cover`} />
                <span className="flex-1">{s.prompt}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-leo-muted transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // The last request made no video: said on its own, or above the video that is still there
  const hasFailed = !isCreating && !reply?.attachments?.some((a) => a.id === video?.id);
  const note = text?.replace(/^[^.!?।]*[.!?।]+\s*/, '');
  const failure = text || 'No video was made.';
  const retry = (
    <div className="mt-3.5 flex flex-wrap gap-2">
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${ACTION} ${ACTION_PLAIN}`}>
          <RotateCw className="h-3.5 w-3.5" />
          Try again
        </button>
      )}
      {onOpenChat && (
        <button type="button" onClick={onOpenChat} className={`${ACTION} ${ACTION_PLAIN}`}>
          <MessageSquare className="h-3.5 w-3.5" />
          Open chat
        </button>
      )}
    </div>
  );
  const title = isCreating ? 'Creating…' : video ? 'Your video' : reply?.isError ? "That didn't work" : 'No video this time';
  const canUse = !!video && !isCreating;
  // The picture the video starts from, blurred behind the message while it is made
  const startFrame = request.attachments?.find((a) => a.mimeType.startsWith('image/'));

  const edit = (wish: string, shape?: VideoSize) => {
    setNotice(null);
    onEdit(wish, shape);
  };
  const apply = () => {
    if (!canUse) return;
    if (!words.trim()) return wordsRef.current?.focus();
    setWords('');
    edit(words.trim());
  };
  const share = async () => {
    if (!video) return;
    setNotice(null);
    setNotice(await shareImage(video, 'video'));
  };

  const panel = `${PANEL} relative mt-3.5 flex min-h-[320px] flex-col items-center justify-center overflow-hidden md:min-h-[391px]`;
  return (
    <section ref={sectionRef} aria-label="Results" className="scroll-mt-4 max-md:mt-2">
      <div className="flex items-center justify-between gap-4">
        <div className="max-w-[516px] min-w-0">
          <h2 className="text-xl font-semibold leading-6 text-leo-text" aria-live="polite">
            {title}
          </h2>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-[17px] text-leo-dim">{writtenVideoPrompt((canUse && videoRequest ? videoRequest : request).content)}</p>
        </div>
        {canUse && (
          <button type="button" onClick={onRegenerate} className={`${ACTION} ${ACTION_PLAIN} h-10! shrink-0`}>
            <RotateCw className="h-3.5 w-3.5" />
            Regenerate
          </button>
        )}
      </div>
      {hasFailed && video && (
        <div role="alert" className="mt-3.5 rounded-[20px] border border-leo-line bg-leo-card p-4">
          <p className="flex items-start gap-2.5 text-sm leading-5 text-leo-text">
            <AlertCircle className={`mt-0.5 h-4 w-4 shrink-0 ${reply?.isError ? 'text-rose-500' : 'text-leo-dim'}`} />
            <span>{failure} Your last video is still here.</span>
          </p>
          {retry}
        </div>
      )}

      {isCreating && isStatusHidden && video ? (
        // "Keep browsing" with a video there already: it can be watched meanwhile
        <div className="relative">
          <FinishedVideo key={video.id} video={video} />
          <CreatingPill onClick={() => onHideStatus(false)} className="left-4 top-4" />
        </div>
      ) : isCreating ? (
        <div className={`${panel} bg-[#0d0a10]! p-4`}>
          <MakingBackdrop video={video} startFrame={startFrame} />
          {isStatusHidden ? (
            <CreatingPill onClick={() => onHideStatus(false)} className="bottom-4 left-4" />
          ) : (
            <MakingCard onHide={() => onHideStatus(true)} />
          )}
        </div>
      ) : video ? (
        <FinishedVideo key={video.id} video={video} onShape={(width, height) => setVerticalId(height > width ? video.id : null)} onTrim={(seconds) => edit(trimTo(seconds))} />
      ) : (
        <div className={`${panel} p-4`}>
          <div role={reply?.isError ? 'alert' : undefined} className="flex max-w-[420px] flex-col items-center text-center">
            <AlertCircle className={`h-7 w-7 ${reply?.isError ? 'text-rose-500' : 'text-leo-dim'}`} />
            <p className="mt-3 text-base leading-6 text-leo-text">{failure}</p>
          </div>
        </div>
      )}

      {(isCreating || video) && (
        <div className={`transition-opacity ${canUse ? '' : 'opacity-45'}`}>
          <div role="group" aria-label="Video actions" className="mt-[17px] flex flex-wrap gap-2">
            <button type="button" disabled={!canUse} onClick={() => edit(EXTEND)} className={`${ACTION} ${ACTION_PLAIN}`}>
              <Plus className="h-3.5 w-3.5" />
              Extend 5 sec
            </button>
            <button type="button" disabled={!canUse} onClick={() => edit(ANOTHER_TAKE)} className={`${ACTION} ${ACTION_PLAIN}`}>
              <LayoutTemplate className="h-3.5 w-3.5" />
              Variations
            </button>
            <button type="button" disabled={!canUse} onClick={() => (verticalId === video?.id ? setNotice('This video is already vertical.') : edit(MAKE_VERTICAL, '9:16'))} className={`${ACTION} ${ACTION_PLAIN}`}>
              <RectangleVertical className="h-3.5 w-3.5" />
              Make vertical
            </button>
            <button type="button" disabled={!canUse} onClick={() => void share()} className={`${ACTION} ${ACTION_PLAIN}`}>
              <Share className="h-3.5 w-3.5" />
              Share
            </button>
            {video && canUse ? (
              <a href={attachmentDownloadUrl(video.id)} download={video.name} className={`${ACTION} ${ACTION_MAIN}`}>
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            ) : (
              <button type="button" disabled className={`${ACTION} ${ACTION_MAIN}`}>
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}
          </div>
          {notice && <p role="status" className="mt-2 text-sm leading-5 text-leo-muted">{notice}</p>}
          <form
            aria-label="Change the video"
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
            className="mt-[18px] flex h-16 items-center gap-3 rounded-[20px] border border-leo-line bg-leo-card pl-[18px] pr-[9px] transition-colors focus-within:border-leo-dim"
          >
            <Pencil className="h-4 w-4 shrink-0 text-leo-text/80" />
            <input
              ref={wordsRef}
              value={words}
              onChange={(e) => setWords(e.target.value)}
              disabled={!canUse}
              aria-label="Change it in words"
              placeholder="Change it in words, e.g. “make it golden hour”"
              className="h-full min-w-0 flex-1 truncate bg-transparent text-[15px] text-leo-text outline-none placeholder:text-leo-dim max-md:text-base"
            />
            <button type="submit" disabled={!canUse} className={`h-11 shrink-0 rounded-[14px] bg-leo-text px-[18px] text-sm font-semibold text-leo-bg transition enabled:hover:bg-leo-text/90 enabled:active:scale-[0.97] ${FOCUS}`}>
              Apply
            </button>
          </form>
        </div>
      )}
      {/* Nothing was made: try again, or read on in the chat */}
      {hasFailed && !video && retry}
      {/* What Leo added after "Here's your video!", e.g. why it is shorter than asked */}
      {canUse && !hasFailed && note && <p className="mt-3 text-sm leading-5 text-leo-muted">{note}</p>}
    </section>
  );
};

/** What the video starts from (or the one being changed), blurred while it is made. */
const MakingBackdrop: React.FC<{ video?: Attachment; startFrame?: Attachment }> = ({ video, startFrame }) =>
  video ? (
    <video src={`${attachmentUrl(video.id)}#t=0.001`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover blur-[36px] brightness-[0.65]" />
  ) : startFrame ? (
    // eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API
    <img src={attachmentUrl(startFrame.id)} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover blur-[36px] brightness-[0.65] saturate-[1.15]" />
  ) : (
    <div className="leo-making absolute inset-0" aria-hidden="true" />
  );

// Width over height
const SHAPES: Record<VideoSize, number> = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1 };

interface PhoneCreatingProps {
  header: React.ReactNode;
  prompt: string;
  aspectRatio: VideoSize;
  video?: Attachment;
  startFrame?: Attachment;
  onHide: () => void;
}

/** Phones, while a video is made: the prompt, its blurred preview and what Leo is doing. */
const PhoneCreating: React.FC<PhoneCreatingProps> = ({ header, prompt, aspectRatio, video, startFrame, onHide }) => {
  const [asked, setAsked] = useState(false);
  const shape = SHAPES[aspectRatio] ?? SHAPES['16:9'];
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="min-w-0 flex-1 overflow-y-auto px-4 pb-6 pt-[max(14px,env(safe-area-inset-top))] sm:px-6">
        {header}
        <p className="mt-3.5 whitespace-pre-line text-sm leading-[20.5px] text-leo-muted [overflow-wrap:anywhere]">{prompt}</p>
        {/* Tall shapes are narrower, so the card below stays in view */}
        <div
          aria-hidden="true"
          className="relative isolate mx-auto mt-4 max-w-full overflow-hidden rounded-[20px] bg-[#0d0a10]"
          style={{ aspectRatio: shape, width: `calc(max(46dvh, 200px) * ${shape})` }}
        >
          <MakingBackdrop video={video} startFrame={startFrame} />
          {(video || startFrame) && <div className="absolute inset-0 bg-[#0b0a10]/35" />}
        </div>
        <section aria-label="Making your video" className="mt-4 rounded-[22px] border border-leo-line bg-leo-card px-[18px] pb-[18px] pt-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-chart-transparent.png" alt="" className="mx-auto h-10 w-10 object-contain" />
          <p role="status" className="mt-1 text-lg font-semibold leading-6 text-leo-text">Leo is making your video…</p>
          <p className="mt-0.5 text-[13px] leading-[19px] text-leo-muted">Videos take a few minutes. We&apos;ll let you know when it&apos;s ready.</p>
          {/* There is no progress value to show, so the bar only moves */}
          <div role="progressbar" aria-label="Making your video" className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-leo-text/10">
            <div className="leo-progress h-full w-2/5 rounded-full bg-leo-text" />
          </div>
        </section>
        {asked && <p role="status" className="mt-3 text-center text-[13px] leading-[18px] text-leo-muted">Notifications aren&apos;t available yet. You will find the video in Recent and in your Library.</p>}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2.5 border-t border-leo-line bg-leo-bg px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 sm:px-6">
        <button type="button" onClick={onHide} className={`h-[52px] rounded-[18px] border border-leo-line text-[15px] font-semibold text-leo-text transition active:scale-[0.98] ${FOCUS}`}>
          Keep browsing
        </button>
        <button type="button" onClick={() => setAsked(true)} className={`h-[52px] rounded-[18px] bg-leo-text text-[15px] font-semibold text-leo-bg transition active:scale-[0.98] dark:bg-white dark:text-[#14121a] ${FOCUS}`}>
          Notify me
        </button>
      </div>
    </div>
  );
};

const CreatingPill: React.FC<{ onClick: () => void; className: string }> = ({ onClick, className }) => (
  <button type="button" onClick={onClick} className={`absolute z-10 flex h-10 items-center gap-2 rounded-full bg-[#0b0a10]/70 px-4 text-[13px] font-medium text-[#f4f2f8] transition-colors hover:bg-[#0b0a10]/90 ${FOCUS} ${className}`}>
    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
    Creating…
  </button>
);

/** Over the preview while the video is made. There is no progress value to show, so the bar only moves. */
const MakingCard: React.FC<{ onHide: () => void }> = ({ onHide }) => {
  const [asked, setAsked] = useState(false);
  return (
    <div className="relative w-full max-w-[430px] rounded-[22px] border border-leo-line bg-leo-card/90 px-5 pb-[19px] pt-[22px] text-center dark:bg-[#0f0b13]/90">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-chart-transparent.png" alt="" className="mx-auto h-[42px] w-[42px] object-contain" />
      <p role="status" className="mt-2 text-xl font-semibold leading-[26px] text-leo-text">Leo is making your video…</p>
      <p className="mt-0.5 text-sm leading-[19px] text-leo-muted">Videos take a few minutes. You can leave this page; we&apos;ll let you know when it&apos;s ready.</p>
      <div role="progressbar" aria-label="Making your video" className="mx-1 mt-[15px] h-1.5 overflow-hidden rounded-full bg-leo-text/10">
        <div className="leo-progress h-full w-2/5 rounded-full bg-leo-text" />
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" onClick={() => setAsked(true)} className={`h-[42px] rounded-[14px] bg-leo-text px-4 text-sm font-semibold text-leo-bg transition hover:bg-leo-text/90 active:scale-[0.98] ${FOCUS}`}>
          Notify me
        </button>
        <button type="button" onClick={onHide} className={`h-[42px] rounded-[14px] border border-leo-line px-4 text-sm font-medium text-leo-text transition hover:border-leo-dim hover:bg-leo-text/5 active:scale-[0.98] ${FOCUS}`}>
          Keep browsing
        </button>
      </div>
      {asked && <p role="status" className="mt-2.5 text-xs leading-4 text-leo-muted">Notifications aren&apos;t available yet. You will find the video in Recent and in your Library.</p>}
    </div>
  );
};

/** "Need an idea?": scenes by category; one fills in its prompt and camera move. */
const Ideas: React.FC<{ isMobile: boolean; prompt: string; onPick: (idea: VideoSuggestion) => void }> = ({ isMobile, prompt, onPick }) => {
  const [filter, setFilter] = useState<VideoIdeaFilter>('All');
  const [showMore, setShowMore] = useState(false);
  const matches = (idea: { category: string }) => filter === 'All' || idea.category === filter;
  // Phones start with fewer, the others come with "Show more ideas"
  const all = [...VIDEO_IDEAS, ...MORE_VIDEO_IDEAS].filter(matches);
  const first = isMobile ? all.slice(0, PHONE_IDEA_COUNT) : VIDEO_IDEAS.filter(matches);
  const more = isMobile ? all.slice(PHONE_IDEA_COUNT) : MORE_VIDEO_IDEAS.filter(matches);
  const shown = [...first, ...(showMore ? more : [])];
  return (
    <section aria-labelledby="video-ideas" className="@container md:mt-[25px]">
      <h2 id="video-ideas" className="text-base font-semibold leading-6 text-leo-text md:text-xl md:leading-6">
        Need an idea?
      </h2>
      <p className="mt-px text-[13px] leading-5 text-leo-dim md:mt-0.5 md:text-base md:leading-[22px]">
        {isMobile ? 'Tap one to use its prompt and camera move.' : 'Tap one to use its prompt and camera move. New ideas are added by the Leogix team.'}
      </p>
      <div role="group" aria-label="Filter ideas" className="leo-swipe -mx-4 mt-[3px] flex gap-1.5 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 md:mx-0 md:mt-[11px] md:py-0.5 md:flex-wrap md:px-0">
        {VIDEO_IDEA_FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setFilter(name)}
            aria-pressed={filter === name}
            className={`relative h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition active:scale-[0.97] max-md:after:absolute max-md:after:-inset-y-[5px] max-md:after:inset-x-0 md:h-[38px] ${FOCUS} ${filter === name ? SELECTED : UNSELECTED}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2.5 md:mt-3 md:gap-x-3 md:gap-y-[11px] @[480px]:grid-cols-3 @[640px]:grid-cols-4 max-md:grid-cols-2!">
        {shown.map((idea) => {
          const isPicked = prompt === idea.prompt;
          return (
            <button
              key={idea.title}
              type="button"
              onClick={() => onPick(idea)}
              aria-pressed={isPicked}
              aria-label={`${idea.title}: use this idea`}
              className={`group relative aspect-[174/109] md:aspect-[166/104] overflow-hidden rounded-[18px] bg-leo-card text-left ring-offset-2 ring-offset-leo-bg transition active:scale-[0.98] ${FOCUS} ${isPicked ? 'ring-2 ring-leo-text' : ''}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={idea.image} alt="" loading="lazy" className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${idea.imageClass ?? ''}`} />
              <span className="absolute left-2 top-2 flex h-[22px] items-center gap-1.5 rounded-full bg-[#0b0a10]/70 px-2 text-[11px] font-semibold text-white">
                <Play className="h-2 w-2 fill-current" aria-hidden="true" />
                {idea.duration}
              </span>
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2.5 pb-2.5 pt-7 text-[13px] font-medium leading-4 text-white">{idea.title}</span>
            </button>
          );
        })}
      </div>
      {more.length > 0 && (
        <button type="button" onClick={() => setShowMore(!showMore)} aria-expanded={showMore} className={`mx-auto mt-3 flex h-12 items-center rounded-2xl md:mt-4 border border-leo-line bg-leo-card px-[18px] text-sm font-medium text-leo-text transition hover:border-leo-dim hover:bg-leo-text/5 active:scale-[0.98] max-md:w-full max-md:justify-center md:h-11 ${FOCUS}`}>
          {showMore ? 'Show fewer ideas' : 'Show more ideas'}
        </button>
      )}
    </section>
  );
};

interface SavedVideo extends Attachment {
  prompt?: string | null;
  conversationTitle?: string | null;
}

const videoTitle = (item: SavedVideo) => item.conversationTitle || (item.prompt && writtenVideoPrompt(item.prompt)) || item.name;

/** Videos made before, from the library. Shown once a video is asked for; nothing until there are some. */
const RecentVideos: React.FC<{ refreshKey: boolean; hide?: string }> = ({ refreshKey, hide }) => {
  const [items, setItems] = useState<SavedVideo[]>([]);
  const [playing, setPlaying] = useState<SavedVideo | null>(null);
  useEffect(() => {
    // Read when a video starts, and again once it is finished
    const controller = new AbortController();
    fetch('/api/library?kind=video', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: SavedVideo[] } | null) => {
        if (Array.isArray(data?.items)) setItems(data.items.filter((item) => item.mimeType.startsWith('video/')));
      })
      // The studio works without them; the library shows its own error
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshKey]);

  const shown = items.filter((item) => item.id !== hide).slice(0, 4);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="video-recent" className="@container mt-[22px] max-md:mt-[18px]">
      <h2 id="video-recent" className="text-base font-semibold leading-6 text-leo-text">
        Your recent videos
      </h2>
      <div className="mt-2 grid grid-cols-2 gap-3 max-md:mt-1.5 max-md:gap-x-2.5 max-md:gap-y-[7px] md:@[480px]:grid-cols-4">
        {shown.map((item) => (
          <RecentVideo key={item.id} item={item} onPlay={() => setPlaying(item)} />
        ))}
      </div>
      {playing && <VideoPlayer item={playing} onClose={() => setPlaying(null)} />}
    </section>
  );
};

/** The first moment of a video; its length is read from the file itself. */
const RecentVideo: React.FC<{ item: SavedVideo; onPlay: () => void }> = ({ item, onPlay }) => {
  const [seconds, setSeconds] = useState<number | null>(null);
  return (
    <button type="button" onClick={onPlay} title={videoTitle(item)} aria-label={`Play ${videoTitle(item)}`} className={`group block min-w-0 rounded-[18px] text-left ${FOCUS}`}>
      <span className="relative block aspect-[166/94] overflow-hidden rounded-[18px] bg-leo-card max-md:aspect-[174/98] max-md:rounded-2xl">
        <video
          src={`${attachmentUrl(item.id)}#t=0.1`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setSeconds(Math.max(1, Math.round(e.currentTarget.duration)))}
          className="pointer-events-none h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute bottom-2 right-2 flex h-[22px] items-center gap-1.5 rounded-full bg-[#0b0a10]/70 px-2 text-[11px] font-semibold text-white max-md:bottom-1.5 max-md:right-1.5 max-md:h-5 max-md:px-[7px]">
          <Play className="h-2 w-2 fill-current max-md:hidden" aria-hidden="true" />
          {seconds !== null && `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
        </span>
      </span>
      <span className="mt-2 block truncate text-[13px] max-md:mt-1.5 font-medium leading-[18px] text-leo-text">{videoTitle(item)}</span>
    </button>
  );
};

const VideoPlayer: React.FC<{ item: SavedVideo; onClose: () => void }> = ({ item, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={videoTitle(item)}
      onClose={onClose}
      // A click beside the box
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto w-[min(56rem,calc(100vw-24px))] overflow-hidden rounded-[22px] border border-leo-line bg-leo-card text-leo-text backdrop:bg-black/80"
    >
      <div className="flex items-center gap-1 py-2 pl-4 pr-2">
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{videoTitle(item)}</p>
        <a href={attachmentDownloadUrl(item.id)} download={item.name} aria-label="Download" className={`flex h-10 w-10 items-center justify-center rounded-xl text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text ${FOCUS}`}>
          <Download className="h-4 w-4" />
        </a>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className={`flex h-10 w-10 items-center justify-center rounded-xl text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text ${FOCUS}`}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <video src={attachmentUrl(item.id)} controls autoPlay playsInline className="block max-h-[75dvh] w-full bg-black object-contain" />
    </dialog>
  );
};
