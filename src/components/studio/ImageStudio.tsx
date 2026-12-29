'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Download, ImageIcon, Loader2, MessageSquare, Plus, RotateCw, Sparkle, Square, X } from 'lucide-react';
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
import { ImageViewer } from '../ImageViewer';
import { hasProPlan } from '../Sidebar';
import { COUNTS, IDEAS, SIZES, STYLES, SUGGESTIONS, type StudioImageOptions, type StudioSize, type StudioStyle } from './studioContent';

interface ImageStudioProps {
  // The chat of the picture being made or just made (empty before the first one)
  messages: ChatMessage[];
  isLoading: boolean;
  usage: Usage | null;
  onGenerate: (prompt: string, options: { imageOptions: StudioImageOptions; attachments: Attachment[] }) => void;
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
const ACTION = `flex h-10 items-center gap-2 rounded-[14px] border border-leo-line px-4 text-sm font-medium text-leo-text transition hover:border-leo-dim hover:bg-leo-text/5 active:scale-[0.98] ${FOCUS}`;

/** The image studio: describe a picture on the left, see it on the right. */
export const ImageStudio: React.FC<ImageStudioProps> = ({ messages, isLoading, usage, onGenerate, onRegenerate, onStop, onUpgrade, onOpenChat }) => {
  const { user } = useAuth();
  const isPro = hasProPlan(user);
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<StudioSize>('1:1');
  const [count, setCount] = useState(1);
  const [style, setStyle] = useState<StudioStyle>('photo');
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
    const picked = STYLES.find((s) => s.value === style)!;
    ready.forEach((a) => sentRef.current.add(a.id));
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

            <Choices label="Style" className="flex flex-wrap gap-1.5">
              {STYLES.map((s) => (
                <Choice key={s.value} checked={style === s.value} onSelect={() => setStyle(s.value)} className={`h-[46px] rounded-[14px] border px-[13px] text-[13px] ${style === s.value ? SELECTED : UNSELECTED}`}>
                  {s.label}
                </Choice>
              ))}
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
            onSuggestion={fillPrompt}
            onRegenerate={onRegenerate}
            onStop={onStop}
            onOpenChat={onOpenChat}
          />

          <section aria-labelledby="studio-ideas" className="mt-[25px]">
            <h2 id="studio-ideas" className="text-base font-semibold leading-6 text-leo-text">
              Need an idea? Make one like these
            </h2>
            <div className={STRIP}>
              {IDEAS.map((idea) => (
                <button key={idea.title} type="button" onClick={() => fillPrompt(idea.prompt)} title={idea.title} aria-label={`${idea.title}: use this idea`} className={TILE}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={idea.image} alt="" loading="lazy" className={TILE_IMAGE} />
                </button>
              ))}
            </div>
          </section>

          <Earlier refreshKey={isLoading} hide={messages.flatMap((m) => m.attachments ?? []).map((a) => a.id)} />
        </div>
      </div>
    </div>
  );
};

const STRIP = 'leo-swipe -mx-4 mt-1.5 flex gap-2.5 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0';
const TILE = `group aspect-[4/5] w-[108px] shrink-0 overflow-hidden rounded-[18px] bg-leo-card md:w-auto ${FOCUS}`;
const TILE_IMAGE = 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105';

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
const Choices: React.FC<{ label: string; className: string; children: React.ReactNode }> = ({ label, className, children }) => (
  <div className="mt-[17px]">
    <div className={LABEL}>{label}</div>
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
  onSuggestion: (prompt: string) => void;
  onRegenerate: () => void;
  onStop: () => void;
  onOpenChat?: () => void;
}

