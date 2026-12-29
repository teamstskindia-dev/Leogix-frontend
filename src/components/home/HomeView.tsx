'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play } from 'lucide-react';
import {
  EDIT_PHOTO_PRESET,
  NOTES_PDF_PRESET,
  START_CARDS,
  TRENDING,
  TRENDING_FILTERS,
  VIDEO_STUDIO_PRESET,
  matchesFilter,
  type Preset,
  type TrendingFilter,
  type TrendingItem,
} from './homeContent';

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a35ce4]';

interface HomeViewProps {
  // The message box, shown in the hero
  composer: React.ReactNode;
  onPreset: (preset: Preset) => void;
  // The hero's message box scrolled out of (or back into) view
  onComposerVisible: (visible: boolean) => void;
  trendingRef: React.RefObject<HTMLElement | null>;
}

/** The home screen: hero with the message box, starters, what's new and trending ideas. */
export const HomeView: React.FC<HomeViewProps> = ({ composer, onPreset, onComposerVisible, trendingRef }) => {
  const composerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => onComposerVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [onComposerVisible]);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-3 pb-28 sm:px-6 md:px-10">
      <section className="relative z-10 rounded-[24px] px-3 pb-3 pt-10 sm:px-6 md:rounded-[32px] md:pt-[58px]">
        <HeroBackdrop />
        <div className="relative">
          <h1 className="text-center text-[34px] font-bold leading-[1.1] tracking-[-0.03em] text-white sm:text-[44px] xl:text-[56px]">
            What should we make today?
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-center text-[15px] font-medium leading-6 text-white sm:text-lg md:max-w-none">
            Ask a question, or make an image, a video or a PDF. Leo handles the rest.
          </p>
          <div ref={composerRef} className="leo-rise mx-auto mt-[34px] max-w-[860px]">
            {composer}
          </div>
        </div>
      </section>

      <section className="mt-[50px]">
        <SectionTitle title="Start with…" hint="Pick one and Leo fills in the prompt for you." />
        <div className="mt-3 grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
          {START_CARDS.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => onPreset(card.preset)}
              className={`group flex flex-col overflow-hidden rounded-[20px] border border-leo-line bg-leo-card text-left transition duration-200 hover:-translate-y-1 hover:border-[#a35ce4]/60 hover:shadow-lg hover:shadow-black/20 ${FOCUS}`}
            >
              <span className="block h-32 w-full shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </span>
              <span className="block px-3.5 pb-3.5 pt-2.5">
                <span className="block text-[15px] font-semibold leading-[22px] text-leo-text">{card.title}</span>
                <span className="block text-[13px] leading-[22px] text-leo-dim">{card.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-[54px]">
        <SectionTitle title="New on Leo" />
        <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[543fr_543fr]">
          <div className="group relative flex min-h-[361px] flex-col items-start justify-end overflow-hidden rounded-[24px] p-7">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/home/feature-video.webp"
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f]/90 via-[#0a0a0f]/45 to-transparent" />
            <span className="leo-gradient-warm relative rounded-full px-2.5 py-1 text-xs font-semibold leading-[18px] text-white">New</span>
            <h3 className="relative mt-2 max-w-[340px] text-[26px] font-bold leading-[1.1] tracking-[-0.01em] text-white sm:text-[32px]">
              Video studio: smoother motion, longer clips
            </h3>
            <p className="relative mt-3 text-[15px] leading-6 text-white/85">Add a start and end frame and let Leo fill the scene between them.</p>
            <button
              type="button"
              onClick={() => onPreset(VIDEO_STUDIO_PRESET)}
              className={`relative mt-7 h-10 rounded-full bg-[#f4f1f8] px-[18px] text-sm font-semibold text-[#17141f] transition hover:scale-[1.04] hover:bg-white active:scale-95 ${FOCUS}`}
            >
              Try it
            </button>
          </div>
          <div className="grid gap-3.5">
            <NewsCard
              title="PDFs from your notes"
              text="Drop in notes or a link and get a clean, ready-to-share PDF."
              action="Make a PDF"
              image="/home/feature-notes.webp"
              onClick={() => onPreset(NOTES_PDF_PRESET)}
            />
            <NewsCard
              title="Edit a photo with a sentence"
              text="Change the background, light or style. Just say what you want."
              action="Edit a photo"
              image="/home/feature-photo.webp"
              onClick={() => onPreset(EDIT_PHOTO_PRESET)}
            />
          </div>
        </div>
      </section>

      <Trending sectionRef={trendingRef} onPreset={onPreset} />
    </div>
  );
};

const SectionTitle: React.FC<{ title: string; hint?: string }> = ({ title, hint }) => (
  <div>
    <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-leo-text">{title}</h2>
    {hint && <p className="text-sm leading-6 text-leo-dim">{hint}</p>}
  </div>
);

