'use client';

import React, { useRef, useState } from 'react';
import { ArrowDownToLine, LayoutTemplate, MessageSquare, Plus, RectangleVertical, RotateCw, Share, type LucideIcon } from 'lucide-react';
import type { Attachment, ChatMessage } from '@/types';
import { attachmentDownloadUrl } from '@/utils/attachments';
import { FOCUS } from './Choice';
import { FinishedVideo } from './FinishedVideo';
import { shareImage } from './finishedImages';
import { ANOTHER_TAKE, EXTEND, MAKE_VERTICAL, trimTo, type VideoSize } from './videoContent';

interface PhoneVideoResultProps {
  header: React.ReactNode;
  // The newest finished video of the chat
  video: Attachment;
  messages: ChatMessage[];
  // The next video is being made (behind "Keep browsing"): this one can be watched meanwhile
  isCreating: boolean;
  creatingPill: React.ReactNode;
  recent: React.ReactNode;
  onEdit: (wish: string, shape?: VideoSize) => void;
  // The request that failed, again
  onRetry?: () => void;
  onOpenChat?: () => void;
  // Back to the form, with what it still holds
  onEditPrompt: () => void;
}

/** A message can start below the part in view. */
const reveal = (el: HTMLElement | null) => {
  void el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};

/** Phones: the screen of a finished video. Give it the video's id as its key. */
export const PhoneVideoResult: React.FC<PhoneVideoResultProps> = ({ header, video, messages, isCreating, creatingPill, recent, onEdit, onRetry, onOpenChat, onEditPrompt }) => {
  const [words, setWords] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isVertical, setIsVertical] = useState(false);
  const wordsRef = useRef<HTMLInputElement>(null);

  const last = messages.at(-1);
  const reply = last?.role === 'assistant' ? last : undefined;
  const text = reply?.content.replace(/^⚠️\s*/, '').trim();
  // The last request made no video: said below the one that is still there
  const hasFailed = !isCreating && !reply?.attachments?.some((a) => a.id === video.id);
  // What Leo added after "Here's your video!", e.g. why it is shorter than asked
  const note = !isCreating && !hasFailed && text?.replace(/^[^.!?।]*[.!?।]+\s*/, '');

  const edit = (wish: string, shape?: VideoSize) => {
    setNotice(null);
    onEdit(wish, shape);
  };
  const apply = () => {
    if (isCreating) return;
    if (!words.trim()) return wordsRef.current?.focus();
    wordsRef.current?.blur();
    setWords('');
    edit(words.trim());
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="min-w-0 flex-1 overflow-y-auto px-4 pb-8 pt-[max(14px,env(safe-area-inset-top))] sm:px-6">
        {header}
        <section aria-label="Results">
          <h2 className="sr-only" aria-live="polite">
            Your video
          </h2>
          <div className="relative">
            <FinishedVideo video={video} onShape={(width, height) => setIsVertical(height > width)} onTrim={isCreating ? undefined : (seconds) => edit(trimTo(seconds))} />
            {isCreating && creatingPill}
          </div>

          <div role="group" aria-label="Video actions" className="leo-swipe -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-0.5 sm:-mx-6 sm:px-6">
            <Action label="Extend 5 sec" icon={Plus} disabled={isCreating} onClick={() => edit(EXTEND)} />
            <Action label="Variations" icon={LayoutTemplate} disabled={isCreating} onClick={() => edit(ANOTHER_TAKE)} />
            <Action label="Make vertical" icon={RectangleVertical} disabled={isCreating} onClick={() => (isVertical ? setNotice('This video is already vertical.') : edit(MAKE_VERTICAL, '9:16'))} />
            <Action label="Share" icon={Share} disabled={isCreating} onClick={() => void shareImage(video, 'video').then(setNotice)} />
          </div>

          <form
            aria-label="Change the video"
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
            className="mt-3 flex h-[60px] items-center gap-3 rounded-[20px] border border-leo-line bg-leo-card pl-4 pr-1.5 transition-colors focus-within:border-leo-dim"
          >
            <input
              ref={wordsRef}
              value={words}
              onChange={(e) => setWords(e.target.value)}
              disabled={isCreating}
              aria-label="Change it in words"
              placeholder="Change it in words…"
              className="h-full min-w-0 flex-1 bg-transparent text-base text-leo-text outline-none placeholder:text-leo-dim disabled:opacity-60"
            />
            <button type="submit" disabled={isCreating} className={`h-11 shrink-0 rounded-[14px] bg-[#14121a] px-4 text-sm font-semibold text-white transition enabled:active:scale-[0.97] disabled:opacity-60 dark:bg-white dark:text-[#14121a] ${FOCUS}`}>
              Apply
            </button>
          </form>

          {notice && <p ref={reveal} role="status" className="mt-2 text-sm leading-5 text-leo-muted">{notice}</p>}
          {note && <p className="mt-2 text-sm leading-5 text-leo-muted">{note}</p>}
          {hasFailed && (
            <div ref={reveal} role="alert" className="mt-3 rounded-[20px] border border-leo-line bg-leo-card p-4">
              <p className={`text-sm leading-5 ${reply?.isError ? 'text-rose-600 dark:text-rose-400' : 'text-leo-text'}`}>{text || 'No video was made.'} Your last video is still here.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {onRetry && <Action label="Try again" icon={RotateCw} onClick={onRetry} />}
                {onOpenChat && <Action label="Open chat" icon={MessageSquare} onClick={onOpenChat} />}
              </div>
            </div>
          )}
        </section>
        {recent}
      </div>

      <div className="flex shrink-0 gap-2.5 border-t border-leo-line bg-leo-bg px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 sm:px-6">
        <button type="button" onClick={onEditPrompt} disabled={isCreating} className={`h-[52px] shrink-0 whitespace-nowrap rounded-[18px] border border-leo-line px-[18px] text-[15px] font-semibold text-leo-text transition enabled:active:scale-[0.98] disabled:opacity-50 ${FOCUS}`}>
          Edit prompt
        </button>
        <a href={attachmentDownloadUrl(video.id)} download={video.name} className={`flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[18px] bg-[#14121a] text-base font-bold text-white transition active:scale-[0.98] dark:bg-white dark:text-[#14121a] ${FOCUS}`}>
          <ArrowDownToLine className="h-4 w-4" />
          Download
        </a>
      </div>
    </div>
  );
};

const Action: React.FC<{ label: string; icon: LucideIcon; disabled?: boolean; onClick: () => void }> = ({ label, icon: Icon, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`flex h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[14px] border border-leo-line bg-leo-card px-[15px] text-sm font-medium text-leo-text/90 transition enabled:active:scale-[0.97] disabled:opacity-50 ${FOCUS}`}
  >
    <Icon className="h-3.5 w-3.5" />
    {label}
  </button>
);
