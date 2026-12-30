'use client';

import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { Choice, FOCUS, moveChoice } from './Choice';
import { ALL_STYLES, STYLE_FILTERS, type StyleChoice, type StyleFilter, type StudioStyle } from './studioContent';

/** A style's sample picture. */
export const StylePicture: React.FC<{ choice: StyleChoice }> = ({ choice }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={choice.image} alt="" className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${choice.imageClass ?? ''}`} />
);

interface StyleModalProps {
  // The studio's style when this opens; only "Use this style" changes it
  value: StudioStyle;
  onUse: (style: StudioStyle) => void;
  onClose: () => void;
}

const BUTTON = `h-11 shrink-0 whitespace-nowrap rounded-2xl border text-sm transition active:scale-[0.98] ${FOCUS}`;

/** "See all styles": covers the studio (not the sidebar). Phones: a sheet from the bottom, up to the studio's header. */
export const StyleModal: React.FC<StyleModalProps> = ({ value, onUse, onClose }) => {
  const isMobile = useIsMobile();
  const [picked, setPicked] = useState(value);
  const [filter, setFilter] = useState<StyleFilter>('All');
  const [query, setQuery] = useState('');
  const galleryRef = useRef<HTMLDivElement>(null);

  const wanted = query.trim().toLowerCase();
  const shown = ALL_STYLES.filter((s) => (filter === 'All' || s.groups.includes(filter)) && `${s.label} ${s.words ?? ''}`.toLowerCase().includes(wanted));
  const isPickedShown = shown.some((s) => s.value === picked);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) onClose();
  });
  useEffect(() => {
    galleryRef.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
    const listener = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  return (
    <div className="leo-fade absolute inset-0 z-40 flex justify-center bg-black/60 md:items-center md:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-labelledby="style-modal-title"
        className="leo-pop flex w-full flex-col overflow-hidden bg-leo-card text-leo-text max-md:mt-[calc(max(14px,env(safe-area-inset-top))+64px)] max-md:rounded-t-[28px] max-md:border-x max-md:border-t max-md:border-leo-line max-md:in-[[data-keyboard]]:mt-2 md:h-[813px] md:max-h-full md:max-w-[942px] md:rounded-[28px] md:border md:border-leo-line md:shadow-2xl md:shadow-black/50"
      >
        <span aria-hidden="true" className="mx-auto mt-2.5 h-[5px] w-10 shrink-0 rounded-full bg-leo-text/25 md:hidden" />
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 md:items-start md:px-[22px] md:pt-5">
          <div className="min-w-0">
            <h2 id="style-modal-title" className="text-xl font-semibold leading-7 md:text-[22px] md:leading-7">
              Choose a style
            </h2>
            <p className="mt-px text-sm leading-[18px] text-leo-muted max-md:hidden">Leo applies it to every image you make. You can change it any time.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-leo-text/[0.07] text-leo-text/80 transition hover:bg-leo-text/[0.12] hover:text-leo-text active:scale-95 ${FOCUS}`}>
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 px-4 pt-3 md:gap-3 md:px-[22px] md:pt-[15px] lg:flex-row lg:items-center">
          <div className="relative min-w-0 lg:flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-leo-dim" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search styles"
              placeholder={isMobile ? 'Search styles' : 'Search styles, e.g. watercolor'}
              className="h-12 w-full rounded-2xl border border-leo-line bg-leo-side pl-11 pr-4 text-[15px] text-leo-text outline-none transition-colors placeholder:text-leo-dim focus:border-leo-dim max-md:text-base"
            />
          </div>
          <div role="group" aria-label="Filter styles" className="leo-swipe -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 py-0.5 md:mx-0 md:gap-[5px] md:px-0.5 lg:-mr-0.5">
            {STYLE_FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setFilter(name)}
                aria-pressed={filter === name}
                className={`h-10 shrink-0 whitespace-nowrap rounded-full border px-[15px] text-[13px] font-medium md:h-[38px] md:text-sm transition active:scale-[0.97] ${FOCUS} ${filter === name ? 'border-leo-text bg-leo-text text-leo-bg' : 'border-leo-line text-leo-text/80 hover:border-leo-dim hover:bg-leo-text/5'}`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* The only part that scrolls. The gutter keeps the cards in place when there is no scrollbar */}
        <div ref={galleryRef} className="mt-2 min-h-0 flex-1 md:mt-3.5 overflow-y-auto overscroll-contain px-4 pb-4 pt-1 md:pl-[22px] md:pr-[17px] md:[scrollbar-gutter:stable]">
          <div role="radiogroup" aria-label="Styles" onKeyDown={moveChoice} className="grid grid-cols-3 gap-x-2 gap-y-[7px] md:gap-x-3 md:gap-y-[11px] lg:grid-cols-4">
            {shown.map((s, i) => {
              const isPicked = s.value === picked;
              return (
                <Choice
                  key={s.value}
                  checked={isPicked}
                  tabStop={isPicked || (!isPickedShown && i === 0)}
                  onSelect={() => setPicked(s.value)}
                  className={`group relative min-w-0 flex-col items-stretch! justify-start! rounded-2xl border p-1 text-left text-[13px] ${isPicked ? 'border-leo-text bg-leo-text text-leo-bg' : 'border-leo-line bg-leo-side text-leo-text/90 hover:border-leo-dim'}`}
                >
                  <span className="block h-[92px] shrink-0 overflow-hidden md:h-24 rounded-xl">
                    <StylePicture choice={s} />
                  </span>
                  <span className="truncate px-1.5 pb-1 pt-1 leading-5 max-md:pb-0.5 max-md:pt-1.5 max-[374px]:px-1 max-[374px]:text-[12px] max-[339px]:px-0.5 max-[339px]:text-[11px]">{s.label}</span>
                  {isPicked && (
                    <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#14121a]">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    </span>
                  )}
                </Choice>
              );
            })}
          </div>
          {!shown.length && (
            <p role="status" className="py-16 text-center text-sm text-leo-muted">
              No styles match{wanted ? ` “${query.trim()}”` : ''}{filter === 'All' ? '' : ` in ${filter}`}.
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-leo-line px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 max-md:bg-leo-bg md:px-[22px] md:pb-[18px] md:pt-3.5">
          <p aria-live="polite" className="min-w-0 flex-1 truncate text-sm text-leo-muted">
            Selected: <span className="font-semibold text-leo-text">{ALL_STYLES.find((s) => s.value === picked)?.label}</span>
          </p>
          <button type="button" onClick={onClose} className={`${BUTTON} border-leo-line px-[15px] max-md:hidden font-medium text-leo-text/90 hover:border-leo-dim hover:bg-leo-text/5`}>
            Cancel
          </button>
          <button type="button" onClick={() => onUse(picked)} className={`${BUTTON} border-transparent bg-[#14121a] px-[17px] max-md:h-[52px] max-md:rounded-[18px] max-md:px-[21px] font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#14121a]`}>
            Use this style
          </button>
        </div>
      </div>
    </div>
  );
};
