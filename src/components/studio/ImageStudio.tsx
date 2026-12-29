'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Box, Brush, Circle, Download, ImageIcon, LayoutTemplate, Loader2, Maximize2, MessageSquare, PenTool, Pencil, Plus, RotateCw, Share, Sparkle, Square, SquareSlash, Type, Video, WandSparkles, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { Usage } from '@/hooks/useUsage';
import type { Attachment, ChatMessage } from '@/types';
import {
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
import { Notifications } from '../HeaderBar';
import { ImageViewer, imageBlob } from '../ImageViewer';
import { hasProPlan } from '../Sidebar';
import {
  COUNTS,
  IDEAS,
  IDEA_FILTERS,
  MORE_IDEAS,
  MORE_STYLES,
  SIZES,
  STYLES,
  SUGGESTIONS,
  type Idea,
  type IdeaFilter,
  type StudioImageOptions,
  type StudioSize,
  type StudioStyle,
} from './studioContent';

interface ImageStudioProps {
  // The chat of the picture being made or just made (empty before the first one)
  messages: ChatMessage[];
  isLoading: boolean;
  usage: Usage | null;
  onGenerate: (prompt: string, options: { imageOptions: StudioImageOptions; attachments: Attachment[] }) => void;
  // Change a finished picture: the next picture of the same chat
  onEdit: (prompt: string, options: { imageOptions: StudioImageOptions; attachments: Attachment[] }) => void;
  // Make a video that starts from a finished picture
  onAnimate: (prompt: string, image: Attachment) => void;
  onRegenerate: () => void;
  onStop: () => void;
  // Missing while payments are off on the backend
  onUpgrade?: () => void;
  onOpenChat?: () => void;
}

interface Photo {
  localId: string;
  name: string;
  previewUrl: string;
  attachment?: Attachment;
  error?: string;
}

const LABEL = 'mb-[5px] block text-sm font-semibold leading-5 text-leo-text/80';
const NOTE = 'mt-1.5 text-xs leading-4 text-leo-dim';
const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-leo-link';
const PANEL = 'rounded-[28px] border border-leo-line bg-leo-card';
const SELECTED = 'border-leo-text bg-leo-text text-leo-bg';
const UNSELECTED = 'border-leo-line text-leo-text/80 hover:border-leo-dim hover:bg-leo-text/5';

/** The image studio: describe a picture on the left, see it on the right. */
export const ImageStudio: React.FC<ImageStudioProps> = ({ messages, isLoading, usage, onGenerate, onEdit, onAnimate, onRegenerate, onStop, onUpgrade, onOpenChat }) => {
  const { user } = useAuth();
  const isPro = hasProPlan(user);
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<StudioSize>('1:1');
  const [count, setCount] = useState(1);
  const [style, setStyle] = useState<StudioStyle>('photo');
  // How many the picture on its way was asked for as
  const [requested, setRequested] = useState(1);
  const [showAllStyles, setShowAllStyles] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  // Photos that went out with a request belong to its chat: they are never deleted from here
  const sentRef = useRef(new Set<string>());

  const isUploading = photos.some((p) => !p.attachment && !p.error);
  const ready = photos.flatMap((p) => (p.attachment ? [p.attachment] : []));
  const isBlocked = isLoading || isUploading || photos.some((p) => p.error);

  const fillPrompt = (text: string) => {
    setPrompt(text);
    promptRef.current?.focus({ preventScroll: true });
    promptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const addPhotos = (list: FileList | File[]) => {
    const all = Array.from(list);
    const picked = all.filter((f) => isImageType(f.type));
    const room = MAX_ATTACHMENTS - photos.length;
    setPhotoError(
      picked.length < all.length
        ? 'Only JPG, PNG, WebP and GIF pictures can be used.'
        : picked.length > room
          ? `You can add up to ${MAX_ATTACHMENTS} photos.`
          : null,
    );
    for (const original of picked.slice(0, Math.max(0, room))) {
      const localId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const patch = (change: Partial<Photo>) => setPhotos((prev) => prev.map((p) => (p.localId === localId ? { ...p, ...change } : p)));
      setPhotos((prev) => [...prev, { localId, name: original.name, previewUrl: URL.createObjectURL(original) }]);
      void (async () => {
        try {
          const file = await prepareForUpload(original);
          if (file.size > MAX_FILE_BYTES) throw new Error(`Too big (max ${formatBytes(MAX_FILE_BYTES)})`);
          patch({ attachment: await uploadFile(file) });
        } catch (err) {
          patch({ error: (err as Error).message });
        }
      })();
    }
  };

  const removePhoto = (photo: Photo) => {
    URL.revokeObjectURL(photo.previewUrl);
    // Uploaded but never sent: remove it from storage too
    if (photo.attachment && !sentRef.current.has(photo.attachment.id)) {
      void fetch(attachmentUrl(photo.attachment.id), { method: 'DELETE' }).catch(() => {});
    }
    setPhotos((prev) => prev.filter((p) => p.localId !== photo.localId));
    setPhotoError(null);
  };

  const showResults = () => {
    // One column: the results are below the form
    if (window.matchMedia('(max-width: 1119px)').matches) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const generate = () => {
    if (isBlocked) return;
    // Nothing described yet: the prompt is what is missing
    if (!prompt.trim() && !ready.length) return promptRef.current?.focus();
    const picked = [...STYLES, ...MORE_STYLES].find((s) => s.value === style)!;
    ready.forEach((a) => sentRef.current.add(a.id));
    setRequested(count);
    onGenerate([prompt.trim(), picked.words].filter(Boolean).join('\n\n'), {
      imageOptions: { aspectRatio: SIZES.find((s) => s.value === size)!.aspectRatio, ...(picked.style ? { style: picked.style } : {}) },
      attachments: ready,
    });
    showResults();
  };

  const images = usage?.images;
  const allowance = [
    !isPro && 'Counts toward your free plan limit',
    images && images.limit > 0 && `${images.remaining} of ${images.limit} left today`,
  ].filter(Boolean);

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-6 md:px-10 md:pb-12 md:pt-[25px]">
      <header className="flex items-center gap-3 md:h-11">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-leo-line bg-leo-card text-leo-text">
          <ImageIcon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-semibold leading-7 text-leo-text md:text-[26px] md:leading-[26px]">Image studio</h1>
          <p className="text-sm leading-[18px] text-leo-muted md:mt-1">Describe it, or start from a photo. Leo handles the rest.</p>
        </div>
        <PlanPill isPro={isPro} onUpgrade={onUpgrade} />
        {/* Phones: the bell is in the bar above */}
        <div className="hidden md:block">
          <Notifications />
        </div>
      </header>

      <div className="mt-5 grid gap-6 min-[1120px]:grid-cols-[384px_minmax(0,1fr)] min-[1120px]:items-start min-[1120px]:gap-[18px]">
        {/* ---------- Create an image ---------- */}
        <form
          aria-label="Create an image"
          onSubmit={(e) => {
            e.preventDefault();
            generate();
          }}
          className={`${PANEL} overflow-hidden`}
        >
          <div className="leo-studio relative h-[93px] overflow-hidden px-[21px] pt-[18px] text-white">
            <Waves />
            <h2 className="relative text-2xl font-semibold leading-8">Create an image</h2>
            <p className="relative text-base leading-6">Describe it and pick a look</p>
          </div>

          <div className="px-[19px] pb-[18px] pt-[17px]">
            <label htmlFor="studio-prompt" className={LABEL}>
              Prompt
            </label>
            <textarea
              id="studio-prompt"
              ref={promptRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  generate();
                }
              }}
              onPaste={(e) => {
                if (!e.clipboardData.files.length) return;
                e.preventDefault();
                addPhotos(e.clipboardData.files);
              }}
              placeholder="Describe the image you want…"
              className="block h-[142px] w-full resize-none rounded-[18px] border border-leo-line bg-leo-side px-[15px] py-3.5 text-base leading-[23px] text-leo-text outline-none transition-colors placeholder:text-leo-dim focus:border-leo-dim"
            />

            <div className={`${LABEL} mt-5`} id="studio-photo">
              Reference photo <span className="font-normal text-leo-dim">(optional)</span>
            </div>
            <div
              role="group"
              aria-labelledby="studio-photo"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addPhotos(e.dataTransfer.files);
              }}
              className="flex flex-wrap gap-2"
            >
              {photos.map((photo) => (
                <div key={photo.localId} className="flex h-16 min-w-0 flex-[1_1_70%] items-center gap-2.5 rounded-2xl border border-leo-line bg-leo-side pl-2 pr-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
                  <img src={photo.previewUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-leo-text">{photo.name}</span>
                    {photo.error && <span className="block truncate text-xs text-rose-600 dark:text-rose-400" title={photo.error}>{photo.error}</span>}
                  </span>
                  {!photo.attachment && !photo.error && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-leo-dim" aria-label="Uploading" />}
                  <button type="button" onClick={() => removePhoto(photo)} aria-label={`Remove ${photo.name}`} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text ${FOCUS}`}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {photos.length < MAX_ATTACHMENTS && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label={photos.length ? 'Add another photo' : undefined}
                  className={`flex items-center justify-center gap-2.5 rounded-2xl border border-dashed border-leo-text/25 text-sm font-medium text-leo-text/80 transition-colors hover:border-leo-text/50 hover:bg-leo-text/5 ${FOCUS} ${photos.length ? 'h-16 min-w-16 flex-1' : 'h-[62px] w-full'}`}
                >
                  <Plus className="h-4 w-4" />
                  {!photos.length && 'Add a photo to edit or copy its look'}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                hidden
                onChange={(e) => {
                  if (e.target.files) addPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
            {photoError && <p role="alert" className="mt-1.5 text-xs leading-4 text-rose-600 dark:text-rose-400">{photoError}</p>}

            <Choices label="Size" className="grid grid-cols-4 gap-1.5">
              {SIZES.map((s) => (
                <Choice key={s.value} checked={size === s.value} onSelect={() => setSize(s.value)} className={`h-[60px] flex-col gap-1 rounded-[14px] border text-[13px] ${size === s.value ? SELECTED : UNSELECTED}`}>
                  <span className={`rounded-[3px] border-[1.5px] border-current ${s.icon}`} aria-hidden="true" />
                  {s.value}
                </Choice>
              ))}
            </Choices>
            {size === '4:5' && <p role="status" className={NOTE}>4:5 isn&apos;t available yet. Leo uses 3:4, the closest shape.</p>}

            <Choices label="How many" className="grid grid-cols-2 gap-1 rounded-2xl bg-leo-side p-1">
              {COUNTS.map((n) => (
                <Choice key={n} checked={count === n} onSelect={() => setCount(n)} className={`h-10 rounded-xl text-sm ${count === n ? 'bg-leo-text text-leo-bg' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'}`}>
                  {n}
                </Choice>
              ))}
            </Choices>
            {count > 1 && <p role="status" className={NOTE}>Leo makes one image at a time for now, so you will get 1.</p>}

            <Choices
              label="Style"
              className="grid grid-cols-3 gap-[5px]"
              action={
                <button type="button" onClick={() => setShowAllStyles(!showAllStyles)} aria-expanded={showAllStyles} className={`-my-2 rounded-md py-2 text-sm font-semibold leading-5 text-leo-link hover:underline ${FOCUS}`}>
                  {showAllStyles ? 'Show fewer styles' : 'See all styles →'}
                </button>
              }
            >
              {/* The picked style always stays in view */}
              {[...STYLES, ...MORE_STYLES.filter((s) => showAllStyles || s.value === style)].map((s) => {
                const Icon = STYLE_ICONS[s.value];
                return (
                  <Choice
                    key={s.value}
                    checked={style === s.value}
                    onSelect={() => setStyle(s.value)}
                    className={`group min-w-0 flex-col items-stretch! justify-start! overflow-hidden rounded-2xl border p-1 text-left text-xs ${style === s.value ? SELECTED : 'border-leo-line bg-leo-side text-leo-text/80 hover:border-leo-dim'}`}
                  >
                    <span className="block h-[58px] overflow-hidden rounded-xl">
                      {s.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.image} alt="" className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${s.imageClass ?? ''}`} />
                      ) : (
                        <span className="leo-studio flex h-full w-full items-center justify-center text-white">{Icon && <Icon className="h-5 w-5" />}</span>
                      )}
                    </span>
                    <span className="truncate px-1 pb-[3px] pt-[5px] leading-[18px]">{s.label}</span>
                  </Choice>
                );
              })}
            </Choices>

            <button
              type="submit"
              disabled={isBlocked}
              className={`leo-gradient mt-[17px] flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[18px] text-base font-bold text-white transition enabled:hover:brightness-110 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 dark:bg-white dark:bg-none! dark:text-[#14121a] dark:enabled:hover:bg-[#ece8f4] dark:enabled:hover:brightness-100 ${FOCUS}`}
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkle className="h-4 w-4" />}
              {isLoading ? 'Creating…' : 'Generate 1 image'}
            </button>
            {allowance.length > 0 && <p className="mt-2.5 text-center text-xs leading-4 text-leo-dim">{allowance.join(' · ')}</p>}
          </div>
        </form>

        {/* ---------- Results ---------- */}
        <div className="min-w-0">
          <Results
            sectionRef={resultsRef}
            messages={messages}
            isLoading={isLoading}
            requested={requested}
            videosLeft={usage?.videos && usage.videos.limit > 0 ? usage.videos.remaining : undefined}
            onEdit={(wish, image) => {
              setRequested(1);
              // Keeps the shape of the picture it starts from
              const aspectRatio = messages.findLast((m) => m.imageOptions?.aspectRatio)?.imageOptions?.aspectRatio as StudioImageOptions['aspectRatio'];
              onEdit(wish, { imageOptions: aspectRatio ? { aspectRatio } : {}, attachments: [image] });
              showResults();
            }}
            onAnimate={onAnimate}
            onSuggestion={fillPrompt}
            onRegenerate={onRegenerate}
            onStop={onStop}
            onOpenChat={onOpenChat}
          />

          {messages.length === 0 && (
            <Ideas
              onPick={(idea) => {
                setStyle(idea.style);
                fillPrompt(idea.prompt);
              }}
            />
          )}

          <Earlier refreshKey={isLoading} hide={messages.flatMap((m) => m.attachments ?? []).map((a) => a.id)} />
        </div>
      </div>
    </div>
  );
};

const STRIP = 'leo-swipe -mx-4 mt-1.5 flex gap-2.5 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0';
const TILE = `group aspect-[4/5] w-[108px] shrink-0 overflow-hidden rounded-[18px] bg-leo-card md:w-auto ${FOCUS}`;
const TILE_IMAGE = 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105';

// Styles that have no sample picture
const STYLE_ICONS: Partial<Record<StudioStyle, LucideIcon>> = { illustration: Brush, '3d': Box, minimal: Circle, poster: Type, logo: PenTool, auto: WandSparkles };

/** "Need an idea?": pictures by category; one fills in its prompt and style. */
const Ideas: React.FC<{ onPick: (idea: Idea) => void }> = ({ onPick }) => {
  const [filter, setFilter] = useState<IdeaFilter>('All');
  const [showMore, setShowMore] = useState(false);
  const matches = (idea: Idea) => filter === 'All' || idea.category === filter;
  const more = MORE_IDEAS.filter(matches);
  const shown = [...IDEAS.filter(matches), ...(showMore ? more : [])];
  return (
    <section aria-labelledby="studio-ideas" className="@container mt-[27px]">
      <h2 id="studio-ideas" className="text-xl font-semibold leading-6 text-leo-text">
        Need an idea?
      </h2>
      <p className="mt-0.5 text-base leading-[22px] text-leo-dim">Tap one to use its prompt and style. New ideas are added by the Leogix team.</p>
      <div role="group" aria-label="Filter ideas" className="leo-swipe -mx-4 mt-2 flex gap-1 overflow-x-auto px-4 py-0.5 sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:px-0">
        {IDEA_FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setFilter(name)}
            aria-pressed={filter === name}
            className={`h-[38px] shrink-0 whitespace-nowrap rounded-full border px-[15px] text-sm font-medium transition active:scale-[0.97] ${FOCUS} ${filter === name ? SELECTED : UNSELECTED}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-[11px] grid grid-cols-3 gap-2.5 @[600px]:grid-cols-6">
        {shown.map((idea) => (
          <button key={idea.title} type="button" onClick={() => onPick(idea)} aria-label={`${idea.title}: use this idea`} className={`group relative aspect-[4/5] overflow-hidden rounded-[18px] bg-leo-card text-left ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={idea.image} alt="" loading="lazy" className={`${TILE_IMAGE} ${idea.imageClass ?? ''}`} />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-2 pt-8 text-xs font-medium leading-[15px] text-white">{idea.title}</span>
          </button>
        ))}
      </div>
      {more.length > 0 && (
        <button type="button" onClick={() => setShowMore(!showMore)} aria-expanded={showMore} className={`mx-auto mt-4 flex h-[46px] items-center rounded-2xl border border-leo-line bg-leo-card px-5 text-sm font-medium text-leo-text transition hover:border-leo-dim hover:bg-leo-text/5 active:scale-[0.98] ${FOCUS}`}>
          {showMore ? 'Show fewer ideas' : 'Show more ideas'}
        </button>
      )}
    </section>
  );
};

const PlanPill: React.FC<{ isPro: boolean; onUpgrade?: () => void }> = ({ isPro, onUpgrade }) => {
  const look = 'flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-leo-line bg-leo-card px-[15px] text-sm font-medium text-leo-text/80';
  if (isPro) return <span className={look}>Pro plan</span>;
  if (!onUpgrade) return <span className={look}>Free plan</span>;
  return (
    <button type="button" onClick={onUpgrade} title="See the plans" className={`${look} transition-colors hover:border-leo-dim hover:text-leo-text ${FOCUS}`}>
      Free plan
    </button>
  );
};

/** One setting of the form: its label and its choices (arrow keys move between them). */
const Choices: React.FC<{ label: string; className: string; action?: React.ReactNode; children: React.ReactNode }> = ({ label, className, action, children }) => (
  <div className="mt-[17px]">
    <div className="flex items-start justify-between">
      <div className={LABEL}>{label}</div>
      {action}
    </div>
    <div
      role="radiogroup"
      aria-label={label}
      className={className}
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const all = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]'));
        const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length];
        next.focus();
        next.click();
      }}
    >
      {children}
    </div>
  </div>
);

