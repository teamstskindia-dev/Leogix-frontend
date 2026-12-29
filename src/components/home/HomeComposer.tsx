'use client';

import React from 'react';
import { ArrowUp, FileText, ImageIcon, Loader2, MessageCircle, Plus, Sparkle, Video, X } from 'lucide-react';
import { ChipMenu, OptionList } from './ChipMenu';
import type { ComposerMode } from './homeContent';

export const MODES: { value: ComposerMode; label: string; icon: typeof Video }[] = [
  { value: 'chat', label: 'Chat', icon: MessageCircle },
  { value: 'image', label: 'Image', icon: ImageIcon },
  { value: 'video', label: 'Video', icon: Video },
  { value: 'pdf', label: 'PDF', icon: FileText },
];

// The message box is dark in both themes, so `dark:` can't tell them apart: `html.dark` is the page's theme
const SendButton: React.FC<{ onClick: () => void; disabled: boolean }> = ({ onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title="Send"
    aria-label="Send"
    className="leo-gradient flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-white transition enabled:hover:scale-105 enabled:hover:brightness-110 enabled:active:scale-95 disabled:cursor-not-allowed [html.dark_&]:bg-white [html.dark_&]:bg-none! [html.dark_&]:text-[#17141f] max-md:order-7 max-md:ml-auto max-md:mt-1.5 max-md:h-12 max-md:w-12 max-md:rounded-2xl max-md:bg-white max-md:bg-none! max-md:text-[#17141f] max-md:shadow-[0_8px_24px_rgba(124,58,237,0.45)]"
  >
    <ArrowUp className="h-5 w-5" />
  </button>
);

interface HomeComposerProps {
  mode: ComposerMode;
  onMode: (mode: ComposerMode) => void;
  text: string;
  onText: (text: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  canSend: boolean;
  onSend: () => void;
  onDropFiles: (files: FileList) => void;
  // Row above the text (frames, photo, ideas), settings of the mode (`more`: the ones behind an icon),
  // the "+" menu, and the tools before "send"
  top: React.ReactNode;
  settings: React.ReactNode;
  more: React.ReactNode;
  attach: React.ReactNode;
  tools: React.ReactNode;
}

/**
 * The hero's message box. Everything it shows and changes lives in ChatWorkspace.
 * Phones have their own arrangement (`order`): modes, frames and tools, text, then "+", settings and send.
 */
export const HomeComposer: React.FC<HomeComposerProps> = ({
  mode, onMode, text, onText, onKeyDown, onPaste, textareaRef, placeholder, canSend, onSend, onDropFiles, top, settings, more, attach, tools,
}) => (
  <div
    onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
    onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      onDropFiles(e.dataTransfer.files);
    }}
    className="rounded-[26px] border border-white/45 bg-[#1e1a26]/[0.97] p-3 shadow-[0_24px_60px_-12px_rgba(20,8,40,0.6)] transition-colors focus-within:border-white/60 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-1.5 max-md:rounded-[28px] max-md:border-[#2b2a32] max-md:bg-[#15131c] max-md:p-3.5 max-md:focus-within:border-[#4a4657] md:p-4"
  >
    <div
      className={`flex min-h-[71px] items-center gap-2 max-md:order-2 max-md:mt-3 max-md:min-h-[66px] max-md:min-w-0 md:flex-wrap ${
        mode === 'chat' ? 'flex-wrap max-md:basis-full' : 'leo-swipe max-md:flex-1 max-md:basis-0 max-md:overflow-x-auto'
      }`}
    >
      {top}
    </div>
    <textarea
      ref={textareaRef}
      value={text}
      onChange={(e) => onText(e.target.value)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      placeholder={placeholder}
      aria-label="Message Leo"
      rows={2}
      className="mt-3 block min-h-[62px] w-full resize-none bg-transparent px-1.5 py-1 text-lg leading-7 text-leo-text placeholder-leo-dim outline-none max-md:order-4 max-md:mt-2 max-md:min-h-[88px] max-md:px-1 max-md:text-[17px]"
    />
    <div className="mt-2.5 flex flex-wrap items-center gap-2 max-md:contents">
      <div role="radiogroup" aria-label="What to make" className="flex h-[42px] items-center rounded-[14px] bg-[#0e0c13] p-1 max-md:order-1 max-md:h-12 max-md:basis-full max-md:gap-1 max-md:rounded-2xl">
        {MODES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => onMode(value)}
            className={`flex h-[34px] items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium transition-colors max-md:h-10 max-md:flex-1 max-md:justify-center max-md:gap-[7px] max-md:rounded-xl max-md:px-0 ${
              mode === value ? 'bg-[#f4f1f8] text-[#17141f]' : 'text-leo-muted hover:text-leo-text'
            }`}
          >
            <Icon className="h-4 w-4 max-md:h-3.5 max-md:w-3.5 max-[359px]:hidden" />
            {label}
          </button>
        ))}
      </div>
      <div className="contents max-md:order-6 max-md:mt-1.5 max-md:flex max-md:gap-1.5 max-[359px]:gap-1">{settings}</div>
      {more && <div className="contents max-md:order-3 max-md:mt-3 max-md:block">{more}</div>}
      <div className="ml-auto flex items-center gap-0.5 max-md:contents">
        <div className="max-md:order-5 max-md:mr-0.5 max-md:mt-1.5 max-[359px]:mr-0">{attach}</div>
        <div className={`flex items-center gap-0.5 ${mode === 'chat' || mode === 'pdf' ? 'max-md:order-6 max-md:mt-1.5 max-md:flex-1 max-md:justify-end' : 'max-md:order-3 max-md:mt-3'}`}>{tools}</div>
        <span className="ml-1.5 flex max-md:contents">
          <SendButton onClick={onSend} disabled={!canSend} />
        </span>
      </div>
    </div>
  </div>
);