/** Gradient, soft shapes and thin wave lines behind the hero. Clips itself, so menus can overflow the hero. */
const HeroBackdrop: React.FC = () => (
  <div className="leo-hero absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
    <svg viewBox="0 0 1100 465" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <ellipse cx="780" cy="-24" rx="232" ry="122" fill="#fff" fillOpacity="0.3" />
      <path d="M0 298 C180 262 330 262 560 276 S930 268 1100 274 V465 H0Z" fill="#fff" fillOpacity="0.09" />
    </svg>
    <svg viewBox="0 0 1100 465" preserveAspectRatio="none" className="leo-waves absolute inset-y-0 left-0 h-full w-[104%]" fill="none" stroke="#fff">
      {[
        ['M0 101 C150 34 300 34 440 76 S700 84 1140 28', 0.28],
        ['M0 161 C170 86 330 96 470 148 S820 250 1140 118', 0.5],
        ['M0 236 C170 186 380 180 560 208 S900 292 1140 196', 0.4],
        ['M0 360 C240 324 420 330 620 330 S900 286 1140 314', 0.2],
      ].map(([d, opacity]) => (
        <path key={d} d={d as string} strokeOpacity={opacity} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  </div>
);

const NewsCard: React.FC<{ title: string; text: string; action: string; image: string; onClick: () => void }> = ({ title, text, action, image, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`group flex min-h-[173px] items-center gap-6 rounded-[24px] border border-leo-line bg-leo-card p-[18px] text-left transition duration-200 hover:border-[#a35ce4]/60 hover:shadow-lg hover:shadow-black/20 ${FOCUS}`}
  >
    <span className="min-w-0 flex-1">
      <span className="block text-[19px] font-semibold leading-6 text-leo-text">{title}</span>
      <span className="mt-1.5 block text-sm leading-5 text-leo-dim">{text}</span>
      <span className="mt-2.5 block text-sm font-semibold text-leo-link">
        {action} <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
      </span>
    </span>
    <span className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl sm:h-[130px] sm:w-[150px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
    </span>
  </button>
);

// Five columns on a desktop, two on a phone
const WIDTHS: [string, number][] = [
  ['(min-width: 1200px)', 5],
  ['(min-width: 960px)', 4],
  ['(min-width: 640px)', 3],
];
const subscribeWidth = (onChange: () => void) => {
  const lists = WIDTHS.map(([query]) => window.matchMedia(query));
  lists.forEach((l) => l.addEventListener('change', onChange));
  return () => lists.forEach((l) => l.removeEventListener('change', onChange));
};
const columnCount = () => WIDTHS.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 2;

/** The full set at five columns keeps its designed layout; otherwise each tile goes to the shortest column. */
function toColumns(items: TrendingItem[], count: number): TrendingItem[][] {
  const columns: TrendingItem[][] = Array.from({ length: count }, () => []);
  if (count === 5 && items.length === TRENDING.length) {
    items.forEach((item) => columns[item.column].push(item));
    return columns;
  }
  const heights = columns.map(() => 0);
  for (const item of items) {
    const shortest = heights.indexOf(Math.min(...heights));
    columns[shortest].push(item);
    heights[shortest] += 1 / item.ratio;
  }
  return columns;
}

const Trending: React.FC<{ sectionRef: React.RefObject<HTMLElement | null>; onPreset: (preset: Preset) => void }> = ({ sectionRef, onPreset }) => {
  const [filter, setFilter] = useState<TrendingFilter>('All');
  const count = useSyncExternalStore(subscribeWidth, columnCount, () => 5);
  const columns = toColumns(TRENDING.filter((item) => matchesFilter(item, filter)), count);
  return (
    <section ref={sectionRef} className="scroll-mt-4 pt-[52px]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <SectionTitle title="Trending on Leo" hint="Picked by the Leogix team. Tap one to make your own." />
        <div className="flex max-w-full gap-1.5 overflow-x-auto" role="group" aria-label="Filter trending">
          {TRENDING_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors ${
                filter === f
                  ? 'leo-gradient-warm border-transparent text-white'
                  : 'border-leo-line text-leo-text hover:border-leo-dim hover:bg-leo-text/5'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div key={filter} className="leo-rise mt-2.5 flex gap-3.5">
        {columns.map((column, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-3.5">
            {column.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPreset(item.preset)}
                aria-label={`${item.title}: use this ${item.duration ? 'video' : 'image'} idea`}
                style={{ aspectRatio: item.ratio }}
                className={`group relative w-full overflow-hidden rounded-[20px] bg-leo-card ${FOCUS}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  // `zoom` crops in from the top edge, as in the design
                  style={{ objectPosition: item.fromTop || item.zoom ? 'top' : undefined, scale: item.zoom, transformOrigin: 'top' }}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {item.duration && (
                  <span className="absolute left-3 top-3 flex h-[26px] items-center gap-2 rounded-full bg-black/55 px-3 text-xs font-semibold text-white">
                    <Play className="h-2 w-2 fill-current" />
                    {item.duration}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3.5 pb-3 pt-10 text-left text-sm font-semibold text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {item.title}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};