/** The right side: suggestions at first, then the picture being made, the finished one or an error. */
const Results: React.FC<ResultsProps> = ({ sectionRef, messages, isLoading, onSuggestion, onRegenerate, onStop, onOpenChat }) => {
  const [viewing, setViewing] = useState<number | null>(null);
  const request = messages.findLast((m) => m.role === 'user');
  const last = messages[messages.length - 1];
  const reply = last?.role === 'assistant' ? last : undefined;
  const images = reply?.attachments ?? [];
  const isCreating = isLoading && !images.length;
  const text = reply?.content.replace(/^⚠️\s*/, '').trim();

  const title = isCreating ? 'Creating…' : images.length ? 'Your image is ready' : reply?.isError ? "That didn't work" : request ? 'No image this time' : 'Ready when you are';
  const panel = `${PANEL} relative mt-3.5 flex min-h-[420px] flex-col items-center justify-center overflow-hidden p-4 md:min-h-[544px]`;

  return (
    <section ref={sectionRef} aria-label="Results" className="scroll-mt-4">
      <h2 className="text-xl font-semibold leading-6 text-leo-text" aria-live="polite">
        {title}
      </h2>
      <p className={`mt-0.5 line-clamp-2 whitespace-pre-line leading-[18px] ${request ? 'text-sm text-leo-muted' : 'text-[13px] text-leo-dim'}`}>
        {request ? request.content || 'From your photo' : 'Nothing yet. Your results show up here.'}
      </p>

      {!request ? (
        <div className={panel}>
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
      ) : isCreating ? (
        <div className={panel}>
          <div className="absolute inset-5 animate-pulse rounded-[20px] bg-leo-text/[0.06]" aria-hidden="true" />
          <div role="status" className="relative w-full max-w-[386px] rounded-[22px] border border-leo-line bg-leo-side p-5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-chart-transparent.png" alt="" className="mx-auto h-10 w-10 object-contain" />
            <p className="mt-2 text-[17px] font-semibold leading-6 text-leo-text">{reply?.imageLabel ?? reply?.statusLabel ?? 'Leo is creating your image…'}</p>
            <p className="mt-0.5 text-[13px] leading-4 text-leo-muted">Usually under a minute. Keep this page open until it&apos;s ready.</p>
            <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-leo-text/10" aria-hidden="true">
              <div className="leo-progress h-full w-2/5 rounded-full bg-leo-text" />
            </div>
            <button type="button" onClick={onStop} className={`${ACTION} mx-auto mt-4`}>
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={panel}>
            {images.length ? (
              images.map((image, i) => (
                <button key={image.id} type="button" onClick={() => setViewing(i)} aria-label="Open image" className={`cursor-zoom-in overflow-hidden rounded-[20px] ${FOCUS}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
                  <img src={attachmentUrl(image.id)} alt={request.content || 'Image created by Leo'} className="leo-fade block max-h-[510px] max-w-full object-contain" />
                </button>
              ))
            ) : (
              <div role={reply?.isError ? 'alert' : undefined} className="flex max-w-[420px] flex-col items-center text-center">
                <AlertCircle className={`h-7 w-7 ${reply?.isError ? 'text-rose-500' : 'text-leo-dim'}`} />
                <p className="mt-3 text-base leading-6 text-leo-text">{text || 'Stopped before the image was made.'}</p>
              </div>
            )}
          </div>
          {images.length > 0 && text && <p className="mt-3 text-sm leading-5 text-leo-muted">{text}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {images.length > 0 && (
              <a href={attachmentDownloadUrl(images[0].id)} download={images[0].name} className={`${ACTION} border-leo-text! bg-leo-text text-leo-bg! hover:bg-leo-text/90!`}>
                <Download className="h-4 w-4" />
                Download
              </a>
            )}
            <button type="button" onClick={onRegenerate} disabled={isLoading} className={`${ACTION} disabled:opacity-50`}>
              <RotateCw className="h-4 w-4" />
              {images.length ? 'Regenerate' : 'Try again'}
            </button>
            {onOpenChat && images.length > 0 && (
              <button type="button" onClick={onOpenChat} disabled={isLoading} className={`${ACTION} disabled:opacity-50`}>
                <MessageSquare className="h-4 w-4" />
                Open chat
              </button>
            )}
          </div>
        </>
      )}
      {viewing !== null && images[viewing] && <ImageViewer images={images} index={viewing} alt="Image created by Leo" onClose={() => setViewing(null)} />}
    </section>
  );
};

/** Pictures made before, from the library. Nothing is shown until there are some. */
const Earlier: React.FC<{ refreshKey: boolean; hide: string[] }> = ({ refreshKey, hide }) => {
  const [items, setItems] = useState<Attachment[]>([]);
  const [viewing, setViewing] = useState<number | null>(null);
  useEffect(() => {
    // Read again once a picture is finished, not while it is being made
    if (refreshKey) return;
    const controller = new AbortController();
    fetch('/api/library?kind=image', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Attachment[] } | null) => {
        if (Array.isArray(data?.items)) setItems(data.items.filter((item) => item.mimeType.startsWith('image/')));
      })
      // The studio works without them; the library shows its own error
      .catch(() => undefined);
    return () => controller.abort();
  }, [refreshKey]);

  const shown = items.filter((item) => !hide.includes(item.id)).slice(0, 6);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="studio-earlier" className="mt-[22px]">
      <h2 id="studio-earlier" className="text-base font-semibold leading-6 text-leo-text">
        Your earlier images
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
