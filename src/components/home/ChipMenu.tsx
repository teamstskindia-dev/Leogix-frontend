'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

/** Closes something open on a click outside `ref` or Escape. */
export function useDismiss(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open]);
}

interface ChipMenuProps {
  // What the chip shows
  children: React.ReactNode;
  label: string;
  menu: (close: () => void) => React.ReactNode;
  up?: boolean;
  align?: 'left' | 'right';
  className?: string;
}

/** A small outlined button that opens a panel: the settings next to the mode switch. */
export const ChipMenu: React.FC<ChipMenuProps> = ({ children, label, menu, up, align = 'left', className = '' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDismiss(ref, open, close);
  // Moved left when it would run off the right edge of a narrow screen
  const keepOnScreen = useCallback((panel: HTMLDivElement | null) => {
    if (!panel) return;
    const over = panel.getBoundingClientRect().right - (document.documentElement.clientWidth - 12);
    if (over > 0) panel.style.marginLeft = `${-over}px`;
  }, []);
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={`flex h-[38px] items-center rounded-xl border px-3 text-[13px] font-medium text-leo-text transition-colors hover:border-leo-dim hover:bg-leo-text/5 max-md:h-11 max-md:rounded-[14px] max-md:text-leo-text/80 max-[359px]:px-2 ${
          open ? 'border-leo-dim bg-leo-text/5' : 'border-leo-line'
        } ${className}`}
      >
        {children}
      </button>
      {open && (
        <div
          ref={align === 'left' ? keepOnScreen : undefined}
          className={`leo-pop absolute z-30 w-max max-w-[min(24rem,88vw)] rounded-2xl border border-leo-line bg-leo-card p-1.5 text-leo-text shadow-xl shadow-black/30 ${
            up ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          {menu(close)}
        </div>
      )}
    </div>
  );
};

/** One choice from a list, inside a ChipMenu. */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="min-w-36">
      {options.map((o) => (
        <button
          key={o.value || 'auto'}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`block w-full rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors ${
            value === o.value ? 'bg-leo-active text-leo-text' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
