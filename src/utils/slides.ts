/**
 * The slides inside a ```pptx block: what Leo writes (the rules are in the backend's SLIDES_PROMPT)
 * and the five looks a deck can have. Drawing them as a PowerPoint file is in slides-pptx.ts.
 *
 *   theme: dark
 *   # Deck title
 *   layout: cover
 *   subtitle: One line
 *   photo: What the photo shows [ready:<id of the photo Leo made>]
 *   # Slide title
 *   layout: points | two-column | chart | table | timeline | big-number | photo
 *   - Lead words: a short sentence
 *
 * Decks from before Dec 2026 have only "# Title" and "- " lines; they still open, in the first theme.
 */

// ---------- Themes ----------

export interface DeckTheme {
  id: string;
  label: string;
  headFont: string;
  bodyFont: string;
  // Content slides
  background: string;
  card: string;
  ink: string;
  muted: string;
  grid: string;
  accent: string;
  // Text on the accent colour
  onAccent: string;
  // First and last slide
  coverBackground: string;
  coverInk: string;
  coverMuted: string;
  coverShapes: [string, string];
  // Chart series, in this order: checked for contrast on the theme's background and for colour blindness
  chart: string[];
}

/** Hex without "#" (PowerPoint files take it that way). The first one is the default. */
export const DECK_THEMES: DeckTheme[] = [
  {
    id: 'corporate',
    label: 'Corporate',
    headFont: 'Calibri',
    bodyFont: 'Calibri',
    background: 'FFFFFF',
    card: 'F1F5FB',
    ink: '14213D',
    muted: '4F5E78',
    grid: 'D9E0EC',
    accent: '1F5FBF',
    onAccent: 'FFFFFF',
    coverBackground: '12254A',
    coverInk: 'FFFFFF',
    coverMuted: 'C5D3EC',
    coverShapes: ['1F5FBF', '2F7DE1'],
    chart: ['1F5FBF', 'D2691E', '0E9A78', '8A4FC7'],
  },
  {
    id: 'dark',
    label: 'Dark',
    headFont: 'Calibri',
    bodyFont: 'Calibri',
    background: '0F1420',
    card: '1B2333',
    ink: 'F4F6FB',
    muted: 'B3BDD0',
    grid: '2E394E',
    accent: '2FA8A0',
    onAccent: '08110F',
    coverBackground: '090D16',
    coverInk: 'FFFFFF',
    coverMuted: 'A9B6CC',
    coverShapes: ['17505A', '2FA8A0'],
    chart: ['2FA8A0', 'D98324', '7C8CF0', 'D65C8A'],
  },
  {
    id: 'colourful',
    label: 'Colourful',
    headFont: 'Arial',
    bodyFont: 'Calibri',
    background: 'FFFFFF',
    card: 'F6F1FE',
    ink: '26174D',
    muted: '5F5380',
    grid: 'E3DAF5',
    accent: 'D6336C',
    onAccent: 'FFFFFF',
    coverBackground: '4B22B8',
    coverInk: 'FFFFFF',
    coverMuted: 'E2D8FF',
    coverShapes: ['D6336C', 'F5A524'],
    chart: ['D6336C', '3B6FE0', 'C77700', '7A3FD1'],
  },
  {
    id: 'nature',
    label: 'Nature',
    headFont: 'Calibri',
    bodyFont: 'Calibri',
    background: 'FFFFFF',
    card: 'EDF5EE',
    ink: '1B3326',
    muted: '4C6355',
    grid: 'D5E4D8',
    accent: '2F7D4F',
    onAccent: 'FFFFFF',
    coverBackground: '1B4332',
    coverInk: 'FFFFFF',
    coverMuted: 'CDE5D4',
    coverShapes: ['2F7D4F', '95C7A0'],
    chart: ['2F7D4F', 'D07A1E', '2C7FB0', 'B8405E'],
  },
  {
    id: 'elegant',
    label: 'Elegant',
    headFont: 'Cambria',
    bodyFont: 'Calibri',
    background: 'FFFFFF',
    card: 'F8F1F4',
    ink: '33151F',
    muted: '6B4F58',
    grid: 'E8DAE0',
    accent: '8C3357',
    onAccent: 'FFFFFF',
    coverBackground: '3E1626',
    coverInk: 'FFFFFF',
    coverMuted: 'E9CFD9',
    coverShapes: ['8C3357', 'C58A1C'],
    chart: ['8C3357', 'B87A14', '2A7FA8', '5F8A3A'],
  },
];

/** "Dark", "colorful", "dark theme": the closest theme; the first one when nothing fits. */
export function findTheme(name = ''): DeckTheme {
  const wanted = name.toLowerCase().replace('colorful', 'colourful');
  return DECK_THEMES.find((t) => wanted.includes(t.id)) ?? DECK_THEMES[0];
}

// ---------- Reading the block ----------

export const SLIDE_LAYOUTS = ['cover', 'points', 'two-column', 'chart', 'table', 'timeline', 'big-number', 'photo'] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];
export type ChartKind = 'bar' | 'line' | 'pie';

