'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play, Sparkle } from 'lucide-react';
import { useIsMobile } from '@/hooks/useIsMobile';
import {
  EDIT_PHOTO_PRESET,
  NOTES_PDF_PRESET,
  START_CARDS,
  TRENDING,
  TRENDING_FILTERS,
  TRENDING_FILTERS_PHONE,
  TRENDING_PHONE,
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
  onOpenVideoStudio: () => void;
  // The hero's message box scrolled out of (or back into) view
  onComposerVisible: (visible: boolean) => void;
  trendingRef: React.RefObject<HTMLElement | null>;
  // Phones: shown at the top of the hero
  header?: React.ReactNode;
  // Trending came into (or left) the upper half of the screen
  onExploring?: (exploring: boolean) => void;
}

/** The home screen: hero with the message box, starters, what's new and trending ideas. */
export const HomeView: React.FC<HomeViewProps> = ({ composer, onPreset, onOpenVideoStudio, onComposerVisible, trendingRef, header, onExploring }) => {
  const composerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => onComposerVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [onComposerVisible]);
  useEffect(() => {
    const el = trendingRef.current;
    if (!el || !onExploring) return;
    const observer = new IntersectionObserver(([entry]) => onExploring(entry.isIntersecting), { rootMargin: '0px 0px -50% 0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [trendingRef, onExploring]);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-6 md:px-10 md:pb-28">
      <section className="relative z-10 max-md:-mx-4 max-md:px-4 max-md:pt-[max(0.875rem,env(safe-area-inset-top))] md:rounded-[32px] md:px-6 md:pb-3 md:pt-[58px]">
        <HeroBackdrop />
        <PhoneBackdrop />
        <div className="relative">
          {header}
          <h1 className="text-[36px] font-semibold leading-[38px] tracking-[-0.03em] text-white max-md:mt-[114px] max-md:max-w-[300px] max-md:px-1.5 md:text-center md:text-[44px] md:font-bold md:leading-[1.1] md:dark:translate-y-[5px] xl:text-[56px]">
            What should we make today?
          </h1>
          <p className="text-base leading-[23px] text-white max-md:mt-3.5 max-md:px-1.5 md:font-medium md:dark:translate-y-[3px] md:dark:font-normal md:mx-auto md:mt-3 md:text-center md:text-lg md:leading-6">
            Ask a question, or make an image, a video or a PDF.<span className="max-md:hidden"> Leo handles the rest.</span>
          </p>
          <div ref={composerRef} className="leo-rise mx-auto mt-[38px] max-w-[860px] md:mt-[34px]">
            {composer}
          </div>
        </div>
      </section>

      <section className="mt-2.5 md:mt-[50px]">
        <SectionTitle title="Start with…" hint={<>Pick one and Leo fills in the prompt<span className="max-md:hidden"> for you</span>.</>} />
        <div className="mt-[11px] leo-swipe max-md:-mx-4 max-md:flex max-md:snap-x max-md:scroll-px-5 max-md:gap-3 max-md:overflow-x-auto max-md:px-5 md:mt-3 md:grid md:grid-cols-3 md:gap-3.5 xl:grid-cols-6">
          {START_CARDS.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => onPreset(card.preset)}
              className={`group flex flex-col overflow-hidden rounded-[20px] border border-leo-line bg-leo-card text-left transition duration-200 hover:-translate-y-1 hover:border-[#a35ce4]/60 hover:shadow-lg hover:shadow-black/20 max-md:w-[138px] max-md:shrink-0 max-md:snap-start max-md:rounded-[22px] ${FOCUS}`}
            >
              <span className="block h-[150px] w-full shrink-0 overflow-hidden md:h-32">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </span>
              <span className="block px-3.5 pb-3.5 pt-2.5 max-md:flex max-md:flex-1 max-md:flex-col max-md:justify-center max-md:px-3 max-md:pb-3 max-md:pt-2">
                <span className="block text-[15px] font-semibold leading-[22px] text-leo-text max-md:text-sm max-md:leading-[18px]">{card.title}</span>
                <span className="block text-[13px] leading-[22px] text-leo-dim max-md:mt-0.5 max-md:text-xs max-md:leading-[14px]">{card.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-9 md:mt-[54px] md:dark:mt-[56px]">
        <SectionTitle title="New on Leo" />
        <div className="mt-[11px] grid gap-3 md:mt-3.5 md:gap-3.5 lg:grid-cols-[543fr_543fr]">
          <div className="group relative flex min-h-[361px] flex-col items-start justify-end overflow-hidden rounded-[24px] p-7 max-md:min-h-[300px] max-md:rounded-[28px] max-md:p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/home/feature-video.webp"
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f]/90 via-[#0a0a0f]/45 to-transparent" />
            <span className="leo-gradient-warm relative rounded-full px-2.5 py-1 text-xs font-semibold leading-[18px] text-white dark:bg-white dark:bg-none! dark:text-[#17141f] max-md:h-6 max-md:bg-white max-md:bg-none! max-md:py-[3px] max-md:text-[#17141f]">New</span>
            <h3 className="relative mt-2 max-w-[340px] text-[26px] font-bold leading-[1.1] tracking-[-0.01em] text-white max-md:mt-1 max-md:text-[25px] max-md:font-semibold max-md:leading-7 md:text-[32px] md:dark:mt-2.5 md:dark:font-semibold">
              Video studio: smoother motion, longer clips
            </h3>
            <p className="relative mt-3 text-[15px] leading-6 text-white/85 max-md:mt-[9px] max-md:text-sm max-md:leading-[19px] md:dark:mt-2 md:dark:text-white/75">Add a start and end frame and let Leo fill the scene between them.</p>
            <button
              type="button"
              onClick={onOpenVideoStudio}
              className={`relative mt-7 h-10 max-md:mt-4 rounded-full bg-[#f4f1f8] px-[18px] text-sm font-semibold text-[#17141f] transition hover:scale-[1.04] hover:bg-white active:scale-95 ${FOCUS}`}
            >
              Try it
            </button>
          </div>
          <div className="grid gap-3 md:gap-3.5">
            <NewsCard
              title="PDFs from your notes"
              text={<>Drop in notes or a link and get a clean<span className="max-md:hidden">, ready-to-share</span> PDF.</>}
              action="Make a PDF"
              image="/home/feature-notes.webp"
              onClick={() => onPreset(NOTES_PDF_PRESET)}
            />
            <NewsCard
              title="Edit a photo with a sentence"
              text={<>Change the background, light or style.<span className="max-md:hidden"> Just say what you want.</span></>}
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

const SectionTitle: React.FC<{ title: string; hint?: React.ReactNode }> = ({ title, hint }) => (
  <div className="max-md:px-1">
    <h2 className="text-[21px] md:text-[22px] font-semibold leading-7 tracking-[-0.01em] text-leo-text">{title}</h2>
    {hint && <p className="text-sm leading-6 text-leo-dim">{hint}</p>}
  </div>
);

/** Gradient, soft shapes and thin wave lines behind the hero. Clips itself, so menus can overflow the hero. */
const HeroBackdrop: React.FC = () => (
  <div className="leo-hero absolute inset-0 hidden overflow-hidden rounded-[inherit] md:block" aria-hidden="true">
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

/** The same on phones: it runs behind the header and fades into the page. */
const PhoneBackdrop: React.FC = () => (
  <div className="leo-hero-phone absolute inset-x-0 top-0 h-[441px] overflow-hidden md:hidden" aria-hidden="true">
    <svg viewBox="0 0 390 441" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
      <ellipse cx="350" cy="-14" rx="108" ry="94" fill="#fff" fillOpacity="0.28" />
      <path d="M0 203 C70 186 130 150 201 150 S310 196 390 191 V441 H0Z" fill="#fff" fillOpacity="0.07" />
    </svg>
    <svg viewBox="0 0 390 441" preserveAspectRatio="none" className="leo-waves absolute inset-y-0 left-0 h-full w-[104%]" fill="none" stroke="#fff">
      {[
        ['M0 75 C40 45 90 35 135 50 S185 72 215 69 S310 38 405 21', 0.28],
        ['M0 106 C50 76 90 68 130 88 S200 145 266 145 S350 126 405 96', 0.5],
        ['M0 156 C60 132 115 132 170 145 S260 176 306 176 S365 164 405 145', 0.4],
        ['M0 245 C80 224 180 224 236 212 S320 188 405 211', 0.2],
      ].map(([d, opacity]) => (
        <path key={d} d={d as string} strokeOpacity={opacity} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
    <div className="leo-hero-fade absolute inset-0" />
  </div>
);

const NewsCard: React.FC<{ title: string; text: React.ReactNode; action: string; image: string; onClick: () => void }> = ({ title, text, action, image, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`group flex min-h-[173px] items-center gap-6 rounded-[24px] border border-leo-line bg-leo-card p-[18px] text-left transition duration-200 hover:border-[#a35ce4]/60 hover:shadow-lg hover:shadow-black/20 max-md:min-h-0 max-md:gap-3.5 max-md:p-3 ${FOCUS}`}
  >
    <span className="min-w-0 flex-1">
      <span className="block text-[19px] font-semibold leading-6 text-leo-text max-md:text-base max-md:leading-5">{title}</span>
      <span className="mt-1.5 block text-sm leading-5 text-leo-dim max-md:mt-1 max-md:text-[13px] max-md:leading-[18px]">{text}</span>
      <span className="mt-2.5 block text-sm font-semibold text-leo-link max-md:mt-1.5 max-md:text-[13px] max-md:leading-[18px]">
        {action} <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
      </span>
    </span>
    <span className="h-[130px] w-[150px] shrink-0 overflow-hidden rounded-2xl max-md:-order-1 max-md:h-[84px] max-md:w-[84px]">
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

/** The full set keeps its designed layout (five columns, or two on a phone); otherwise each tile goes to the shortest column. */
function toColumns(items: TrendingItem[], count: number, designed: boolean): TrendingItem[][] {
  const columns: TrendingItem[][] = Array.from({ length: count }, () => []);
  if (designed) {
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
  const isMobile = useIsMobile();
  const [picked, setFilter] = useState<TrendingFilter>('All');
  const filters: readonly TrendingFilter[] = isMobile ? TRENDING_FILTERS_PHONE : TRENDING_FILTERS;
  // A filter picked on a wide window that phones don't have
  const filter = filters.includes(picked) ? picked : 'All';
  const count = useSyncExternalStore(subscribeWidth, columnCount, () => 5);
  const columns = toColumns((isMobile ? TRENDING_PHONE : TRENDING).filter((item) => matchesFilter(item, filter)), count, filter === 'All' && count === (isMobile ? 2 : 5));
  return (
    <section ref={sectionRef} className="scroll-mt-4 pt-[31px] md:pt-[52px] md:dark:pt-[55px]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2.5 md:gap-y-3">
        <SectionTitle title="Trending on Leo" hint="Picked by the Leogix team. Tap one to make your own." />
        <div className="leo-swipe flex max-w-full gap-1.5 overflow-x-auto max-md:-mx-4 max-md:max-w-none max-md:basis-[calc(100%+2rem)] max-md:px-5" role="group" aria-label="Filter trending">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors max-md:h-10 ${
                filter === f
                  ? 'leo-gradient-warm border-transparent text-white dark:bg-white dark:bg-none! dark:text-[#17141f] max-md:bg-[#17141f] max-md:bg-none! max-md:dark:bg-white max-md:dark:text-[#17141f]'
                  : 'border-leo-line text-leo-text hover:border-leo-dim hover:bg-leo-text/5 max-md:text-leo-text/80'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div key={filter} className="leo-rise mt-4 flex gap-2.5 md:mt-2.5 md:gap-3.5">
        {columns.map((column, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-2.5 md:gap-3.5">
            {column.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPreset(item.preset)}
                aria-label={`${item.title}: use this ${item.duration ? 'video' : 'image'} idea`}
                style={{ aspectRatio: item.ratio }}
                className={`group relative w-full overflow-hidden rounded-[20px] bg-leo-card max-md:rounded-[22px] ${FOCUS}`}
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
                  <span className="absolute left-3 top-3 flex h-[26px] items-center gap-2 rounded-full bg-black/55 px-3 text-xs font-semibold text-white max-md:left-2.5 max-md:top-2.5 max-md:h-6 max-md:gap-1.5 max-md:px-2.5 max-md:text-[11px]">
                    <Play className="h-2 w-2 fill-current" />
                    {item.duration}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3.5 pb-3 pt-10 text-left text-sm font-semibold text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:truncate max-md:pb-3.5 max-md:pl-2.5 max-md:pr-11 max-md:text-[13px] max-md:opacity-100">
                  {item.title}
                </span>
                <span className="absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#2a1746] md:hidden" aria-hidden="true">
                  <Sparkle className="h-[11px] w-[11px]" strokeWidth={3} />
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
};
