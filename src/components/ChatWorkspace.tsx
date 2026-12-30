'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  Square,
  ArrowDown,
  ArrowUp,
  Lightbulb,
  Mic,
  Mail,
  Plane,
  Newspaper,
  Globe,
  Sparkles,
  Loader2,
  X,
  FileText,
  AlertCircle,
  Download,
  ImageIcon,
  WandSparkles,
  Clapperboard,
  Film,
  ThumbsUp,
  ThumbsDown,
  SlidersHorizontal,
} from 'lucide-react';
import { AttachMenu } from './AttachMenu';
import { ChipMenu, OptionList } from './home/ChipMenu';
import { BottomPromptBar, FileSlot, HomeComposer } from './home/HomeComposer';
import { HomeView } from './home/HomeView';
import type { ComposerMode, HomeRequest, Preset } from './home/homeContent';
import { Attachment, ChatMessage, CodeArtifact } from '@/types';
import {
  DOCUMENT_ACCEPT,
  IMAGE_ACCEPT,
  MAX_ATTACHMENTS,
  MAX_FILE_BYTES,
  attachmentDownloadUrl,
  attachmentUrl,
  formatBytes,
  isImageType,
  prepareForUpload,
  uploadFile,
} from '@/utils/attachments';
import { ArtifactPanel } from './ArtifactPanel';
import { ImageViewer } from './ImageViewer';
import { MarkdownMessage } from './MarkdownMessage';
import { ThinkingBlock } from './ThinkingBlock';
import { WorkingStatus } from './WorkingStatus';
import type { Usage } from '@/hooks/useUsage';
import { useTypewriter } from '@/hooks/useTypewriter';
import { useVoiceTyping } from '@/hooks/useVoiceTyping';

/**
 * While code is still streaming in, its ``` fence isn't closed yet: the rest of the reply would
 * show as plain text (or the code as paragraphs). It is closed for display, as ChatGPT does, so
 * the code box appears from the first line.
 */
