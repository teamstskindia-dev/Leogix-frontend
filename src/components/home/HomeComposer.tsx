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

const SendButton: React.FC<{ onClick: () => void; disabled: boolean }> = ({ onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title="Send"
    aria-label="Send"
    className="leo-gradient flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-white transition enabled:hover:scale-105 enabled:hover:brightness-110 enabled:active:scale-95 disabled:cursor-not-allowed"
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
  // Row above the text (frames, photo, ideas), settings of the mode, and the tools before "send"
  top: React.ReactNode;
  settings: React.ReactNode;
  tools: React.ReactNode;
}

/** The hero's message box. Everything it shows and changes lives in ChatWorkspace. */
export const HomeComposer: React.FC<HomeComposerProps> = ({
  mode, onMode, text, onText, onKeyDown, onPaste, textareaRef, placeholder, canSend, onSend, onDropFiles, top, settings, tools,
}) => (
  <div
    onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
    onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      onDropFiles(e.dataTransfer.files);
    }}
    className="rounded-[26px] border border-white/45 bg-[#1e1a26]/[0.97] p-3 shadow-[0_24px_60px_-12px_rgba(20,8,40,0.6)] transition-colors focus-within:border-white/60 sm:p-4"
  >
    <div className="flex min-h-[71px] flex-wrap items-center gap-2">{top}</div>
    <textarea
      ref={textareaRef}
      value={text}
      onChange={(e) => onText(e.target.value)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      placeholder={placeholder}
      aria-label="Message Leo"
      rows={2}
      className="mt-3 block min-h-[62px] w-full resize-none bg-transparent px-1.5 py-1 text-base leading-7 text-leo-text placeholder-leo-dim outline-none sm:text-lg"
    />
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="What to make" className="flex h-[42px] items-center rounded-[14px] bg-[#0e0c13] p-1">
        {MODES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => onMode(value)}
            className={`flex h-[34px] items-center gap-2 rounded-[10px] px-2.5 text-[13px] font-medium transition-colors sm:px-3 ${
              mode === value ? 'bg-[#f4f1f8] text-[#17141f]' : 'text-leo-muted hover:text-leo-text'
            }`}
          >
            <Icon className="hidden h-4 w-4 min-[420px]:block" />
            {label}
          </button>
        ))}
      </div>
      {settings}
      <div className="ml-auto flex items-center gap-0.5">
        {tools}
        <span className="ml-1.5 flex">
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
    <div className="relative h-[71px] w-24 shrink-0">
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
          className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[#45414f] bg-[#0e0c13] text-xs font-medium text-leo-muted transition-colors hover:border-[#a35ce4] hover:text-leo-text"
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

/** The same message in one line, shown once the hero's message box has scrolled away. */
export const BottomPromptBar: React.FC<BottomPromptBarProps> = ({ mode, onMode, text, onText, onKeyDown, canSend, onSend, fileCount, note }) => (
  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
    <div className="leo-rise pointer-events-auto mx-auto max-w-[720px]">
      {note}
      <div className="flex items-center gap-2.5 rounded-[22px] border border-leo-line bg-leo-card py-[9px] pl-[18px] pr-2 shadow-[0_18px_50px_-8px_rgba(0,0,0,0.65)] transition-colors focus-within:border-[#a35ce4]/70">
        <Sparkle className="h-4 w-4 shrink-0 text-[#ec4880]" />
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