interface FileSlotProps {
  label: string;
  // The chosen file, if any
  file?: { name: string; previewUrl?: string; status: 'uploading' | 'ready' | 'error' };
  onAdd: () => void;
  onRemove?: () => void;
}

/** Dashed tile for one file: "Start frame", "Your photo", "Add a file". */
export const FileSlot: React.FC<FileSlotProps> = ({ label, file, onAdd, onRemove }) => (
    <div className="relative h-[71px] w-24 shrink-0 max-md:h-[66px] max-md:w-[84px]">
      {file ? (
        <div
          title={file.name}
          className={`flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] border bg-[#0e0c13] ${file.status === 'error' ? 'border-rose-500' : 'border-leo-line'}`}
        >
          {file.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={file.previewUrl} alt={file.name} className="h-full w-full object-cover" />
          ) : (
            <span className="truncate px-2 text-xs text-leo-muted">{file.name}</span>
          )}
          {file.status === 'uploading' && (
            <span className="absolute inset-0 flex items-center justify-center rounded-[14px] bg-black/50">
              <Loader2 className="h-4 w-4 animate-spin text-white" />
            </span>
          )}
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${file.name}`}
            title="Remove"
            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[#45414f] max-md:rounded-2xl bg-[#0e0c13] text-xs font-medium text-leo-muted transition-colors hover:border-[#a35ce4] hover:text-leo-text"
        >
          <Plus className="h-4 w-4" />
          {label}
        </button>
      )}
    </div>
);

interface BottomPromptBarProps {
  mode: ComposerMode;
  onMode: (mode: ComposerMode) => void;
  text: string;
  onText: (text: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  canSend: boolean;
  onSend: () => void;
  fileCount: number;
  // Shown above the bar, e.g. an upload error
  note?: React.ReactNode;
}

/** The same message in one line, shown once the hero's message box has scrolled away. Phones have the bottom bar there. */
export const BottomPromptBar: React.FC<BottomPromptBarProps> = ({ mode, onMode, text, onText, onKeyDown, canSend, onSend, fileCount, note }) => (
  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 md:block">
    <div className="leo-rise pointer-events-auto mx-auto max-w-[720px]">
      {note}
      <div className="flex items-center gap-2.5 rounded-[22px] border border-leo-line bg-leo-card py-[9px] pl-[18px] pr-2 shadow-[0_18px_50px_-8px_rgba(0,0,0,0.65)] transition-colors focus-within:border-[#a35ce4]/70">
        <Sparkle className="h-4 w-4 shrink-0 text-[#ec4880] dark:fill-current dark:text-leo-text" />
        <textarea
          rows={1}
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Describe what you want, or tap a card above…"
          aria-label="Describe what you want"
          className="h-6 min-w-0 flex-1 resize-none bg-transparent text-[15px] leading-6 text-leo-text placeholder-leo-dim outline-none"
        />
        {fileCount > 0 && (
          <span className="shrink-0 text-xs text-leo-muted">
            {fileCount} file{fileCount === 1 ? '' : 's'}
          </span>
        )}
        <ChipMenu
          up
          align="right"
          label="What to make"
          menu={(close) => (
            <OptionList
              label="What to make"
              options={MODES}
              value={mode}
              onChange={(m) => {
                onMode(m);
                close();
              }}
            />
          )}
        >
          {MODES.find((m) => m.value === mode)?.label}
        </ChipMenu>
        <SendButton onClick={onSend} disabled={!canSend} />
      </div>
    </div>
  </div>
);
