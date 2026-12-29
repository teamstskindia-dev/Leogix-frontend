'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Camera, Clapperboard, FileText, ImageIcon, LogIn, Paperclip, Plus, Repeat, WandSparkles } from 'lucide-react';
import { ACCEPTED_FILES, DOCUMENT_ACCEPT, IMAGE_ACCEPT, MAX_ATTACHMENTS, MAX_FILE_BYTES, formatBytes } from '@/utils/attachments';

const subscribe = () => () => {};
const isTouchDevice = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

// accept: what the file picker offers; null opens the camera
const MENU_ITEMS: { label: string; hint: string; icon: typeof Paperclip; accept: string | null }[] = [
  { label: 'Upload files', hint: 'Images, PDFs, documents, code', icon: Paperclip, accept: ACCEPTED_FILES },
  { label: 'Photos & images', hint: 'JPG, PNG, WebP, GIF', icon: ImageIcon, accept: IMAGE_ACCEPT },
  { label: 'Documents', hint: 'PDF, Word, Excel, PowerPoint, CSV', icon: FileText, accept: DOCUMENT_ACCEPT },
];
const CAMERA_ITEM = { label: 'Take a photo', hint: 'Use your camera', icon: Camera, accept: null };

interface AttachMenuProps {
  canAttach: boolean;
  // Already attached to the next message (the limit is per message)
  attachedCount: number;
  onPick: (files: FileList) => void;
  onLogin?: () => void;
  // "Create image": the next message becomes a picture
  onCreateImage?: () => void;
  // "Create video": the next message becomes a short clip
  onCreateVideo?: () => void;
  // "Create GIF": the next message becomes a looping GIF
  onCreateGif?: () => void;
  // The home screen's message box: the menu opens below the button, except on phones
  opensDown?: boolean;
}

/**
 * The "+" button next to the input, like ChatGPT: files, photos, documents, or the camera on
 * phones. Guests see the same menu with a prompt to log in.
 */
export const AttachMenu: React.FC<AttachMenuProps> = ({ canAttach, attachedCount, onPick, onLogin, onCreateImage, onCreateVideo, onCreateGif, opensDown = false }) => {
  const [open, setOpen] = useState(false);
  // "Take a photo" only makes sense on phones and tablets
  const isTouch = useSyncExternalStore(subscribe, isTouchDevice, () => false);
  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const full = attachedCount >= MAX_ATTACHMENTS;

  // Close on a click outside or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  /** Opens the picker for one menu entry (accept = null: the camera). */
  const choose = (accept: string | null) => {
    setOpen(false);
    if (!canAttach) return onLogin?.();
    if (accept === null) return cameraInputRef.current?.click();
    const input = fileInputRef.current;
    if (!input) return;
    input.accept = accept;
    input.click();
  };

  const items = isTouch ? [...MENU_ITEMS, CAMERA_ITEM] : MENU_ITEMS;

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) onPick(e.target.files);
    e.target.value = '';
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <input ref={fileInputRef} type="file" multiple className="hidden" onChange={onChange} />
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onChange} />

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Add photos & files"
        aria-label="Add photos and files"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`${opensDown ? 'h-9 w-9 rounded-full max-md:h-11 max-md:w-11 max-md:rounded-[14px] max-md:border max-md:border-leo-line' : 'h-9 w-9 rounded-full'} flex items-center justify-center transition-all active:scale-95 ${
          open
            ? 'bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-100'
            : 'text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800'
        }`}
      >
        <Plus className={`w-5 h-5 transition-transform duration-150 ${open ? 'rotate-45' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Add to message"
          className={`absolute ${opensDown ? 'max-md:bottom-full max-md:left-0 max-md:mb-3 md:top-full md:right-0 md:mt-3' : 'bottom-full left-0 mb-3'} w-72 z-30 rounded-2xl border border-gray-200 dark:border-zinc-700/80 bg-white dark:bg-[#202024] p-1.5 shadow-xl shadow-gray-300/40 dark:shadow-black/40 animate-in fade-in slide-in-from-bottom-1 duration-150`}
        >
          {!canAttach && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogin?.();
              }}
              className="w-full flex items-center gap-2 mb-1 px-3 py-2 rounded-xl text-xs font-medium text-orange-700 dark:text-orange-300 bg-orange-500/10 hover:bg-orange-500/15"
            >
              <LogIn className="w-3.5 h-3.5" />
              Log in to upload files
            </button>
          )}

          {onCreateImage && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  if (!canAttach) return onLogin?.();
                  onCreateImage();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                  <WandSparkles className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900 dark:text-zinc-100">Create image</span>
                  <span className="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">Describe it and Leo draws it</span>
                </span>
              </button>
              {onCreateVideo && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    if (!canAttach) return onLogin?.();
                    onCreateVideo();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <Clapperboard className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-900 dark:text-zinc-100">Create video</span>
                    <span className="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">A short clip from your idea or photo</span>
                  </span>
                </button>
              )}
              {onCreateGif && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    if (!canAttach) return onLogin?.();
                    onCreateGif();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <Repeat className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-900 dark:text-zinc-100">Create GIF</span>
                    <span className="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">A looping GIF from your idea or photo</span>
                  </span>
                </button>
              )}
              <div className="my-1 border-t border-gray-100 dark:border-zinc-800" />
            </>
          )}

          {items.map(({ label, hint, icon: Icon, accept }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => choose(accept)}
              disabled={full}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-gray-900 dark:text-zinc-100">{label}</span>
                <span className="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">{hint}</span>
              </span>
            </button>
          ))}

          <p className="px-3 pt-1.5 pb-1 mt-1 border-t border-gray-100 dark:border-zinc-800 text-[11px] leading-4 text-gray-400 dark:text-zinc-500">
            {full
              ? `You've attached the maximum of ${MAX_ATTACHMENTS} files.`
              : `Up to ${MAX_ATTACHMENTS} files, ${formatBytes(MAX_FILE_BYTES)} each. You can also paste a screenshot or drop files here.`}
          </p>
        </div>
      )}
    </div>
  );
};