const Choice: React.FC<{ checked: boolean; onSelect: () => void; className: string; children: React.ReactNode }> = ({ checked, onSelect, className, children }) => (
  <button
    type="button"
    role="radio"
    aria-checked={checked}
    tabIndex={checked ? 0 : -1}
    onClick={onSelect}
    className={`flex items-center justify-center font-medium transition active:scale-[0.97] ${FOCUS} ${className}`}
  >
    {children}
  </button>
);

const Waves: React.FC = () => (
  <svg viewBox="0 0 380 95" preserveAspectRatio="none" className="leo-waves absolute inset-y-0 left-0 h-full w-[104%]" fill="none" stroke="#fff" aria-hidden="true">
    <ellipse cx="265" cy="-6" rx="86" ry="26" fill="#fff" fillOpacity="0.28" stroke="none" />
    <path d="M0 62 C60 50 120 52 190 56 S320 52 395 56 V95 H0Z" fill="#fff" fillOpacity="0.07" stroke="none" />
    {[
      ['M0 21 C52 4 104 4 152 14 S242 16 395 4', 0.25],
      ['M0 33 C58 16 114 20 162 32 S250 58 395 22', 0.28],
      ['M0 49 C58 38 130 36 194 43 S310 62 395 40', 0.22],
    ].map(([d, opacity]) => (
      <path key={d} d={d as string} strokeOpacity={opacity} vectorEffect="non-scaling-stroke" />
    ))}
  </svg>
);