export interface DeckSlide {
  title: string;
  layout: SlideLayout;
  points: string[];
  subtitle?: string;
  // two-column: "## Heading" and the points under it
  columns: { heading: string; points: string[] }[];
  // chart and table: rows of cells, the first one the headers
  table: string[][];
  chart?: ChartKind;
  unit?: string;
  number?: string;
  label?: string;
  source?: string;
  // Id of the photo Leo made for this slide (absent while it is being made, or when it couldn't be)
  photoId?: string;
}

export interface Deck {
  theme: DeckTheme;
  slides: DeckSlide[];
}

const stripInline = (s: string) =>
  s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\s)\*(\S.*?)\*/g, '$1$2')
    .trim();

const FIELD = /^(theme|layout|subtitle|photo|chart|unit|number|label|source)\s*:\s*(.*)$/i;
// The mark the backend adds once it makes the photo (an attachment id, only readable by its owner)
const READY = /\[ready:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]/i;

/** The block as slides. Safe on a block that is still being written. */
export function parseDeck(body: string): Deck {
  const lines = body.split('\n').map((l) => l.trim());
  // In the old format every heading, also "## ", is a slide, and "Theme: ..." is just a line of text
  const designed = lines.some((l) => /^(theme|layout)\s*:/i.test(l));
  const slides: DeckSlide[] = [];
  let theme = DECK_THEMES[0];
  let layout: SlideLayout | undefined;

  const start = (title: string) => {
    finish();
    layout = undefined;
    slides.push({ title, layout: 'points', points: [], columns: [], table: [] });
  };
  const finish = () => {
    const slide = slides.at(-1);
    if (slide) slide.layout = fittingLayout(slide, slides.length - 1, layout);
  };

  for (const line of lines) {
    if (!line) continue;
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading && (heading[1] === '#' || !designed)) {
      start(stripInline(heading[2]));
      continue;
    }
    const field = designed ? line.match(FIELD) : null;
    if (field?.[1].toLowerCase() === 'theme') {
      theme = findTheme(field[2]);
      continue;
    }
    if (!slides.length) start('');
    const slide = slides[slides.length - 1];
    if (heading) {
      slide.columns.push({ heading: stripInline(heading[2]), points: [] });
    } else if (field) {
      const value = stripInline(field[2]);
      switch (field[1].toLowerCase()) {
        case 'layout':
          layout = SLIDE_LAYOUTS.find((l) => l === value.toLowerCase().replace(/[\s_]+/g, '-'));
          break;
        case 'photo':
          slide.photoId = value.match(READY)?.[1].toLowerCase();
          break;
        case 'chart':
          slide.chart = /line|area/i.test(value) ? 'line' : /pie|dough?nut/i.test(value) ? 'pie' : 'bar';
          break;
        default:
          slide[field[1].toLowerCase() as 'subtitle' | 'unit' | 'number' | 'label' | 'source'] = value || undefined;
      }
    } else if (designed && line.startsWith('|')) {
      if (!/^\|[\s:|-]+\|?$/.test(line)) slide.table.push(line.replace(/^\||\|$/g, '').split('|').map((c) => stripInline(c)));
    } else {
      const point = stripInline(line.replace(/^([-*+•]|\d+[.)])\s+/, ''));
      if (point) (slide.columns.at(-1) ?? slide).points.push(point);
    }
  }
  finish();
  return { theme, slides };
}

/** The layout asked for, or the closest one the slide has content for (never an empty chart or half a comparison). */
function fittingLayout(slide: DeckSlide, index: number, asked?: SlideLayout): SlideLayout {
  const usable: Partial<Record<SlideLayout, boolean>> = {
    'two-column': slide.columns.length >= 2,
    chart: !!chartData(slide),
    table: slide.table.length >= 2,
    timeline: slide.points.length >= 2 && slide.points.length <= 6,
    'big-number': !!slide.number,
  };
  if (asked && usable[asked] !== false) return asked;
  if (!asked && index === 0 && !slide.points.length && !slide.table.length && !slide.columns.length) return 'cover';
  return (['two-column', 'table', 'big-number'] as const).find((l) => usable[l]) ?? 'points';
}

/** "Lead words: the rest" → both parts; a point without a short lead is all text. */
export function splitLead(point: string): { lead?: string; text: string } {
  const m = point.match(/^(.{1,48}?)\s*(?::|\s[–—-])\s+(\S.*)$/);
  return m ? { lead: m[1], text: m[2] } : { text: point };
}

/** "₹1,250.50", "45%", "-3.2" → the number; anything else → undefined. */
function cellNumber(cell: string): number | undefined {
  const t = cell.replace(/[−–‑]/g, '-').replace(/[₹$€£,\s%+~]/g, '');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : undefined;
}

/** The slide's table as chart series, or undefined when it can't be drawn (words instead of numbers, one bar). */
export function chartData(slide: DeckSlide): { labels: string[]; series: { name: string; values: number[] }[] } | undefined {
  const [head, ...rows] = slide.table;
  if (!head || rows.length < 2 || head.length < 2) return undefined;
  const series = head.slice(1, 5).map((name, c) => ({ name, values: rows.map((r) => cellNumber(r[c + 1] ?? '')) }));
  if (series.some((s) => s.values.some((v) => v === undefined))) return undefined;
  return { labels: rows.map((r) => r[0]), series: series as { name: string; values: number[] }[] };
}
