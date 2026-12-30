'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, LayoutTemplate, Loader2, Maximize2, Share, SquareSlash, Video, type LucideIcon } from 'lucide-react';
import type { Attachment, ChatMessage } from '@/types';
import { attachmentDownloadUrl, attachmentUrl } from '@/utils/attachments';
import { ImageViewer } from '../ImageViewer';
import { FOCUS } from './Choice';
import { DEFAULT_MOVEMENT, NO_UPSCALE, REMOVE_BACKGROUND, VARIATION, finishedImages, requestOf, shareImage, writtenPrompt } from './finishedImages';

interface PhoneResultProps {
  header: React.ReactNode;
  // A chat with at least one finished picture
  messages: ChatMessage[];
  isLoading: boolean;
  videosLeft?: number;
  onEdit: (prompt: string, image: Attachment) => void;
  onAnimate: (prompt: string, image: Attachment) => void;
  onStop: () => void;
  // Back to the form, filled in as it was sent
  onEditPrompt: () => void;
}

/** A message can start below the part in view. */
const reveal = (el: HTMLElement | null) => {
  void el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

/** Phones: the screen of a finished picture. It stays while a change to it is being made. */
export const PhoneResult: React.FC<PhoneResultProps> = ({ header, messages, isLoading, videosLeft, onEdit, onAnimate, onStop, onEditPrompt }) => {
  const made = finishedImages(messages);
  // Both hold until the next picture is there: then that one is shown, and the words are done with
  const [picked, setPicked] = useState<{ id: string; at: number } | null>(null);
  const [typed, setTyped] = useState({ text: '', at: 0 });
  const words = typed.at === made.length ? typed.text : '';
  const [isAnimating, setIsAnimating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  const wordsRef = useRef<HTMLInputElement>(null);

  const newest = messages.findLast((m) => m.role === 'assistant' && finishedImages([m]).length);
  const image = (picked?.at === made.length && made.find((a) => a.id === picked.id)) || (newest ? finishedImages([newest])[0] : undefined);
  const pageRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  // A new picture is at the top of the page
  useEffect(() => {
    // (Newer browsers return a promise here, which an effect must not return)
    void pageRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [made.length]);
  // The small picture of the one shown stays in view
  useEffect(() => {
    const row = rowRef.current;
    const small = row?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!row || !small) return;
    const left = small.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (left < 0 || left + small.offsetWidth > row.clientWidth) row.scrollBy({ left: left - (row.clientWidth - small.offsetWidth) / 2, behavior: 'smooth' });
  }, [image?.id]);
  if (!image) return null;
  const index = made.findIndex((a) => a.id === image.id);
  const request = requestOf(messages, image);

  const last = messages[messages.length - 1];
  const isMaking = isLoading && !last.attachments?.length;
  // The last change didn't give a picture: say why, below the one that is still there
  const failure = !isLoading && last.role === 'assistant' && !last.attachments?.length ? last.content.replace(/^⚠️\s*/, '').trim() || 'Stopped before the image was made.' : null;

  const edit = (prompt: string) => {
    if (isLoading) return;
    setNotice(null);
    // The picture being changed stays in view, also when it isn't the newest
    setPicked({ id: image.id, at: made.length });
    onEdit(prompt, image);
  };

  const apply = () => {
    const wish = words.trim();
    if (isLoading) return;
    if (isAnimating) return onAnimate(wish || DEFAULT_MOVEMENT, image);
    if (!wish) return wordsRef.current?.focus();
    wordsRef.current?.blur();
    edit(wish);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div ref={pageRef} className="flex-1 overflow-y-auto px-4 pb-6 pt-[max(14px,env(safe-area-inset-top))] sm:px-6">
        {header}
        <section aria-label="Results">
          <div className="relative mt-3.5 overflow-hidden rounded-[28px] bg-leo-card">
            <button type="button" onClick={() => setViewing(true)} aria-label="Open image" className={`block w-full rounded-[inherit] focus-visible:ring-inset ${FOCUS}`}>
              {/* Until it is loaded, it takes the space of the shape that was asked for */}
              {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
              <img
                key={image.id}
                src={attachmentUrl(image.id)}
                alt={request?.content || 'Image created by Leo'}
                style={{ aspectRatio: `auto ${(request?.imageOptions?.aspectRatio ?? '1:1').replace(':', ' / ')}` }}
                className={`leo-fade block h-auto w-full transition-opacity ${isMaking ? 'opacity-50' : ''}`}
              />
            </button>
            <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#0b0a10]/70 px-2.5 py-1 text-xs font-medium leading-5 text-[#f4f2f8]">
              Option {index + 1} of {made.length}
            </p>
            {isMaking && (
              <div role="status" className="absolute inset-x-3 bottom-3 flex items-center gap-2.5 rounded-[18px] bg-[#0b0a10]/85 py-1.5 pl-4 pr-1.5 text-sm text-[#f4f2f8]">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span className="min-w-0 flex-1 truncate">{last.imageLabel ?? last.statusLabel ?? 'Leo is creating your image…'}</span>
                <button type="button" onClick={onStop} className={`h-10 shrink-0 rounded-[14px] bg-white/15 px-4 font-medium transition active:scale-95 ${FOCUS}`}>
                  Stop
                </button>
              </div>
            )}
          </div>

          <div ref={rowRef} role="group" aria-label="Images in this chat" className="leo-swipe -mx-4 mt-3.5 flex gap-[18px] overflow-x-auto px-[21px] py-[5px] sm:-mx-6 sm:px-[29px]">
            {made.map((item, i) => (
              <button
                key={item.id}
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setPicked({ id: item.id, at: made.length });
                  setNotice(null);
                }}
                aria-label={`Show image ${i + 1}`}
                aria-pressed={i === index}
                className={`h-[92px] w-[73.5px] shrink-0 overflow-hidden rounded-xl bg-leo-card ring-offset-[3px] ring-offset-leo-bg transition-opacity disabled:opacity-50 ${FOCUS} ${i === index ? 'ring-2 ring-leo-text' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API */}
                <img src={attachmentUrl(item.id)} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>

          <div role="group" aria-label="Image actions" className="leo-swipe -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-0.5 sm:-mx-6 sm:px-6">
            <Action label="Variations" icon={LayoutTemplate} disabled={isLoading} onClick={() => edit(VARIATION)} />
            <Action
              label="Animate"
              icon={Video}
              disabled={isLoading}
              pressed={isAnimating}
              onClick={() => {
                setIsAnimating(!isAnimating);
                setNotice(null);
                wordsRef.current?.focus();
              }}
            />
            <Action label="Upscale" icon={Maximize2} disabled={isLoading} onClick={() => setNotice(NO_UPSCALE)} />
            <Action label="Remove background" icon={SquareSlash} disabled={isLoading} onClick={() => edit(REMOVE_BACKGROUND)} />
            <Action label="Share" icon={Share} disabled={isLoading} onClick={() => void shareImage(image).then(setNotice)} />
          </div>

          <form
            aria-label={isAnimating ? 'Animate into video' : 'Refine the image'}
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
            className="mt-3 flex h-[60px] items-center gap-3 rounded-[20px] border border-leo-line bg-leo-card pl-4 pr-1.5 transition-colors focus-within:border-leo-dim"
          >
            <input
              ref={wordsRef}
              value={words}
              onChange={(e) => setTyped({ text: e.target.value, at: made.length })}
              disabled={isLoading}
              aria-label={isAnimating ? 'Describe the movement' : 'Refine in words'}
              placeholder={isAnimating ? 'Describe the movement…' : 'Refine in words…'}
              className="h-full min-w-0 flex-1 bg-transparent text-base text-leo-text outline-none placeholder:text-leo-dim disabled:opacity-60"
            />
            <button type="submit" disabled={isLoading} className={`h-11 shrink-0 rounded-[14px] bg-[#14121a] px-4 text-sm font-semibold text-white transition enabled:active:scale-[0.97] disabled:opacity-60 dark:bg-white dark:text-[#14121a] ${FOCUS}`}>
              {isAnimating ? 'Create video' : 'Apply'}
            </button>
          </form>
          {isAnimating && (
            <p className="mt-1.5 text-xs leading-4 text-leo-dim">
              The video is made in this image&apos;s chat{videosLeft === undefined ? '.' : `. ${videosLeft} left today, shared by videos and GIFs.`}
            </p>
          )}
          {notice && <p ref={reveal} role="status" className="mt-2 text-sm leading-5 text-leo-muted">{notice}</p>}
          {failure && <p ref={reveal} role="alert" className="mt-2 text-sm leading-5 text-rose-600 dark:text-rose-400">{failure}</p>}

          <p className="mt-4 whitespace-pre-line break-words text-[13px] leading-[19px] text-leo-dim">{writtenPrompt(request)}</p>
        </section>
      </div>

      <div className="flex shrink-0 gap-2.5 border-t border-leo-line bg-leo-bg px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 sm:px-6">
        <button type="button" onClick={onEditPrompt} disabled={isLoading} className={`h-[52px] shrink-0 whitespace-nowrap rounded-[18px] border border-leo-line px-[18px] text-[15px] font-semibold text-leo-text transition enabled:active:scale-[0.98] disabled:opacity-50 ${FOCUS}`}>
          Edit prompt
        </button>
        <a href={attachmentDownloadUrl(image.id)} download={image.name} className={`flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[18px] bg-[#14121a] text-base font-bold text-white transition active:scale-[0.98] dark:bg-white dark:text-[#14121a] ${FOCUS}`}>
          <ArrowDownToLine className="h-4 w-4" />
          Download
        </a>
      </div>
      {viewing && <ImageViewer images={made} index={index} alt="Image created by Leo" onClose={() => setViewing(false)} />}
    </div>
  );
};

const Action: React.FC<{ label: string; icon: LucideIcon; disabled: boolean; pressed?: boolean; onClick: () => void }> = ({ label, icon: Icon, disabled, pressed, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-pressed={pressed}
    className={`flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] border px-4 text-sm font-medium transition enabled:active:scale-[0.97] disabled:opacity-50 ${FOCUS} ${pressed ? 'border-leo-dim bg-leo-active text-leo-text' : 'border-leo-line bg-leo-card text-leo-text/90'}`}
  >
    <Icon className="h-3.5 w-3.5" />
    {label}
  </button>
);