interface ResultsProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  messages: ChatMessage[];
  isLoading: boolean;
  // How many pictures were asked for
  requested: number;
  videosLeft?: number;
  onSuggestion: (prompt: string) => void;
  onEdit: (prompt: string, image: Attachment) => void;
  onAnimate: (prompt: string, image: Attachment) => void;
  onRegenerate: () => void;
  onStop: () => void;
  onOpenChat?: () => void;
}

const TOP_BUTTON = `flex h-[42px] items-center gap-2.5 rounded-[14px] border border-leo-line px-4 text-sm font-medium text-leo-text transition enabled:hover:border-leo-dim enabled:hover:bg-leo-text/5 enabled:active:scale-[0.98] disabled:opacity-50 ${FOCUS}`;
const TOOL = `flex h-[46px] items-center gap-2.5 rounded-[14px] border text-sm font-medium transition enabled:active:scale-[0.98] ${FOCUS}`;
const TOOL_PLAIN = 'border-leo-line bg-leo-card text-leo-text/90 enabled:hover:border-leo-dim enabled:hover:text-leo-text';

/** The right side: suggestions at first, then the picture being made, the finished one or an error. */
const Results: React.FC<ResultsProps> = ({ sectionRef, messages, isLoading, requested, videosLeft, onSuggestion, onEdit, onAnimate, onRegenerate, onStop, onOpenChat }) => {
  const [viewing, setViewing] = useState(false);
  // A picture picked from the row of small ones; the next request shows its own picture again
  const [picked, setPicked] = useState<{ id: string; at: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [isAnimating, setIsAnimating] = useState(false);
  const wordsRef = useRef<HTMLInputElement>(null);

  const request = messages.findLast((m) => m.role === 'user');
  const last = messages[messages.length - 1];
  const reply = last?.role === 'assistant' ? last : undefined;
  // Every picture of this chat: the first one, its variations and its edits
  const made = messages.flatMap((m) => (m.role === 'assistant' ? (m.attachments ?? []) : [])).filter((a) => a.mimeType.startsWith('image/'));
  const isCreating = isLoading && !reply?.attachments?.length;
  const image = isCreating ? undefined : ((picked?.at === messages.length && made.find((a) => a.id === picked.id)) || reply?.attachments?.[0]);
  const text = reply?.content.replace(/^⚠️\s*/, '').trim();
  const canUse = !!image && !isLoading;
  // What the shown picture was asked for with (an older one can be picked)
  const shownFor = image ? (messages.slice(0, messages.findIndex((m) => m.role === 'assistant' && m.attachments?.some((a) => a.id === image.id))).findLast((m) => m.role === 'user') ?? request) : request;

  const title = isCreating ? 'Creating…' : image ? 'Your results' : reply?.isError ? "That didn't work" : request ? 'No image this time' : 'Ready when you are';
  const panel = `${PANEL} relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden p-4 md:min-h-[544px]`;

  // A finished picture's five actions fit on one row
  const pad = isCreating ? 'px-4' : 'px-[13px]';

  if (!request) {
    return (
      <section ref={sectionRef} aria-label="Results" className="scroll-mt-4">
        <h2 className="text-xl font-semibold leading-6 text-leo-text">{title}</h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-leo-dim">Nothing yet. Your results show up here.</p>
        <div className={`${panel} mt-3.5`}>
          <span className="flex h-[68px] w-[68px] items-center justify-center rounded-[22px] border border-leo-line bg-leo-text/[0.04] text-leo-text/80">
            <ImageIcon className="h-6 w-6" />
          </span>
          <h3 className="mt-[17px] text-center text-2xl font-semibold leading-8 text-leo-text">Your images will appear here</h3>
          <p className="mt-0.5 text-center text-base leading-6 text-leo-muted">Write a prompt<span className="hidden min-[1120px]:inline"> on the left</span>, or start with one of these.</p>
          <div className="mt-5 flex w-full max-w-[442px] flex-col gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.prompt}
                type="button"
                onClick={() => onSuggestion(s.prompt)}
                className={`group flex min-h-16 items-center gap-3 rounded-[20px] border border-leo-line bg-leo-text/[0.03] py-2 pl-2 pr-4 text-left text-sm font-medium leading-[18px] text-leo-text transition hover:border-leo-dim hover:bg-leo-text/[0.07] active:scale-[0.99] ${FOCUS}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                <span className="flex-1">{s.prompt}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-leo-muted transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const edit = (prompt: string) => {
    if (!image || isLoading) return;
    setNotice(null);
    onEdit(prompt, image);
  };

  const apply = () => {
    const wish = words.trim();
    if (!image || isLoading) return;
    if (isAnimating) return onAnimate(wish || 'Bring this picture to life with gentle, natural movement', image);
    if (!wish) return wordsRef.current?.focus();
    setWords('');
    edit(wish);
  };

  const share = async () => {
    if (!image) return;
    setNotice(null);
    try {
      if (!navigator.share) throw new Error('not supported');
      const blob = await imageBlob(image.id);
      const file = new File([blob], image.name, { type: blob.type || image.mimeType });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error('files not shareable');
      await navigator.share({ files: [file], title: image.name });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') setNotice("This browser couldn't share the image. Download it instead.");
    }
  };

  const downloadAll = () => {
    made.forEach((item, i) => {
      // One after the other: browsers drop downloads started at the same moment
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = attachmentDownloadUrl(item.id);
        link.download = item.name;
        link.click();
      }, i * 600);
    });
  };

  return (
    <section ref={sectionRef} aria-label="Results" className="scroll-mt-4">
      <h2 className="text-xl font-semibold leading-6 text-leo-text" aria-live="polite">
        {title}
      </h2>
      {/* The words a style adds to the prompt are left out */}
      <p className="mt-1 line-clamp-2 text-base leading-[19px] text-leo-dim">{(shownFor ?? request).content.replace(/(^|\n\n)Style: .*$/, '') || 'From your photo'}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <button type="button" onClick={() => { setPicked(null); setNotice(null); onRegenerate(); }} disabled={isLoading} className={TOP_BUTTON}>
          <RotateCw className="h-3.5 w-3.5" />
          {image || isCreating ? 'Regenerate' : 'Try again'}
        </button>
        <button type="button" onClick={downloadAll} disabled={isLoading || !made.length} className={TOP_BUTTON}>
          Download all
        </button>
        {isCreating && (
          <button type="button" onClick={onStop} className={TOP_BUTTON}>
            <Square className="h-3 w-3 fill-current" />
            Stop
          </button>
        )}
      </div>

      {isCreating ? (
        <div className={`${panel} mt-3.5`}>
          <div className={`absolute inset-5 grid animate-pulse gap-3.5 ${requested > 1 ? 'grid-cols-2' : ''}`} aria-hidden="true">
            {Array.from({ length: requested }, (_, i) => (
              <div key={i} data-placeholder className={`rounded-[20px] bg-leo-text/[0.06] ${requested === 3 && i === 2 ? 'col-span-2' : ''}`} />
            ))}
          </div>
          <div role="status" className="relative w-full max-w-[388px] rounded-[22px] border border-leo-line bg-leo-side/90 px-5 pb-[18px] pt-5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-chart-transparent.png" alt="" className="mx-auto h-10 w-10 object-contain" />
            <p className="mt-2 text-[17px] font-semibold leading-6 text-leo-text">
              Leo is creating {requested > 1 ? `${requested} images` : 'your image'}…
            </p>
            <p className="mt-0.5 text-[13px] leading-4 text-leo-muted">
              Usually under a minute. Keep this page open until it&apos;s ready.
              {requested > 1 && ' For now you will get 1 image.'}
            </p>
            <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-leo-text/10" aria-hidden="true">
              <div className="leo-progress h-full w-2/5 rounded-full bg-leo-text" />
            </div>
            {/* What the server says it is doing */}
            {(reply?.imageLabel ?? reply?.statusLabel) && <p className="mt-2 text-xs leading-4 text-leo-dim">{reply?.imageLabel ?? reply?.statusLabel}</p>}
          </div>
        </div>
      ) : image ? (
        <div className={`${PANEL} relative mt-3.5 h-[420px] overflow-hidden md:h-[544px]`}>
          <button type="button" onClick={() => setViewing(true)} aria-label="Open image" className={`absolute inset-0 cursor-zoom-in overflow-hidden rounded-[inherit] bg-[#15131c] focus-visible:ring-inset ${FOCUS}`}>
            {/* The sides the picture leaves free show its own colours, dark and blurred */}
            {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
            <img src={attachmentUrl(image.id)} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-90 blur-2xl brightness-[0.35]" />
            {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
            <img key={image.id} src={attachmentUrl(image.id)} alt={shownFor?.content || 'Image created by Leo'} className="leo-fade absolute inset-0 h-full w-full object-contain" />
          </button>
          <p className="pointer-events-none absolute left-[17px] top-[17px] rounded-full bg-[#0b0a10]/70 px-3 py-[5px] text-[13px] leading-5 text-[#f4f2f8]">
            Option {made.findIndex((a) => a.id === image.id) + 1} of {made.length}
          </p>
        </div>
      ) : (
        <div className={`${panel} mt-3.5`}>
          <div role={reply?.isError ? 'alert' : undefined} className="flex max-w-[420px] flex-col items-center text-center">
            <AlertCircle className={`h-7 w-7 ${reply?.isError ? 'text-rose-500' : 'text-leo-dim'}`} />
            <p className="mt-3 text-base leading-6 text-leo-text">{text || 'Stopped before the image was made.'}</p>
          </div>
        </div>
      )}

      {made.length > 0 && (
        <div role="group" aria-label="Images in this chat" className={`leo-swipe flex overflow-x-auto transition-opacity ${isCreating ? 'mt-4 gap-4 p-1' : 'mt-3.5 gap-[18px] p-1.5'} ${isLoading ? 'opacity-35' : ''}`}>
          {made.map((item, i) => (
            <button
              key={item.id}
              type="button"
              disabled={isLoading}
              onClick={() => setPicked({ id: item.id, at: messages.length })}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={item.id === image?.id}
              className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-leo-card ring-offset-4 ring-offset-leo-bg ${FOCUS} ${item.id === image?.id ? 'ring-2 ring-leo-text' : ''}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
              <img src={attachmentUrl(item.id)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {(isCreating || made.length > 0) && (
        <div className={`transition-opacity ${canUse ? '' : 'opacity-35'}`}>
          <div role="group" aria-label="Image actions" className={`flex flex-wrap gap-x-1.5 ${isCreating ? 'mt-5 gap-y-1.5' : 'mt-3.5 gap-y-[11px]'}`}>
            <button type="button" disabled={!canUse} onClick={() => edit('Make a variation of this picture: same subject and style, with a different composition and details')} className={`${TOOL} ${pad} ${TOOL_PLAIN}`}>
              <LayoutTemplate className="h-3.5 w-3.5" />
              Variations
            </button>
            <button
              type="button"
              disabled={!canUse}
              aria-pressed={isAnimating}
              onClick={() => {
                setIsAnimating(!isAnimating);
                setNotice(null);
                wordsRef.current?.focus();
              }}
              className={`${TOOL} ${pad} ${isAnimating ? 'border-leo-dim bg-leo-active text-leo-text' : TOOL_PLAIN}`}
            >
              <Video className="h-4 w-4" />
              Animate into video
            </button>
            <button type="button" disabled={!canUse} onClick={() => setNotice("Upscaling isn't available yet.")} className={`${TOOL} ${pad} ${TOOL_PLAIN}`}>
              <Maximize2 className="h-3.5 w-3.5" />
              Upscale
            </button>
            <button type="button" disabled={!canUse} onClick={() => edit('Remove the background from this picture')} className={`${TOOL} ${pad} ${TOOL_PLAIN}`}>
              <SquareSlash className="h-3.5 w-3.5" />
              Remove background
            </button>
            <button type="button" disabled={!canUse} onClick={() => void share()} className={`${TOOL} ${pad} ${TOOL_PLAIN}`}>
              <Share className="h-3.5 w-3.5" />
              Share
            </button>
            {image && canUse ? (
              <a href={attachmentDownloadUrl(image.id)} download={image.name} className={`${TOOL} border-leo-text bg-leo-text px-5 text-leo-bg hover:bg-leo-text/90`}>
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            ) : (
              <button type="button" disabled className={`${TOOL} border-leo-text bg-leo-text px-5 text-leo-bg`}>
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            )}
            {onOpenChat && canUse && (
              <button type="button" onClick={onOpenChat} className={`${TOOL} ${pad} ${TOOL_PLAIN}`}>
                <MessageSquare className="h-3.5 w-3.5" />
                Open chat
              </button>
            )}
          </div>
          {notice && <p role="status" className="mt-2 text-sm leading-5 text-leo-muted">{notice}</p>}

          <form
            aria-label={isAnimating ? 'Animate into video' : 'Refine the image'}
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
            className={`flex h-[66px] items-center gap-3 rounded-[20px] border border-leo-line bg-leo-card pl-[18px] pr-[9px] transition-colors focus-within:border-leo-dim ${isCreating ? 'mt-3.5' : 'mt-2.5'}`}
          >
            {isAnimating ? <Video className="h-4 w-4 shrink-0 text-leo-text/80" /> : <Pencil className="h-4 w-4 shrink-0 text-leo-text/80" />}
            <input
              ref={wordsRef}
              value={words}
              onChange={(e) => setWords(e.target.value)}
              disabled={!canUse}
              aria-label={isAnimating ? 'Describe the movement' : 'Refine in words'}
              placeholder={isAnimating ? 'Describe the movement, e.g. “slow push-in”' : 'Refine in words, e.g. “make the background deep blue”'}
              className="h-full min-w-0 flex-1 truncate bg-transparent text-[15px] text-leo-text outline-none placeholder:text-leo-dim max-md:text-base"
            />
            <button type="submit" disabled={!canUse} className={`h-11 shrink-0 rounded-[14px] bg-leo-text px-[18px] text-sm font-semibold text-leo-bg transition enabled:hover:bg-leo-text/90 enabled:active:scale-[0.97] ${FOCUS}`}>
              {isAnimating ? 'Create video' : 'Apply'}
            </button>
          </form>
          {isAnimating && canUse && (
            <p className={NOTE}>
              The video is made in this image&apos;s chat{videosLeft === undefined ? '.' : `. ${videosLeft} left today, shared by videos and GIFs.`}
            </p>
          )}
        </div>
      )}
      {/* What Leo said about it */}
      {image && image.id === reply?.attachments?.[0]?.id && text && <p className="mt-3 text-sm leading-5 text-leo-muted">{text}</p>}
      {viewing && image && <ImageViewer images={made} index={Math.max(0, made.findIndex((a) => a.id === image.id))} alt="Image created by Leo" onClose={() => setViewing(false)} />}
    </section>
  );
};

/** Pictures made before, from the library. Nothing is shown until there are some. */
const Earlier: React.FC<{ refreshKey: boolean; hide: string[] }> = ({ refreshKey, hide }) => {
  const [items, setItems] = useState<(Attachment & { createdAt: string })[]>([]);
  const [viewing, setViewing] = useState<number | null>(null);
  useEffect(() => {
    // Read again once a picture is finished, not while it is being made
    if (refreshKey) return;
    const controller = new AbortController();
    fetch('/api/library?kind=image', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: (Attachment & { createdAt: string })[] } | null) => {
        if (Array.isArray(data?.items)) setItems(data.items.filter((item) => item.mimeType.startsWith('image/')));
      })
      // The studio works without them; the library shows its own error
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshKey]);

  const other = items.filter((item) => !hide.includes(item.id));
  const today = other.filter((item) => new Date(item.createdAt).toDateString() === new Date().toDateString());
  const shown = (today.length ? today : other).slice(0, 6);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="studio-earlier" className="mt-[22px]">
      <h2 id="studio-earlier" className="text-base font-semibold leading-6 text-leo-text">
        {today.length ? 'Earlier today' : 'Your earlier images'}
      </h2>
      <div className={STRIP}>
        {shown.map((item, i) => (
          <button key={item.id} type="button" onClick={() => setViewing(i)} aria-label="Open image" className={TILE}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
            <img src={attachmentUrl(item.id)} alt="" loading="lazy" className={TILE_IMAGE} />
          </button>
        ))}
      </div>
      {viewing !== null && shown[viewing] && <ImageViewer images={shown} index={viewing} alt="Image created by Leo" onClose={() => setViewing(null)} />}
    </section>
  );
};