function closeOpenFence(text: string): string {
  const fences = text.match(/^ {0,3}```/gm)?.length ?? 0;
  return fences % 2 === 1 ? `${text}\n\`\`\`` : text;
}

/** Assistant reply; one received in this session types itself out as it streams in. */
const AssistantText: React.FC<{
  message: ChatMessage;
  writing: boolean;
  onOpenArtifact: (art: CodeArtifact) => void;
}> = ({ message, writing, onOpenArtifact }) => {
  // Web answers can carry 【source】 markers; the sources are listed under the reply instead
  const content = message.sources?.length ? message.content.replace(/【[^】]*】/g, '') : message.content;
  const { text } = useTypewriter(message.id, content, !!message.animate);
  return <MarkdownMessage content={closeOpenFence(text)} artifacts={message.artifacts} onOpenArtifact={onOpenArtifact} writing={writing} />;
};

interface MessageRowProps {
  message: ChatMessage;
  isStreamingThis: boolean;
  isLoading: boolean;
  copied: boolean;
  onCopy: (id: string, text: string) => void;
  onFeedback?: (message: ChatMessage, rating: 'up' | 'down' | null) => void;
  onRegenerate?: () => void;
  onOpenArtifact: (art: CodeArtifact) => void;
}

/**
 * One message of the chat. Memoized: while an answer streams in, only that reply re-renders, not
 * every earlier message (and its Markdown) for each new token. The callbacks it gets are stable.
 */
const MessageRow = React.memo(function MessageRow({
  message,
  isStreamingThis,
  isLoading,
  copied,
  onCopy,
  onFeedback,
  onRegenerate,
  onOpenArtifact,
}: MessageRowProps) {
  const isUser = message.role === 'user';
  const images = message.attachments?.filter((a) => a.kind === 'image') ?? [];
  // A picture drawn from a full answer ("correct this and give the image") goes after that answer.
  // Live, the stream says so; a saved reply can't, so a long text means a full answer (a picture's
  // own short reply or check note stays under the picture's caption length).
  const imagesLast = message.imagesAfterText ?? (message.content?.length ?? 0) > 400;
  // Placeholder reply with nothing yet: the "Thinking" indicator below the list covers it
  if (!isUser && !message.content && !message.reasoning && !message.thinking && !message.attachments?.length) return null;
    return (
      <div
        className={`group/msg flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
      >
        {/* Assistant Icon */}
        {!isUser && (
          <div className="hidden sm:flex w-7 h-7 rounded-xl bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 items-center justify-center shrink-0 mt-0.5 shadow-xs">
            <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
          </div>
        )}

        {/* Message Bubble & Content */}
        <div
          className={`flex flex-col ${
            isUser ? 'items-end max-w-[85%] sm:max-w-[75%]' : 'items-start flex-1 min-w-0'
          }`}
        >
          {isUser && message.attachments?.length ? <MessageAttachments attachments={message.attachments} /> : null}
          <div
            className={
              isUser
                ? `bg-[#f4f4f4] dark:bg-[#2f2f2f] text-gray-900 dark:text-[#ececec] px-5 py-3 rounded-3xl text-base leading-7 shadow-xs ${message.content ? '' : 'hidden'}`
                : 'text-gray-900 dark:text-[#ececec] w-full py-1 text-base leading-7'
            }
          >
            {isUser ? (
              message.content ? <div className="whitespace-pre-wrap">{message.content}</div> : null
            ) : (
              <>
              {!imagesLast && images.length ? <GeneratedImages images={images} /> : null}
              {message.attachments?.some((a) => a.kind === 'video') ? <GeneratedVideos videos={message.attachments.filter((a) => a.kind === 'video')} /> : null}
              {/* A saved reply whose clip is still being made (chat reopened, or the connection dropped) */}
              {message.generatingVideo && message.content ? <VideoProgress label={message.videoLabel} startedAt={message.videoStartedAt} gif={message.videoGif} /> : null}
              {(message.reasoning || message.thinking) && (
                <ThinkingBlock
                  reasoning={message.reasoning}
                  isThinking={isStreamingThis && !message.content}
                  label={message.statusLabel}
                  thinkingMs={message.thinkingMs}
                />
              )}
              {/* The saved "being created" note is replaced by the live progress above */}
              {!message.generatingVideo && (
                <AssistantText
                  message={message}
                  writing={isStreamingThis}
                  onOpenArtifact={onOpenArtifact}
                />
              )}
              {message.sources?.length ? <SourceList sources={message.sources} /> : null}
              {/* A picture drawn from the answer above: its progress, then the picture, after the text */}
              {isStreamingThis && message.generatingImage && message.content ? <ImageProgress label={message.imageLabel} /> : null}
              {imagesLast && images.length ? <div className="mt-3"><GeneratedImages images={images} /></div> : null}
              </>
            )}

          </div>

          {/* Micro actions under assistant response (once the answer is done) */}
          {!isUser && message.content && !isStreamingThis && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-gray-400 dark:text-zinc-500">
              <button
                onClick={() => onCopy(message.id, message.content)}
                className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors p-1 rounded-md"
                title="Copy response"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-orange-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span className={`text-[11px] ${copied ? 'text-orange-600 dark:text-orange-400 font-medium' : ''}`}>
                  {copied ? 'Copied' : 'Copy'}
                </span>
              </button>

              {/* Thumbs up / down, like ChatGPT (saved replies only; clicking again takes it back) */}
              {onFeedback && !message.isError && (message.savedId || !message.id.startsWith('msg-')) && (
                <>
                  <span>·</span>
                  {(['up', 'down'] as const).map((rating) => {
                    const Icon = rating === 'up' ? ThumbsUp : ThumbsDown;
                    const chosen = message.feedback === rating;
                    const label = rating === 'up' ? 'Good response' : 'Bad response';
                    return (
                      <button
                        key={rating}
                        onClick={() => onFeedback(message, chosen ? null : rating)}
                        title={label}
                        aria-label={label}
                        aria-pressed={chosen}
                        className={`p-1 rounded-md transition-colors ${
                          chosen
                            ? 'text-gray-900 dark:text-zinc-100'
                            : 'hover:text-gray-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${chosen ? 'fill-current' : ''}`} />
                      </button>
                    );
                  })}
                </>
              )}

              {/* Regenerate only makes sense for the latest answer */}
              {onRegenerate && (
                <>
                  <span>·</span>
                  <button
                    onClick={onRegenerate}
                    disabled={isLoading}
                    className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors p-1 rounded-md disabled:opacity-40"
                    title="Regenerate response"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="text-[11px]">Regenerate</span>
                  </button>
                </>
              )}

              <span>·</span>

              <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                {message.timestamp}
              </span>
            </div>
          )}

          {/* Routing notice, e.g. the plan's budget limited which model could answer */}
          {!isUser && message.notice && (
            <div className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
              {message.notice}
            </div>
          )}

          {/* User message: copy (on hover, like ChatGPT) and timestamp */}
          {isUser && (
            <div className="flex items-center gap-1 mt-1 mr-1 text-[10px] text-gray-400 dark:text-zinc-500">
              {message.content && (
                <button
                  onClick={() => onCopy(message.id, message.content)}
                  title="Copy message"
                  aria-label="Copy message"
                  className="p-1 rounded-md hover:text-gray-900 dark:hover:text-zinc-100 transition-opacity md:opacity-0 md:group-hover/msg:opacity-100 focus-visible:opacity-100"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-orange-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              {message.timestamp}
            </div>
          )}
        </div>
      </div>
    );
});


const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** The web pages a searched answer is based on. */
const SourceList: React.FC<{ sources: { title: string; url: string }[] }> = ({ sources }) => (
  <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">
    {sources.map((s, i) => (
      <a
        key={s.url}
        href={s.url}
        target="_blank"
        rel="noopener noreferrer"
        title={s.title}
        className="inline-flex max-w-56 items-center gap-1.5 rounded-full border border-gray-200 dark:border-zinc-700/80 bg-gray-50 dark:bg-zinc-800/60 px-2.5 py-1 text-[11px] text-gray-600 dark:text-zinc-300 hover:border-orange-400 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors"
      >
        <span className="font-semibold text-gray-400 dark:text-zinc-500">{i + 1}</span>
        <span className="truncate">{hostOf(s.url)}</span>
      </a>
    ))}
  </div>
);

/** Files sent with a user message: photos as thumbnails, other files as chips. */
const MessageAttachments: React.FC<{ attachments: Attachment[] }> = ({ attachments }) => {
  // Photos open large on this page (like Leo's pictures), not in a new tab
  const photos = attachments.filter((a) => a.kind === 'image');
  const [viewing, setViewing] = useState<number | null>(null);
  return (
  <div className="flex flex-wrap justify-end gap-2 mb-1.5">
    {attachments.map((a) =>
      a.kind === 'image' ? (
        <button
          key={a.id}
          type="button"
          onClick={() => setViewing(photos.indexOf(a))}
          title={a.name}
          aria-label={`Open ${a.name}`}
          className="rounded-2xl cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachmentUrl(a.id)}
            alt={a.name}
            loading="lazy"
            className="h-32 max-w-56 rounded-2xl object-cover border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800"
          />
        </button>
      ) : (
        <a
          key={a.id}
          href={attachmentUrl(a.id)}
          target="_blank"
          rel="noopener noreferrer"
          title={a.name}
          className="flex items-center gap-2.5 max-w-64 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/60 px-3 py-2 hover:border-orange-400 transition-colors"
        >
          <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </span>
          <span className="min-w-0 text-left">
            <span className="block truncate text-xs font-medium text-gray-900 dark:text-zinc-100">{a.name}</span>
            <span className="block text-[11px] text-gray-500 dark:text-zinc-400">
              {a.kind === 'pdf' ? 'PDF' : (a.name.split('.').pop() ?? 'File').toUpperCase()} · {formatBytes(a.size)}
            </span>
          </span>
        </a>
      )
    )}
    {viewing !== null && <ImageViewer images={photos} index={viewing} onClose={() => setViewing(null)} />}
  </div>
  );
};

// ---------- "Create image" choices ----------

type ImageStyleChoice = '' | 'photo' | 'illustration' | 'text' | 'logo';
type ImageShapeChoice = '' | '1:1' | '16:9' | '9:16' | '3:4';
export interface ImageOptions {
  style?: Exclude<ImageStyleChoice, ''>;
  aspectRatio?: Exclude<ImageShapeChoice, ''>;
}

const IMAGE_STYLE_CHOICES: { value: ImageStyleChoice; label: string }[] = [
  { value: '', label: 'Auto' },
  { value: 'photo', label: 'Photo' },
  { value: 'illustration', label: 'Art' },
  { value: 'text', label: 'Text / Poster' },
  { value: 'logo', label: 'Logo' },
];
const IMAGE_SHAPE_CHOICES: { value: ImageShapeChoice; label: string }[] = [
  { value: '', label: 'Auto' },
  { value: '1:1', label: 'Square' },
  { value: '16:9', label: 'Wide' },
  { value: '9:16', label: 'Tall' },
  { value: '3:4', label: 'Portrait' },
];
const IMAGE_IDEAS = [
  'A cozy chai stall in the monsoon rain, watercolour',
  'Logo for my bakery "Sweet Crumbs"',
  'YouTube thumbnail: "Top 5 Phones 2026"',
];

type VideoShapeChoice = '' | '16:9' | '9:16' | '1:1';
type VideoStyleChoice = '' | 'realistic' | 'cinematic' | 'vintage' | 'animation';
type VideoCameraChoice = '' | 'static' | 'dolly' | 'drone' | 'orbit' | 'pan';
type VideoAudioChoice = 'mute' | 'sound';

export interface VideoOptions {
  aspectRatio?: Exclude<VideoShapeChoice, ''>;
  // Delivered as a looping GIF instead of a video
  gif?: boolean;
  audio?: boolean;
  style?: Exclude<VideoStyleChoice, ''>;
  camera?: Exclude<VideoCameraChoice, ''>;
}
type VideoFormat = 'video' | 'gif';
const VIDEO_FORMAT_CHOICES: { value: VideoFormat; label: string }[] = [
  { value: 'video', label: 'Video' },
  { value: 'gif', label: 'GIF' },
];
const GIF_IDEAS = ['Happy Diwali diya with glowing sparkles', 'A cute cat waving hello, cartoon', 'Coffee cup with rising steam, loop'];
const VIDEO_SHAPE_CHOICES: { value: VideoShapeChoice; label: string }[] = [
  { value: '', label: 'Auto' },
  { value: '16:9', label: 'Wide' },
  { value: '9:16', label: 'Reel' },
  { value: '1:1', label: 'Square' },
];

const VIDEO_STYLE_CHOICES: { value: VideoStyleChoice; label: string }[] = [
  { value: '', label: 'Auto' },
  { value: 'realistic', label: 'Realistic' },
  { value: 'cinematic', label: 'Cinema' },
  { value: 'vintage', label: '35mm Film' },
  { value: 'animation', label: 'Anime' },
];

const VIDEO_CAMERA_CHOICES: { value: VideoCameraChoice; label: string }[] = [
  { value: '', label: 'Auto' },
  { value: 'dolly', label: 'Dolly Push' },
  { value: 'drone', label: 'FPV Drone' },
  { value: 'orbit', label: '360 Orbit' },
  { value: 'pan', label: 'Pan' },
  { value: 'static', label: 'Tripod' },
];

const VIDEO_AUDIO_CHOICES: { value: VideoAudioChoice; label: string }[] = [
  { value: 'sound', label: 'With Sound' },
  { value: 'mute', label: 'Silent' },
];
const VIDEO_IDEAS = [
  'A cup of chai steaming on a rainy window sill, slow push-in',
  'Drone shot over a Kerala backwater at sunrise',
  'A cute robot waving hello, 3D cartoon',
];

/** "1:05": how long the clip has been in the making. */
function useElapsed(startedAt?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - (startedAt ?? now)) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A clip or GIF being made (30 seconds to a few minutes): label, timer and a placeholder frame. */
const VideoProgress: React.FC<{ label?: string; startedAt?: number; gif?: boolean }> = ({ label, startedAt, gif }) => {
  const elapsed = useElapsed(startedAt);
  const fallback = gif ? 'Creating your GIF…' : 'Creating your video…';
  return (
    <div className="flex flex-col gap-2 pt-1" role="status" aria-label={fallback.slice(0, -1)}>
      <div className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-zinc-300">
        <Clapperboard className="w-4 h-4 text-orange-500 animate-pulse" />
        <span className="search-shimmer">{label ?? fallback}</span>
        <span className="tabular-nums text-xs font-normal text-gray-400 dark:text-zinc-500">{elapsed}</span>
      </div>
      <div className="relative aspect-video w-80 max-w-[70vw] overflow-hidden rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gradient-to-br from-orange-100 via-gray-100 to-orange-50 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800 animate-pulse">
        <Film className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-gray-300 dark:text-zinc-600" />
      </div>
      <span className="text-[11px] text-gray-400 dark:text-zinc-500">
        {gif ? 'GIFs take about a minute. You can leave this chat; the GIF will be saved here.' : 'Videos take 1–2 minutes. You can leave this chat; the video will be saved here.'}
      </span>
    </div>
  );
};

/** Clips Leo made: played in place, with a download button. */
const GeneratedVideos: React.FC<{ videos: Attachment[] }> = ({ videos }) => (
  <div className="mb-3 flex flex-wrap gap-3">
    {videos.map((v) => (
      <div key={v.id} className="group relative max-w-md overflow-hidden rounded-2xl border border-gray-200 dark:border-zinc-700 bg-black">
        {/* Plays once and stops at the end (no loop) */}
        <video src={attachmentUrl(v.id)} controls playsInline preload="metadata" className="block h-auto w-full max-h-[32rem]" aria-label="Video created by Leo" />
        <a
          href={attachmentDownloadUrl(v.id)}
          download={v.name}
          title="Download"
          className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/75 group-hover:opacity-100 focus:opacity-100 [@media(pointer:coarse)]:opacity-100"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </a>
      </div>
    ))}
  </div>
);

/** A small labelled row of pill buttons (one choice). */
function ChoiceRow<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      <span className="mr-0.5 text-[11px] font-medium text-gray-400 dark:text-zinc-500">{label}</span>
      {options.map((o) => (
        <button
          key={o.value || 'auto'}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
            value === o.value
              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-gray-600 hover:bg-gray-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const GeneratedImageCard: React.FC<{ img: Attachment; onOpen: () => void }> = ({ img, onOpen }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="group relative max-w-md overflow-hidden rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800">
      {!loaded && (
        <div className="h-64 w-64 max-w-[70vw] bg-gray-100 dark:bg-zinc-800 animate-pulse" aria-hidden="true" />
      )}
      {/* Opens large on this page (download, copy, share, zoom there), not in a new tab */}
      <button type="button" onClick={onOpen} title="Open" aria-label="Open image" className="block w-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={attachmentUrl(img.id)}
          alt="Image created by Leo"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`block h-auto w-full max-h-[32rem] object-contain transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}
        />
      </button>
      <a
        href={attachmentDownloadUrl(img.id)}
        download={img.name}
        title="Download"
        className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-sm transition-opacity hover:bg-black/75 group-hover:opacity-100 focus:opacity-100 [@media(pointer:coarse)]:opacity-100"
      >
        <Download className="h-3.5 w-3.5" />
        Download
      </a>
    </div>
  );
};

/** Pictures Leo created: shown large, with a download button; a click opens them in the viewer on this page. */
/**
 * A picture being made: what is happening ("Creating…", "Checking the picture…", "Fixing the
 * picture…") over a placeholder. Shown alone before any text, or under an answer the picture is
 * drawn from.
 */
const ImageProgress: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex flex-col gap-2 pt-1" role="status" aria-label={label ?? 'Creating your image'}>
    <div className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-zinc-300">
      <WandSparkles className="w-4 h-4 text-orange-500 animate-pulse" />
      <span className="search-shimmer">{label ?? 'Creating your image…'}</span>
    </div>
    <div className="relative h-64 w-64 max-w-[70vw] overflow-hidden rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gradient-to-br from-orange-100 via-gray-100 to-orange-50 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800 animate-pulse">
      <ImageIcon className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-gray-300 dark:text-zinc-600" />
    </div>
    {/* Each picture is checked (and fixed once if needed) before it is shown */}
    <span className="text-[11px] text-gray-400 dark:text-zinc-500">This can take up to a minute</span>
  </div>
);

const GeneratedImages: React.FC<{ images: Attachment[] }> = ({ images }) => {
  const [viewing, setViewing] = useState<number | null>(null);
  if (!images.length) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-3">
      {images.map((img, i) => (
        <GeneratedImageCard key={img.id} img={img} onOpen={() => setViewing(i)} />
      ))}
      {viewing !== null && <ImageViewer images={images} index={viewing} alt="Image created by Leo" onClose={() => setViewing(null)} />}
    </div>
  );
};

/** A file in the input box: uploading, ready to send, or failed. */
interface PendingFile {
  localId: string;
  name: string;
  size: number;
  isImage: boolean;
  previewUrl?: string;
  status: 'uploading' | 'ready' | 'error';
  attachment?: Attachment;
  error?: string;
}

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  // mode 'image' / 'video': create a picture or a clip from the message ("Create image" / "Create video" in the + menu)
  onSendMessage: (
    content: string,
    opts?: { attachments?: Attachment[]; mode?: 'image' | 'video'; imageOptions?: ImageOptions; videoOptions?: VideoOptions },
  ) => void;
  // Logged-in users can attach files; guests are asked to log in
  canAttach?: boolean;
  onRegenerate?: () => void;
  // Thumbs up / down on a reply; null takes it back
  onFeedback?: (message: ChatMessage, rating: 'up' | 'down' | null) => void;
  onStop?: () => void;
  usage?: Usage | null;
  onLogin?: () => void;
  onUpgrade?: () => void;
  activeArtifact: CodeArtifact | null;
  onSelectArtifact: (art: CodeArtifact) => void;
  isArtifactPanelOpen: boolean;
  onToggleArtifactPanel: () => void;
  isLoading?: boolean;
  // Opening a saved chat: show a skeleton instead of the empty "new chat" screen
  isConversationLoading?: boolean;
  // Long saved chats open with their latest messages; this loads the ones before
  hasEarlierMessages?: boolean;
  isLoadingEarlier?: boolean;
  onLoadEarlier?: () => void;
  // Shown instead of the welcome screen while there are no messages (e.g. a project's page)
  emptyState?: React.ReactNode;
  // Placeholder of the message box, e.g. "New chat in Bharat Times"
  inputPlaceholder?: string;
  // What the sidebar or the search box asked the home screen to show
  homeRequest?: HomeRequest | null;
  onOpenVideoStudio: () => void;
  // Phones: the top of the home screen; and whether its Trending part is the one in view
  homeHeader?: React.ReactNode;
  onExploring?: (exploring: boolean) => void;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  messages,
  onSendMessage,
  canAttach = false,
  onRegenerate,
  onFeedback,
  onStop,
  usage,
  onLogin,
  onUpgrade,
  activeArtifact,
  onSelectArtifact,
  isArtifactPanelOpen,
  onToggleArtifactPanel,
  isLoading = false,
  isConversationLoading = false,
  hasEarlierMessages = false,
  isLoadingEarlier = false,
  onLoadEarlier,
  emptyState,
  inputPlaceholder,
  homeRequest,
  onOpenVideoStudio,
  homeHeader,
  onExploring,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Whether the user is reading the latest message (then new text keeps it in view)
  const pinnedToBottomRef = useRef(true);

  // Voice typing: record, then the transcript is added after whatever is already in the box
  const voice = useVoiceTyping((text) => {
    setInputText((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
    textareaRef.current?.focus();
  });
  const toggleVoice = () => {
    if (voice.isListening) voice.stop();
    else if (!voice.isTranscribing) void voice.start();
  };
  const hasMessages = messages.length > 0;
  const allArtifacts = messages.flatMap((m) => m.artifacts || []);

  // Attached files: uploaded as soon as they are picked, sent with the next message
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  // The home screen: no chat, project or library open
  const isHome = !hasMessages && !isConversationLoading && !emptyState;
  // What the next message makes: picked in the + menu or on the home screen (null: chat)
  const [pickedMode, setPickedMode] = useState<ComposerMode | null>(null);
  const composerMode = pickedMode ?? 'chat';
  const imageMode = composerMode === 'image';
  const videoMode = composerMode === 'video';
  // Style / shape for that picture ('' = Auto: Leo decides from the description)
  const [imageStyle, setImageStyle] = useState<ImageStyleChoice>('');
  const [imageShape, setImageShape] = useState<ImageShapeChoice>('');
  // null: not picked yet (wide on the home screen, Auto in a chat)
  const [pickedVideoShape, setVideoShape] = useState<VideoShapeChoice | null>(null);
  const videoShape = pickedVideoShape ?? (isHome ? '16:9' : '');
  const [videoStyle, setVideoStyle] = useState<VideoStyleChoice>('');
  const [videoCamera, setVideoCamera] = useState<VideoCameraChoice>('');
  // Sound unless the user picks Silent: with 'mute' as the default every clip from this panel was silent
  const [videoAudio, setVideoAudio] = useState<VideoAudioChoice>('sound');
  // "Create GIF" is the same panel with the GIF format
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('video');
  const gifMode = videoMode && videoFormat === 'gif';

  // Entering or leaving the home screen goes back to chat: a mode picked there never
  // carries over into a chat that is opened next
  const [wasHome, setWasHome] = useState(isHome);
  if (wasHome !== isHome) {
    setWasHome(isHome);
    setPickedMode(null);
    setVideoFormat('video');
    setVideoShape(null);
    setImageShape('');
  }
  const fillPreset = (preset: Preset) => {
    setPickedMode(preset.mode);
    setInputText(preset.prompt);
    setVideoFormat('video');
    setVideoShape(preset.videoShape ?? null);
    setImageShape(preset.imageShape ?? '');
  };
  const [seenRequestId, setSeenRequestId] = useState<number | null>(null);
  if (homeRequest && isHome && homeRequest.id !== seenRequestId) {
    setSeenRequestId(homeRequest.id);
    if (homeRequest.preset) fillPreset(homeRequest.preset);
    else setPickedMode(homeRequest.mode);
  }

  const readyFiles = pendingFiles.filter((f) => f.status === 'ready' && f.attachment);
  const isUploading = pendingFiles.some((f) => f.status === 'uploading');
  // A failed file blocks sending, so the message never goes out silently without it
  const hasFailedFile = pendingFiles.some((f) => f.status === 'error');
  const canSend = (!!inputText.trim() || readyFiles.length > 0) && !isUploading && !hasFailedFile && !isLoading;

  const updatePending = (localId: string, patch: Partial<PendingFile>) =>
    setPendingFiles((prev) => prev.map((f) => (f.localId === localId ? { ...f, ...patch } : f)));

  const addFiles = (list: FileList | File[]) => {
    const picked = Array.from(list);
    if (!picked.length) return;
    if (!canAttach) {
      onLogin?.();
      return;
    }
    setAttachError(null);
    const room = MAX_ATTACHMENTS - pendingFiles.length;
    if (picked.length > room) setAttachError(`You can attach up to ${MAX_ATTACHMENTS} files per message.`);
    for (const original of picked.slice(0, Math.max(0, room))) {
      const localId = `f-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const isImage = isImageType(original.type);
      setPendingFiles((prev) => [
        ...prev,
        {
          localId,
          name: original.name,
          size: original.size,
          isImage,
          previewUrl: isImage ? URL.createObjectURL(original) : undefined,
          status: 'uploading',
        },
      ]);
      void (async () => {
        try {
          const file = await prepareForUpload(original);
          if (file.size > MAX_FILE_BYTES) throw new Error(`Too big (max ${formatBytes(MAX_FILE_BYTES)})`);
          const attachment = await uploadFile(file);
          updatePending(localId, { status: 'ready', attachment, size: attachment.size });
        } catch (err) {
          const message = (err as Error).message;
          updatePending(localId, { status: 'error', error: message });
          setAttachError(`"${original.name}" couldn't be uploaded: ${message} Remove it to send your message.`);
        }
      })();
    }
  };

  const removePending = (localId: string) => {
    const file = pendingFiles.find((f) => f.localId === localId);
    if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
    // Uploaded but not sent: remove it from storage too
    if (file?.attachment) void fetch(attachmentUrl(file.attachment.id), { method: 'DELETE' }).catch(() => {});
    setPendingFiles((prev) => prev.filter((f) => f.localId !== localId));
    if (file?.status === 'error') setAttachError(null);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    // Pasting a screenshot attaches it, like ChatGPT
    if (e.clipboardData.files.length) {
      e.preventDefault();
      addFiles(e.clipboardData.files);
    }
  };

  // "Enhance prompt": shows the user's prompt next to an improved version; they pick one
  const [enhance, setEnhance] = useState<{
    status: 'loading' | 'ready' | 'error';
    original: string;
    enhanced?: string;
    tab: 'original' | 'enhanced';
    error?: string;
  } | null>(null);
  const canEnhance = inputText.trim().length >= 3 && enhance?.status !== 'loading';

  const enhancePrompt = async () => {
    const original = inputText.trim();
    if (original.length < 3) return;
    if (voice.isListening) voice.cancel();
    setEnhance({ status: 'loading', original, tab: 'enhanced' });
    try {
      const res = await fetch('/api/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Recent turns, so a follow-up like "iska plan do" is enhanced in context
        body: JSON.stringify({
          prompt: original,
          history: messages
            .filter((m) => !m.isError && m.content.trim())
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })),
          // "Create image" mode: improve it as a picture description
          ...(imageMode ? { mode: 'image' } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.prompt !== 'string') throw new Error(data.error || "Couldn't enhance the prompt right now.");
      setEnhance({ status: 'ready', original, enhanced: data.prompt, tab: 'enhanced' });
    } catch (err) {
      setEnhance({ status: 'error', original, tab: 'original', error: (err as Error).message });
    }
  };

  const applyEnhanced = () => {
    if (enhance?.enhanced) setInputText(enhance.enhanced);
    setEnhance(null);
    textareaRef.current?.focus();
  };

  // Scrolled up to read: a button brings the latest message back
  const [showJump, setShowJump] = useState(false);
  const jumpToLatest = () => {
    pinnedToBottomRef.current = true;
    setShowJump(false);
    // Instant: a smooth scroll through a long chat is cut short when pictures above finish loading
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  };

  // Auto-scroll when a new message is added. A whole chat opening at once jumps straight to the
  // end, like ChatGPT, instead of scrolling through every message.
  const shownCountRef = useRef(0);
  // "Load earlier messages" puts messages above the ones being read: the view keeps its place
  // instead of jumping (same last message, a different first one)
  const edgesRef = useRef({ first: '', last: '', height: 0 });
  const prependedRef = useRef(false);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const first = messages[0]?.id ?? '';
    const last = messages[messages.length - 1]?.id ?? '';
    const prev = edgesRef.current;
    prependedRef.current = !!el && !!prev.last && last === prev.last && first !== prev.first && messages.length > shownCountRef.current;
    if (el && prependedRef.current) {
      pinnedToBottomRef.current = false;
      el.scrollTop += el.scrollHeight - prev.height;
    }
    edgesRef.current = { first, last, height: el?.scrollHeight ?? 0 };
  });
  useEffect(() => {
    const added = messages.length - shownCountRef.current;
    shownCountRef.current = messages.length;
    if (prependedRef.current) return;
    pinnedToBottomRef.current = true;
    messagesEndRef.current?.scrollIntoView({ behavior: added > 2 ? 'auto' : 'smooth' });
  }, [messages.length]);

  // While a reply types itself out, follow it, unless the user scrolled up to read
  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const scroller = scrollerRef.current;
      if (scroller && pinnedToBottomRef.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [hasMessages]);

  // Grow the box with its text (also when voice typing fills it)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [inputText]);

  // New chat: ready to type right away (not on phones, where it would pop up the keyboard)
  useEffect(() => {
    if (messages.length === 0 && window.matchMedia?.('(pointer: fine)').matches) textareaRef.current?.focus();
  }, [messages.length]);

  // ---------- Home screen ----------
  const trendingRef = useRef<HTMLElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const [isHomeComposerVisible, setIsHomeComposerVisible] = useState(true);
  // A short note under the hero's message box, e.g. that something isn't available yet
  const [homeNotice, setHomeNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!homeNotice) return;
    const timer = setTimeout(() => setHomeNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [homeNotice]);
  useEffect(() => {
    if (isHome) scrollerRef.current?.scrollTo({ top: 0 });
  }, [isHome]);
  const requestId = homeRequest?.id;
  const requestExplore = !!homeRequest?.explore;
  useEffect(() => {
    if (!requestId || !isHome) return;
    if (requestExplore) {
      trendingRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.matchMedia?.('(pointer: fine)').matches) textareaRef.current?.focus({ preventScroll: true });
  }, [requestId, requestExplore, isHome]);

  // Pictures and videos are made for an account: guests are asked to log in (as in the + menu)
  const pickMode = (mode: ComposerMode) => {
    if ((mode === 'image' || mode === 'video') && !canAttach) return onLogin?.();
    setPickedMode(mode);
  };
  const pickFile = (kind: 'photo' | 'document') => {
    if (!canAttach) return onLogin?.();
    (kind === 'photo' ? photoInputRef : documentInputRef).current?.click();
  };
  const applyPreset = (preset: Preset) => {
    if (!canAttach && (preset.mode === 'image' || preset.mode === 'video' || preset.pick)) return onLogin?.();
    fillPreset(preset);
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    textareaRef.current?.focus({ preventScroll: true });
    if (preset.pick) pickFile(preset.pick);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;
    setEnhance(null);
    // Sent while still recording: drop the recording instead of adding it to the next message
    if (voice.isListening) voice.cancel();
    // PDF mode: Leo writes a PDF when the message asks for one, so the message says it. A question
    // about an attached file is sent as it is
    const asksForPdf = composerMode === 'pdf' && !readyFiles.length && !/\bpdf\b/i.test(inputText);
    onSendMessage(asksForPdf ? `Create a PDF: ${inputText.trim()}` : inputText, {
      attachments: readyFiles.map((f) => f.attachment!),
      ...(imageMode
        ? {
            mode: 'image' as const,
            imageOptions: { ...(imageStyle ? { style: imageStyle } : {}), ...(imageShape ? { aspectRatio: imageShape } : {}) },
          }
        : {}),
      ...(videoMode
        ? {
            mode: 'video' as const,
            videoOptions: {
              ...(videoShape ? { aspectRatio: videoShape } : {}),
              ...(gifMode ? { gif: true } : {}),
              ...(videoStyle ? { style: videoStyle } : {}),
              ...(videoCamera ? { camera: videoCamera } : {}),
              audio: videoAudio === 'sound',
            },
          }
        : {}),
    });
    setPickedMode(null);
    setInputText('');
    pendingFiles.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
    setPendingFiles([]);
    setAttachError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // While recording, Enter stops and writes the text into the box; the next Enter sends it
      if (voice.isListening) voice.stop();
      else if (!voice.isTranscribing) handleSubmit();
    }
  };

  // Same while the focus is elsewhere (e.g. on the mic button after tapping it)
  const { isListening: recording, isTranscribing: transcribing, stop: stopRecording } = voice;
  useEffect(() => {
    if (!recording && !transcribing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.target === textareaRef.current) return;
      e.preventDefault();
      if (recording) stopRecording();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recording, transcribing, stopRecording]);

  const handleCopyMessage = useCallback((id: string, text: string) => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  }, []);

  // The parent's handlers change identity on every render; the message rows get stable wrappers
  // that call the latest ones, so a finished message doesn't re-render while another streams in
  const latestHandlers = useRef({ onFeedback, onSelectArtifact, onToggleArtifactPanel, isArtifactPanelOpen });
  useLayoutEffect(() => {
    latestHandlers.current = { onFeedback, onSelectArtifact, onToggleArtifactPanel, isArtifactPanelOpen };
  });
  const handleFeedback = useCallback((message: ChatMessage, rating: 'up' | 'down' | null) => {
    latestHandlers.current.onFeedback?.(message, rating);
  }, []);
  const handleOpenArtifact = useCallback((art: CodeArtifact) => {
    const h = latestHandlers.current;
    h.onSelectArtifact(art);
    if (!h.isArtifactPanelOpen) h.onToggleArtifactPanel();
  }, []);

  const promptSuggestions = [
    {
      title: 'Write an email',
      description: 'A polite leave request to my manager',
      prompt: 'Write a short, polite email to my manager asking for 2 days of leave next week for a family function.',
      icon: Mail,
    },
    {
      title: 'Plan a trip',
      description: '3-day budget trip plan for Goa',
      prompt: 'Plan a 3-day budget trip to Goa for 2 friends: places to visit, where to stay, food to try and a rough cost.',
      icon: Plane,
    },
    {
      title: "What's happening today",
      description: 'Top news headlines in India',
      prompt: "What are today's top news headlines in India? Give me 5 short points.",
      icon: Newspaper,
    },
    {
      title: 'Explain simply',
      description: 'How does UPI work, in easy words',
      prompt: 'Explain how UPI payments work in simple words, like you are talking to a beginner.',
      icon: Lightbulb,
    },
  ];

  // ---------- Pieces shared by the chat's message box and the home screen's ----------
  // Enhance prompt: compare "Your prompt" with the improved one, then choose
  const enhancePanel = enhance && (
              <div className="mb-2 rounded-2xl border border-gray-200 dark:border-zinc-700/80 bg-white dark:bg-[#202024] shadow-md shadow-gray-200/50 dark:shadow-black/20 animate-in fade-in slide-in-from-bottom-1 duration-150">
                <div className="flex items-center justify-between gap-2 px-2 pt-2">
                  <div className="flex gap-1" role="tablist" aria-label="Prompt versions">
                    {(['original', 'enhanced'] as const).map((tab) => (
                      <button
                        key={tab}
                        role="tab"
                        aria-selected={enhance.tab === tab}
                        disabled={tab === 'enhanced' && enhance.status !== 'ready'}
                        onClick={() => setEnhance({ ...enhance, tab })}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors disabled:opacity-60 ${
                          enhance.tab === tab
                            ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300'
                            : 'text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {tab === 'enhanced' && <Sparkles className="w-3.5 h-3.5" />}
                        {tab === 'original' ? 'Your prompt' : 'Enhanced'}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setEnhance(null)}
                    title="Close"
                    aria-label="Close"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="px-4 py-3 max-h-48 overflow-y-auto text-sm leading-6 text-gray-800 dark:text-zinc-200 whitespace-pre-wrap" role="tabpanel">
                  {enhance.tab === 'enhanced' && enhance.status === 'loading' ? (
                    <span className="flex items-center gap-2 text-gray-500 dark:text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Improving your prompt…
                    </span>
                  ) : enhance.tab === 'enhanced' ? (
                    enhance.enhanced
                  ) : (
                    enhance.original
                  )}
                </div>

                {enhance.status === 'error' && (
                  <p className="px-4 pb-2 text-xs text-rose-600 dark:text-rose-400">{enhance.error}</p>
                )}

                <div className="flex justify-end gap-2 px-3 pb-3">
                  <button
                    onClick={() => setEnhance(null)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium text-gray-700 dark:text-zinc-300 border border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800"
                  >
                    Keep mine
                  </button>
                  <button
                    onClick={applyEnhanced}
                    disabled={enhance.status !== 'ready'}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-40"
                  >
                    Use enhanced
                  </button>
                </div>
              </div>
            );
  // Attached files, waiting to be sent
  const fileTray = (files: PendingFile[], className: string) =>
    files.length > 0 && (
              <div className={`flex gap-2 overflow-x-auto ${className}`} aria-label="Attached files">
                {files.map((f) => (
                  <div
                    key={f.localId}
                    title={f.error ? `${f.name}: ${f.error}` : f.name}
                    className={`relative shrink-0 flex items-center gap-2 rounded-xl border ${
                      f.status === 'error' ? 'border-rose-300 dark:border-rose-500/50' : 'border-gray-200 dark:border-zinc-700'
                    } bg-gray-50 dark:bg-zinc-800/70 ${f.isImage ? 'p-0' : 'pl-2 pr-7 py-1.5 max-w-52'}`}
                  >
                    {f.isImage && f.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.previewUrl} alt={f.name} className="w-14 h-14 rounded-xl object-cover" />
                    ) : (
                      <>
                        <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                          {f.status === 'error' ? <AlertCircle className="w-4 h-4 text-rose-500" /> : <FileText className="w-4 h-4" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-gray-900 dark:text-zinc-100">{f.name}</span>
                          <span className={`block truncate text-[11px] ${f.status === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-gray-500 dark:text-zinc-400'}`}>
                            {f.status === 'uploading' ? 'Uploading…' : f.status === 'error' ? f.error : formatBytes(f.size)}
                          </span>
                        </span>
                      </>
                    )}
                    {f.isImage && f.status !== 'ready' && (
                      <span className="absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center">
                        {f.status === 'uploading' ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <AlertCircle className="w-4 h-4 text-white" />}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removePending(f.localId)}
                      title="Remove"
                      aria-label={`Remove ${f.name}`}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-zinc-900/80 text-white flex items-center justify-center hover:bg-zinc-900"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            );
  const attachMenu = (opensDown: boolean) => (
    <AttachMenu
      opensDown={opensDown}
      canAttach={canAttach}
      attachedCount={pendingFiles.length}
      onPick={addFiles}
      onLogin={onLogin}
      onCreateImage={() => {
        setPickedMode('image');
        textareaRef.current?.focus();
      }}
      onCreateVideo={() => {
        setVideoFormat('video');
        setPickedMode('video');
        textareaRef.current?.focus();
      }}
      onCreateGif={() => {
        setVideoFormat('gif');
        setPickedMode('video');
        textareaRef.current?.focus();
      }}
    />
  );
  const writingTools = (
    <>
                {/* Enhance prompt (once something is typed) */}
                {inputText.trim().length >= 3 && (
                  <button
                    type="button"
                    onClick={enhancePrompt}
                    disabled={!canEnhance}
                    title="Enhance prompt"
                    aria-label="Enhance prompt"
                    className="w-9 h-9 rounded-full flex items-center justify-center text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 transition-all active:scale-95 disabled:opacity-50 animate-in fade-in duration-150"
                  >
                    {enhance?.status === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  </button>
                )}

                {/* Voice typing: tap to record, tap again to stop; the clip is transcribed on the server */}
                {voice.isSupported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    disabled={voice.isTranscribing}
                    title={voice.isListening ? 'Stop and transcribe' : voice.isTranscribing ? 'Transcribing…' : 'Voice typing'}
                    aria-label={voice.isListening ? 'Stop and transcribe' : voice.isTranscribing ? 'Transcribing' : 'Voice typing'}
                    aria-pressed={voice.isListening}
                    className={`h-9 rounded-full flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                      voice.isListening
                        ? 'px-3 bg-rose-500 text-white shadow-xs'
                        : voice.isTranscribing
                          ? 'px-3 bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300'
                          : 'w-9 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {voice.isListening && <span className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                    {voice.isTranscribing ? <Loader2 className="w-4 h-4 animate-spin" /> : voice.isListening ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-4 h-4" />}
                    {voice.isListening && (
                      <span className="text-xs font-medium tabular-nums">
                        <span className="hidden sm:inline">Listening </span>0:{String(voice.seconds).padStart(2, '0')}
                      </span>
                    )}
                    {voice.isTranscribing && <span className="hidden sm:inline text-xs font-medium">Writing…</span>}
                  </button>
                )}
    </>
  );
  // Under the message box: an attach or voice error, or the messages left when running low
  const messagesLeft = usage?.daily.remaining;
  const footer: { text: string; isError: boolean; action?: { label: string; run: () => void } } | null = attachError
    ? { text: attachError, isError: true, action: { label: 'Dismiss', run: () => setAttachError(null) } }
    : voice.error
      ? { text: voice.error, isError: true, action: { label: 'Dismiss', run: voice.clearError } }
      : messagesLeft !== null && messagesLeft !== undefined && messagesLeft <= 3
        ? {
            text:
              messagesLeft === 0
                ? "You've reached today's message limit."
                : `${messagesLeft} message${messagesLeft === 1 ? '' : 's'} left today.`,
            isError: false,
            action:
              usage?.tier === 'guest' && onLogin
                ? { label: 'Log in for more', run: onLogin }
                : usage?.tier === 'free' && onUpgrade
                  ? { label: 'Upgrade for more', run: onUpgrade }
                  : undefined,
          }
        : null;

  // ---------- Home screen: the hero's message box ----------
  const ideaPill =
    'inline-flex items-center gap-1.5 rounded-full border border-leo-line px-3 py-1.5 text-left text-xs max-md:shrink-0 max-md:whitespace-nowrap max-md:py-2 text-leo-muted transition-colors hover:border-[#a35ce4] hover:text-leo-text';
  const ideas = (list: string[]) =>
    !inputText.trim() &&
    list.map((idea) => (
      <button
        key={idea}
        type="button"
        onClick={() => {
          setInputText(idea);
          textareaRef.current?.focus();
        }}
        className={ideaPill}
      >
        {idea}
      </button>
    ));
  // The photo or document shown in the mode's tile; any other files are listed next to it
  const slotFile =
    composerMode === 'chat' ? undefined : pendingFiles.find((f) => (composerMode === 'pdf' ? !f.isImage : f.isImage));
  const slot = (label: string, kind: 'photo' | 'document') => (
    <FileSlot label={label} file={slotFile} onAdd={() => pickFile(kind)} onRemove={() => slotFile && removePending(slotFile.localId)} />
  );
  const homeTop = (
    <>
      {composerMode === 'video' && slot('Start frame', 'photo')}
      {composerMode === 'video' && !gifMode && (
        <FileSlot label="End frame" onAdd={() => setHomeNotice("End frames aren't available yet. Add a start frame and describe how the clip should end.")} />
      )}
      {composerMode === 'image' && slot('Your photo', 'photo')}
      {composerMode === 'pdf' && slot('Add a file', 'document')}
      {fileTray(pendingFiles.filter((f) => f !== slotFile), '')}
      {composerMode === 'image' && !pendingFiles.length && ideas(IMAGE_IDEAS)}
      {gifMode && !pendingFiles.length && ideas(GIF_IDEAS)}
      {composerMode === 'chat' &&
        !pendingFiles.length &&
        !inputText.trim() &&
        promptSuggestions.map(({ title, description, prompt, icon: Icon }) => (
          <button
            key={title}
            type="button"
            title={description}
            onClick={() => {
              setInputText(prompt);
              textareaRef.current?.focus();
            }}
            className={ideaPill}
          >
            <Icon className="h-3.5 w-3.5" />
            {title}
          </button>
        ))}
    </>
  );
  const labelOf = <T extends string>(options: { value: T; label: string }[], value: T) => options.find((o) => o.value === value)?.label;
  const optionChip = <T extends string>(name: string, text: React.ReactNode, options: { value: T; label: string }[], value: T, onChange: (v: T) => void) => (
    <ChipMenu
      label={name}
      menu={(close) => (
        <OptionList
          label={name}
          options={options}
          value={value}
          onChange={(v) => {
            onChange(v);
            close();
          }}
        />
      )}
    >
      {/* A long choice is cut on phones, where the row has to fit */}
      <span className="flex max-md:block max-md:max-w-24 max-md:truncate max-[359px]:max-w-12">{text}</span>
    </ChipMenu>
  );
  const homeSettings = (
    <>
      {composerMode === 'image' && optionChip('Shape', imageShape || 'Any shape', IMAGE_SHAPE_CHOICES, imageShape, setImageShape)}
      {composerMode === 'image' &&
        optionChip('Style', imageStyle ? labelOf(IMAGE_STYLE_CHOICES, imageStyle) : 'Style', IMAGE_STYLE_CHOICES, imageStyle, setImageStyle)}
      {composerMode === 'video' && (
        <>
          {optionChip('Shape', videoShape || 'Any shape', VIDEO_SHAPE_CHOICES, videoShape, setVideoShape)}
          <ChipMenu
            label="Length"
            menu={() => (
              <p className="max-w-56 px-3 py-2 text-[13px] leading-5 text-leo-muted">
                {gifMode ? 'GIFs are about 4 seconds and loop.' : `Videos are about ${usage?.tier === 'pro' ? '5–10' : '5'} seconds.`} Choosing the length here isn&apos;t
                available yet.
              </p>
            )}
          >
            {gifMode ? '4 sec' : '5 sec'}
          </ChipMenu>
          {optionChip('Camera move', videoCamera ? labelOf(VIDEO_CAMERA_CHOICES, videoCamera) : <>Camera<span className="max-md:hidden">&nbsp;move</span></>, VIDEO_CAMERA_CHOICES, videoCamera, setVideoCamera)}
        </>
      )}
    </>
  );
  const homeMore = composerMode === 'video' && (
    <ChipMenu
      label="More video settings"
      className="px-2.5 max-md:border-transparent"
      menu={() => (
        <div className="space-y-2 p-2">
          <ChoiceRow label="Format" options={VIDEO_FORMAT_CHOICES} value={videoFormat} onChange={setVideoFormat} />
          <ChoiceRow label="Style" options={VIDEO_STYLE_CHOICES} value={videoStyle} onChange={setVideoStyle} />
          {!gifMode && <ChoiceRow label="Audio" options={VIDEO_AUDIO_CHOICES} value={videoAudio} onChange={setVideoAudio} />}
        </div>
      )}
    >
      <SlidersHorizontal className="h-4 w-4" />
    </ChipMenu>
  );
  const homePlaceholder = {
    chat: 'Ask Leo anything…',
    image: pendingFiles.length ? 'Describe how to change the picture…' : 'Describe the image you want…',
    video: gifMode ? 'Describe the GIF you want…' : 'Describe the scene between your frames…',
    pdf: pendingFiles.length ? 'Ask about the file…' : 'Describe the PDF you want, or paste your notes…',
  }[composerMode];
  const allowance = imageMode ? usage?.images : videoMode ? usage?.videos : undefined;
  const homeNote = homeNotice
    ? homeNotice
    : footer
      ? footer.text
      : allowance && allowance.limit > 0
        ? `${allowance.remaining} of ${allowance.limit} ${imageMode ? 'image' : 'video/GIF'}${allowance.limit === 1 ? '' : 's'} left today`
        : 'Ask Leo can make mistakes. Verify important information.';
  const homeComposer = (
    // Always dark: it sits on the gradient in both themes
    <div className="dark">
      {enhancePanel}
      <HomeComposer
        mode={composerMode}
        onMode={pickMode}
        text={inputText}
        onText={setInputText}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        textareaRef={textareaRef}
        placeholder={homePlaceholder}
        canSend={canSend}
        onSend={() => handleSubmit()}
        onDropFiles={addFiles}
        top={homeTop}
        settings={homeSettings}
        more={homeMore}
        attach={attachMenu(true)}
        tools={writingTools}
      />
      <p
        role={footer?.isError ? 'alert' : 'status'}
        className={`mx-auto mt-2 w-fit rounded-full px-3 py-0.5 text-center text-xs text-white max-md:mt-1.5 ${homeNotice || footer ? 'bg-black/60' : 'max-md:text-[#7d7889]'}`}
      >
        {homeNote}{' '}
        {!homeNotice && footer?.action && (
          <button type="button" onClick={footer.action.run} className="font-medium underline">
            {footer.action.label}
          </button>
        )}
      </p>
      {(['photo', 'document'] as const).map((kind) => (
        <input
          key={kind}
          ref={kind === 'photo' ? photoInputRef : documentInputRef}
          type="file"
          accept={kind === 'photo' ? IMAGE_ACCEPT : DOCUMENT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      ))}
    </div>
  );

  return (
    <div className="flex-1 flex h-full overflow-hidden bg-leo-bg transition-colors">
      {/* Left Column: Chat Conversation Stream & Docked Input Bar */}
      <div
        className={`relative flex-1 flex flex-col h-full overflow-hidden transition-all duration-200 ${
          isArtifactPanelOpen ? 'w-full lg:w-3/5 xl:w-7/12' : 'w-full'
        }`}
      >
        {/* Messages Stream OR Welcome Screen */}
        <div
          ref={scrollerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            pinnedToBottomRef.current = fromBottom < 120;
            setShowJump(hasMessages && fromBottom > 400);
          }}
          className={`flex-1 overflow-y-auto ${isHome ? '' : 'px-3 sm:px-4 md:px-8 py-4 sm:py-6'}`}
        >
          {messages.length === 0 && isConversationLoading ? (
            <div className="max-w-3xl mx-auto space-y-8 py-4 animate-pulse" aria-busy="true" aria-label="Loading conversation">
              <div className="flex justify-end">
                <div className="h-10 w-2/5 rounded-3xl bg-gray-100 dark:bg-zinc-800" />
              </div>
              <div className="flex gap-3.5">
                <div className="w-7 h-7 rounded-xl bg-gray-100 dark:bg-zinc-800 shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-3.5 w-11/12 rounded bg-gray-100 dark:bg-zinc-800" />
                  <div className="h-3.5 w-4/5 rounded bg-gray-100 dark:bg-zinc-800" />
                  <div className="h-3.5 w-3/5 rounded bg-gray-100 dark:bg-zinc-800" />
                </div>
              </div>
            </div>
          ) : messages.length === 0 && emptyState ? (
            emptyState
          ) : messages.length === 0 ? (
            <HomeView composer={homeComposer} onPreset={applyPreset} onOpenVideoStudio={onOpenVideoStudio} onComposerVisible={setIsHomeComposerVisible} trendingRef={trendingRef} header={homeHeader} onExploring={onExploring} />
          ) : (
            /* Active Conversation Messages */
            <div ref={contentRef} className="max-w-3xl mx-auto space-y-6">
              {hasEarlierMessages && onLoadEarlier && (
                <div className="space-y-4">
                  {isLoadingEarlier && (
                    <div className="space-y-4 py-2 animate-pulse" aria-busy="true" aria-label="Loading earlier messages">
                      <div className="flex justify-end">
                        <div className="h-9 w-2/5 rounded-3xl bg-gray-100 dark:bg-zinc-800" />
                      </div>
                      <div className="flex gap-3.5">
                        <div className="w-7 h-7 rounded-xl bg-gray-100 dark:bg-zinc-800 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-4/5 rounded bg-gray-100 dark:bg-zinc-800" />
                          <div className="h-3.5 w-3/5 rounded bg-gray-100 dark:bg-zinc-800" />
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={onLoadEarlier}
                      disabled={isLoadingEarlier}
                      className="text-xs font-medium text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 px-3 py-1.5 rounded-full border border-gray-200 dark:border-zinc-700 transition-colors disabled:opacity-50"
                    >
                      {isLoadingEarlier ? 'Loading…' : 'Load earlier messages'}
                    </button>
                  </div>
                </div>
              )}
              {messages.map((message, index) => {
                const isLast = index === messages.length - 1;
                return (
                  <MessageRow
                    key={message.id}
                    message={message}
                    isStreamingThis={!!isLoading && isLast}
                    // Only the latest answer can be regenerated (and is disabled while loading)
                    isLoading={isLast && !!isLoading}
                    onRegenerate={isLast ? onRegenerate : undefined}
                    copied={copiedMsgId === message.id}
                    onCopy={handleCopyMessage}
                    onFeedback={onFeedback ? handleFeedback : undefined}
                    onOpenArtifact={handleOpenArtifact}
                  />
                );
              })}

              {/* Waiting for the first token: a quiet typing indicator. The "Thinking" label only
                  appears when the model actually thinks (complex requests), like Claude. */}
              {isLoading &&
                messages[messages.length - 1]?.role === 'assistant' &&
                !messages[messages.length - 1]?.content &&
                !messages[messages.length - 1]?.reasoning &&
                !messages[messages.length - 1]?.thinking && (
                  <div className="flex gap-3.5 justify-start animate-in fade-in duration-200">
                    <div className="hidden sm:flex w-7 h-7 rounded-xl bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
                    </div>
                    {messages[messages.length - 1]?.generatingVideo ? (
                      <VideoProgress label={messages[messages.length - 1]?.videoLabel} startedAt={messages[messages.length - 1]?.videoStartedAt} gif={messages[messages.length - 1]?.videoGif} />
                    ) : messages[messages.length - 1]?.generatingImage ? (
                      <ImageProgress label={messages[messages.length - 1]?.imageLabel} />
                    ) : messages[messages.length - 1]?.searching ? (
                      // Live web search in progress (news, prices, scores...)
                      <div className="flex flex-col gap-2 pt-1" role="status" aria-label="Searching the web">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-zinc-300">
                          <Globe className="w-4 h-4 text-orange-500 animate-spin [animation-duration:2.5s]" />
                          <span className="search-shimmer">Searching the web…</span>
                        </div>
                        {(messages[messages.length - 1]?.sources?.length ?? 0) > 0 && (
                          <div className="text-xs text-gray-500 dark:text-zinc-400">
                            Reading {messages[messages.length - 1]!.sources!.slice(0, 3).map((s) => hostOf(s.url)).join(', ')}
                            {messages[messages.length - 1]!.sources!.length > 3 ? '…' : ''}
                          </div>
                        )}
                      </div>
                    ) : (
                      <WorkingStatus label={messages[messages.length - 1]?.statusLabel} since={messages[messages.length - 1]?.pendingSince} />
                    )}
                  </div>
                )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {isHome && !isHomeComposerVisible && (
          <BottomPromptBar
            mode={composerMode}
            onMode={pickMode}
            text={inputText}
            onText={setInputText}
            onKeyDown={handleKeyDown}
            canSend={canSend}
            onSend={() => handleSubmit()}
            fileCount={pendingFiles.length}
            note={
              footer?.isError && (
                <p role="alert" className="mx-auto mb-2 w-fit rounded-full bg-black/80 px-3 py-1 text-center text-xs text-white">
                  {footer.text}
                </p>
              )
            }
          />
        )}

        {/* Clean, Floating ChatGPT & Claude style Prompt Input Bar (the home screen has its own) */}
        {!isHome && (
        <div className="relative px-3 sm:px-4 md:px-8 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 bg-leo-bg/80 backdrop-blur-md shrink-0">
          {showJump && (
            <button
              type="button"
              onClick={jumpToLatest}
              title="Scroll to latest message"
              aria-label="Scroll to latest message"
              className="absolute -top-12 left-1/2 -translate-x-1/2 z-10 w-9 h-9 rounded-full flex items-center justify-center bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 shadow-md hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors animate-in fade-in duration-150"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          )}
          <div className="max-w-3xl mx-auto">
            {/* Input Container (Claude / ChatGPT style rounded pill container) */}
            {enhancePanel}

            {/* Files dropped anywhere on the box are attached */}
            <div
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes('Files')) return;
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false);
              }}
              onDrop={(e) => {
                if (!e.dataTransfer.files.length) return;
                e.preventDefault();
                setIsDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={`rounded-3xl bg-white dark:bg-[#202024] border shadow-md shadow-gray-200/50 dark:shadow-black/20 focus-within:border-orange-500 dark:focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 transition-all ${
                isDragging ? 'border-orange-500 ring-2 ring-orange-500/30' : 'border-gray-200 dark:border-zinc-700/80'
              }`}
            >
            {/* "Create image" mode: the next message becomes a picture */}
            {imageMode && (
              <div className="flex items-center gap-2 px-3 pt-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 py-1 pl-2.5 pr-1.5 text-xs font-medium text-orange-700 dark:text-orange-300">
                  <WandSparkles className="h-3.5 w-3.5" />
                  Create image
                  <button
                    type="button"
                    onClick={() => setPickedMode(null)}
                    title="Cancel image mode"
                    className="-my-0.5 rounded-full p-1 hover:bg-orange-500/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
                {usage?.images && usage.images.limit > 0 && (
                  <span className="text-[11px] text-gray-500 dark:text-zinc-400">
                    {usage.images.remaining} of {usage.images.limit} images left today
                  </span>
                )}
              </div>
            )}
            {/* Style and shape (Auto = Leo decides from the description), plus ideas to start from */}
            {imageMode && (
              <div className="space-y-1.5 px-3 pt-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <ChoiceRow label="Style" options={IMAGE_STYLE_CHOICES} value={imageStyle} onChange={setImageStyle} />
                  <ChoiceRow label="Shape" options={IMAGE_SHAPE_CHOICES} value={imageShape} onChange={setImageShape} />
                </div>
                {!inputText.trim() && !pendingFiles.length && (
                  <div className="flex flex-wrap gap-1.5">
                    {IMAGE_IDEAS.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          setInputText(idea);
                          textareaRef.current?.focus();
                        }}
                        className="rounded-full border border-gray-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] text-gray-600 dark:text-zinc-300 hover:border-orange-400 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* "Create video" mode: the next message becomes a short clip (from the attached photo, if any) */}
            {videoMode && (
              <div className="space-y-1.5 px-3 pt-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 py-1 pl-2.5 pr-1.5 text-xs font-medium text-orange-700 dark:text-orange-300">
                    <Clapperboard className="h-3.5 w-3.5" />
                    {gifMode ? 'Create GIF' : 'Create video'}
                    <button
                      type="button"
                      onClick={() => setPickedMode(null)}
                      title={gifMode ? 'Cancel GIF mode' : 'Cancel video mode'}
                      className="-my-0.5 rounded-full p-1 hover:bg-orange-500/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                  {usage?.videos && usage.videos.limit > 0 && (
                    <span className="text-[11px] text-gray-500 dark:text-zinc-400">
                      {/* A GIF is made from a short clip, so it uses the same daily allowance */}
                      {usage.videos.remaining} of {usage.videos.limit} video{usage.videos.limit === 1 ? '' : 's'}/GIF{usage.videos.limit === 1 ? '' : 's'} left today ·{' '}
                      {gifMode ? 'about 4 seconds, loops' : `about ${usage.tier === 'pro' ? '5–10' : '5'} seconds`}
                    </span>
                  )}
                </div>
                <ChoiceRow label="Format" options={VIDEO_FORMAT_CHOICES} value={videoFormat} onChange={setVideoFormat} />
                <ChoiceRow label="Shape" options={VIDEO_SHAPE_CHOICES} value={videoShape} onChange={setVideoShape} />
                <ChoiceRow label="Style" options={VIDEO_STYLE_CHOICES} value={videoStyle} onChange={setVideoStyle} />
                <ChoiceRow label="Camera" options={VIDEO_CAMERA_CHOICES} value={videoCamera} onChange={setVideoCamera} />
                {!gifMode && (
                  <ChoiceRow label="Audio" options={VIDEO_AUDIO_CHOICES} value={videoAudio} onChange={setVideoAudio} />
                )}
                {!inputText.trim() && !pendingFiles.length && (
                  <div className="flex flex-wrap gap-1.5">
                    {(gifMode ? GIF_IDEAS : VIDEO_IDEAS).map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          setInputText(idea);
                          textareaRef.current?.focus();
                        }}
                        className="rounded-full border border-gray-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] text-gray-600 dark:text-zinc-300 hover:border-orange-400 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {/* Attached files, waiting to be sent */}
            {fileTray(pendingFiles, 'px-3 pt-3')}

            {/* One row: the text grows upward, mic and send stay together at the bottom right */}
            <div className="flex items-end gap-1.5 pl-2 pr-2 py-2">
              {/* "+" menu: files, photos, documents, camera (guests are asked to log in) */}
              {attachMenu(false)}
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={
                  videoMode
                    ? pendingFiles.length
                      ? 'Describe how the photo should move…'
                      : gifMode
                        ? 'Describe the GIF you want…'
                        : 'Describe the video you want…'
                    : imageMode
                    ? pendingFiles.length
                      ? 'Describe how to change the picture…'
                      : 'Describe the image you want…'
                    : pendingFiles.length
                      ? 'Ask about the file…'
                      : inputPlaceholder || 'Ask Leo anything…'
                }
                rows={1}
                className="flex-1 min-w-0 self-center bg-transparent py-1.5 text-base leading-6 text-gray-900 dark:text-zinc-100 placeholder-gray-500 dark:placeholder-zinc-400 focus:outline-hidden resize-none max-h-45"
              />

              <div className="flex items-center gap-1 shrink-0">
                {writingTools}

                {/* Send / Stop Button */}
                {isLoading && onStop ? (
                  <button
                    type="button"
                    onClick={onStop}
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 active:scale-95 transition-all shadow-xs"
                    title="Stop generating"
                    aria-label="Stop generating"
                  >
                    <Square className="w-3 h-3 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSubmit()}
                    disabled={!canSend}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                      canSend
                        ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 cursor-pointer shadow-xs'
                        : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-50'
                    }`}
                    title="Send message"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}
              </div>
            </div>
            </div>

            {/* Footer: attach or voice error, remaining messages when running low, otherwise the disclaimer */}
            {footer ? (
              <div
                className={`text-center mt-2 text-[11px] ${footer.isError ? 'text-rose-600 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'}`}
                role={footer.isError ? 'alert' : undefined}
              >
                {footer.text}{' '}
                {footer.action && (
                  <button onClick={footer.action.run} className="underline font-medium">
                    {footer.action.label}
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center mt-2 text-[11px] text-gray-400 dark:text-zinc-500">
                Ask Leo can make mistakes. Verify important information.
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Right Column: Code Canvas / Artifact Inspector */}
      {isArtifactPanelOpen && (
        <div className="fixed inset-0 z-40 bg-white dark:bg-[#141417] lg:static lg:z-auto lg:block lg:w-2/5 xl:w-5/12 h-dvh lg:h-full lg:border-l border-gray-200/80 dark:border-zinc-800/80 animate-in fade-in slide-in-from-right duration-200">
          <ArtifactPanel
            // Opened from the header with nothing picked yet: show the latest item
            artifact={activeArtifact ?? allArtifacts[allArtifacts.length - 1] ?? null}
            allArtifacts={allArtifacts}
            onSelectArtifact={onSelectArtifact}
            onClose={onToggleArtifactPanel}
          />
        </div>
      )}
    </div>
  );
};

