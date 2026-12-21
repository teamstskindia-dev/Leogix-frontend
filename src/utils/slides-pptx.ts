/**
 * Draws a deck (slides.ts) as a PowerPoint file. Everything on a slide is a real PowerPoint object
 * (text boxes, shapes, tables, charts), so the user can edit all of it; only photos are pictures.
 * All positions are in inches on a 13.33 x 7.5 slide.
 */
import type PptxGenJS from 'pptxgenjs';
import { chartData, splitLead, type Deck, type DeckSlide, type DeckTheme } from './slides';

type Slide = PptxGenJS.Slide;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LEFT = 0.6;
const WIDTH = 12.13;
const TOP = 1.65;
const BOTTOM = 6.65;
const GAP = 0.3;
// Photos fill one side of the slide from top to bottom
export const COVER_PHOTO: Box = { x: 7.7, y: 0, w: 5.633, h: 7.5 };
export const SIDE_PHOTO: Box = { x: 8.0, y: 0, w: 5.333, h: 7.5 };

/** `photos`: data URLs by photo id, already cropped to their box. A missing one leaves a slide that works without it. */
export function drawDeck(pptx: PptxGenJS, deck: Deck, title: string, photos: Map<string, string>) {
  const t = deck.theme;
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title;
  pptx.author = 'Ask Leo';
  pptx.theme = { headFontFace: t.headFont, bodyFontFace: t.bodyFont };
  defineLayouts(pptx, t);

  for (const s of deck.slides) {
    const photo = s.photoId ? photos.get(s.photoId) : undefined;
    if (s.layout === 'cover') drawCover(pptx, s, t, title, photo);
    else if (s.layout === 'photo' && photo) drawPhotoSlide(pptx, s, t, photo);
    else {
      const slide = pptx.addSlide({ masterName: 'Content' });
      drawTitle(slide, s.title, 12.13);
      const area: Box = { x: LEFT, y: TOP, w: WIDTH, h: BOTTOM - TOP };
      if (s.layout === 'two-column') drawColumns(slide, s, t, area);
      else if (s.layout === 'chart') drawChart(pptx, slide, s, t, area);
      else if (s.layout === 'table') drawTable(slide, s, t, area);
      else if (s.layout === 'timeline') drawTimeline(slide, s, t, area);
      else if (s.layout === 'big-number') drawBigNumber(slide, s, t, area);
      else drawPoints(slide, s.points, t, area);
      if (s.source) slide.addText(`Source: ${s.source}`, { x: LEFT, y: 6.85, w: 10.5, h: 0.3, fontSize: 11, color: t.muted, margin: 0, isTextBox: true });
    }
  }
}

function defineLayouts(pptx: PptxGenJS, t: DeckTheme) {
  const heading = (name: string, box: Box, options: Partial<PptxGenJS.PlaceholderProps>) => ({
    placeholder: { options: { name, type: 'title' as const, ...box, fontFace: t.headFont, bold: true, margin: 0, align: 'left' as const, ...options }, text: '' },
  });
  const slideNumber = { x: 12.23, y: 6.85, w: 0.5, h: 0.3, fontSize: 11, color: t.muted, align: 'right' as const, margin: 0 };
  pptx.defineSlideMaster({
    title: 'Cover',
    background: { color: t.coverBackground },
    objects: [heading('title', { x: 0.8, y: 1.5, w: 6.3, h: 2.9 }, { color: t.coverInk, fontSize: 44, valign: 'bottom' })],
  });
  pptx.defineSlideMaster({
    title: 'Content',
    background: { color: t.background },
    objects: [heading('title', { x: LEFT, y: 0.5, w: WIDTH, h: 1 }, { color: t.ink, fontSize: 32, valign: 'top' })],
    slideNumber,
  });
  pptx.defineSlideMaster({
    title: 'Photo',
    background: { color: t.background },
    objects: [heading('title', { x: LEFT, y: 0.5, w: 6.9, h: 1 }, { color: t.ink, fontSize: 32, valign: 'top' })],
  });
}

// ---------- Text that fits its box ----------

/** Lines this text takes at this size: letters are about half as wide as they are high (Hindi a little wider). */
function linesOf(text: string, size: number, width: number): number {
  const perLetter = /[ऀ-ॿ]/.test(text) ? 0.56 : 0.51;
  const perLine = Math.max(1, Math.floor((width * 72) / (size * perLetter)));
  return text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
}

/** Height of these paragraphs at this size, with `space` points after each. */
function heightOf(paragraphs: string[], size: number, w: number, space = 0): number {
  const lines = paragraphs.reduce((n, p) => n + linesOf(p, size, w) * (/[ऀ-ॿ]/.test(p) ? 1.45 : 1.22), 0);
  return (lines * size + Math.max(0, paragraphs.length - 1) * space) / 72;
}

/** The longest word fits on one line (PowerPoint breaks a longer one in the middle: "decomposit-ion"). */
function wordsFit(paragraphs: string[], size: number, w: number): boolean {
  const longest = Math.max(0, ...paragraphs.flatMap((p) => p.split(/\s+/)).map((word) => word.length));
  return longest * size * 0.53 <= w * 72;
}

/** The largest size between `max` and `min` at which these paragraphs fit the box. */
function fitSize(paragraphs: string[], w: number, h: number, max: number, min: number, space = 0): number {
  let size = max;
  while (size > min && (heightOf(paragraphs, size, w, space) > h || !wordsFit(paragraphs, size, w))) size--;
  return size;
}

// Bold headings, and Arial, run a little wider than body text
const HEAD_WIDTH = 0.88;

function drawTitle(slide: Slide, title: string, w: number) {
  slide.addText(title, { placeholder: 'title', fontSize: fitSize([title], w * HEAD_WIDTH, 1, 32, 22) });
}

/** A rounded card behind a block of text. */
function drawCard(slide: Slide, box: Box, color: string) {
  slide.addShape('roundRect', { ...box, fill: { color }, line: { color, width: 0 }, rectRadius: 0.1 });
}

/** A number in a coloured circle. */
function drawChip(slide: Slide, n: number, x: number, y: number, t: DeckTheme, size = 0.46) {
  slide.addText(String(n), {
    shape: 'ellipse',
    x,
    y,
    w: size,
    h: size,
    fill: { color: t.accent },
    color: t.onAccent,
    fontSize: 15,
    bold: true,
    align: 'center',
    valign: 'middle',
    margin: 0,
  });
}

/** A bold lead with its sentence under it, or only the text; `size` is the sentence's. */
function pointRuns(point: string, t: DeckTheme, size: number): PptxGenJS.TextProps[] {
  const { lead, text } = splitLead(point);
  if (!lead) return [{ text, options: { color: t.ink, fontSize: size } }];
  return [
    { text: lead, options: { bold: true, color: t.ink, fontSize: size + 3, breakLine: true } },
    // On its own line under the lead, it reads as a sentence
    { text: text[0].toUpperCase() + text.slice(1), options: { color: t.muted, fontSize: size } },
  ];
}

/** Lead and text as the paragraphs `fitSize` measures (the lead is a little larger than the text). */
const measured = (point: string) => {
  const { lead, text } = splitLead(point);
  return lead ? [`${lead}   `, text] : [text];
};

const LIST_SPACE = 10;
const listSize = (points: string[], w: number, h: number) => fitSize(points, w - 0.3, h, 20, 12, LIST_SPACE);

function bulletList(slide: Slide, points: string[], t: DeckTheme, box: Box, size = listSize(points, box.w, box.h)) {
  if (!points.length) return;
  slide.addText(
    points.flatMap((p, i) => {
      const { lead, text } = splitLead(p);
      const last = i === points.length - 1;
      return [
        ...(lead ? [{ text: `${lead}: `, options: { bold: true, bullet: { indent: 16 }, color: t.ink } }] : []),
        { text, options: { ...(lead ? {} : { bullet: { indent: 16 } }), color: lead ? t.muted : t.ink, breakLine: !last } },
      ];
    }),
    { ...box, fontSize: size, valign: 'top', margin: 0, paraSpaceAfter: LIST_SPACE, isTextBox: true },
  );
}

// ---------- Layouts ----------

function drawCover(pptx: PptxGenJS, s: DeckSlide, t: DeckTheme, title: string, photo?: string) {
  const slide = pptx.addSlide({ masterName: 'Cover' });
  if (photo) slide.addImage({ data: photo, ...COVER_PHOTO, altText: `Photo for ${s.title || title}` });
  else {
    // Without a photo: large circles in the theme's colours
    slide.addShape('ellipse', { x: 8.3, y: 0.7, w: 6.1, h: 6.1, fill: { color: t.coverShapes[0] }, line: { color: t.coverShapes[0], width: 0 } });
    slide.addShape('ellipse', { x: 7.5, y: 4.3, w: 2.5, h: 2.5, fill: { color: t.coverShapes[1] }, line: { color: t.coverShapes[1], width: 0 } });
  }
  const text = s.title || title;
  slide.addText(text, { placeholder: 'title', fontSize: fitSize([text], 6.3 * HEAD_WIDTH, 2.9, 46, 28) });
  const under = [s.subtitle, ...s.points].filter((x): x is string => !!x);
  if (under.length) {
    slide.addText(under.join('\n'), { x: 0.8, y: 4.65, w: 6.3, h: 1.7, fontSize: fitSize(under, 6.3, 1.7, 20, 14), color: t.coverMuted, valign: 'top', margin: 0, isTextBox: true });
  }
}

function drawPhotoSlide(pptx: PptxGenJS, s: DeckSlide, t: DeckTheme, photo: string) {
  const slide = pptx.addSlide({ masterName: 'Photo' });
  slide.addImage({ data: photo, ...SIDE_PHOTO, altText: `Photo for ${s.title}` });
  drawTitle(slide, s.title, 6.9);
  const area = { x: LEFT, y: TOP, w: 6.9, h: BOTTOM - TOP };
  if (s.points.length <= 5) drawRows(slide, s.points, t, area);
  else bulletList(slide, s.points, t, area);
}

/** Up to six points as numbered cards; longer ones as numbered rows; more than six as two lists. */
function drawPoints(slide: Slide, points: string[], t: DeckTheme, area: Box) {
  const n = points.length;
  if (!n) return;
  if (n > 6) {
    const half = Math.ceil(n / 2);
    const w = (area.w - GAP) / 2;
    const lists = [points.slice(0, half), points.slice(half)];
    const size = Math.min(...lists.map((list) => listSize(list, w - 0.7, area.h - 0.7)));
    const h = Math.min(area.h, Math.max(...lists.map((list) => heightOf(list, size, w - 1, LIST_SPACE))) + 1);
    lists.forEach((list, i) => {
      const box = { x: area.x + i * (w + GAP), y: area.y, w, h };
      drawCard(slide, box, t.card);
      bulletList(slide, list, t, { x: box.x + 0.35, y: box.y + 0.35, w: w - 0.7, h: h - 0.7 }, size);
    });
    return;
  }
  const longest = Math.max(...points.map((p) => p.length));
  if (n <= 2 || (longest > 130 && n <= 4)) {
    drawRows(slide, points, t, area, true);
    return;
  }
  const perRow = n === 4 ? 2 : 3;
  const rows = Math.ceil(n / perRow);
  const tallest = (area.h - GAP * (rows - 1)) / rows;
  // Five cards: three, then two wider ones, so the row is always full
  const width = (i: number) => {
    const inRow = Math.min(perRow, n - Math.floor(i / perRow) * perRow);
    return (area.w - GAP * (inRow - 1)) / inRow;
  };
  // Above the text: the number; the same size and height for all cards, so they look like one set
  const [head, foot] = [1.0, 0.35];
  const size = Math.min(...points.map((p, i) => fitSize(measured(p), width(i) - 0.7, tallest - head - foot, 20, 12)));
  const text = Math.max(...points.map((p, i) => heightOf(measured(p), size, width(i) - 0.7)));
  const h = Math.min(tallest, Math.max(rows > 1 ? tallest : 2.8, head + text + foot + 0.2));
  points.forEach((p, i) => {
    const box = { x: area.x + (i % perRow) * (width(i) + GAP), y: area.y + Math.floor(i / perRow) * (h + GAP), w: width(i), h };
    drawCard(slide, box, t.card);
    drawChip(slide, i + 1, box.x + 0.35, box.y + 0.32, t);
    slide.addText(pointRuns(p, t, size), { x: box.x + 0.35, y: box.y + head, w: box.w - 0.7, h: h - head - foot + 0.1, valign: 'top', margin: 0, isTextBox: true });
  });
}

/** Points one under another, each with its number. */
function drawRows(slide: Slide, points: string[], t: DeckTheme, area: Box, cards = false) {
  if (!points.length) return;
  const gap = cards ? GAP : 0.15;
  // Two short points don't need cards half a slide high
  const h = Math.min(cards ? 2.1 : 1.6, (area.h - gap * (points.length - 1)) / points.length);
  const pad = cards ? 0.35 : 0;
  // A single point needs no number
  const chip = points.length > 1 ? 0.75 : 0;
  const w = area.w - pad * 2 - chip;
  const size = Math.min(...points.map((p) => fitSize(measured(p), w, h - (cards ? 0.35 : 0.1), 20, 12)));
  points.forEach((p, i) => {
    const y = area.y + i * (h + gap);
    if (cards) drawCard(slide, { x: area.x, y, w: area.w, h }, t.card);
    if (chip) drawChip(slide, i + 1, area.x + pad, cards ? y + h / 2 - 0.23 : y + 0.04, t);
    slide.addText(pointRuns(p, t, size), { x: area.x + pad + chip, y, w, h, valign: cards ? 'middle' : 'top', margin: 0, isTextBox: true });
  });
}

function drawColumns(slide: Slide, s: DeckSlide, t: DeckTheme, area: Box) {
  const columns = s.columns.slice(0, 3);
  const w = (area.w - GAP * (columns.length - 1)) / columns.length;
  // Lines before the first column stand above both
  const intro = s.points.join(' ');
  const introH = intro ? 0.7 : 0;
  if (intro) slide.addText(intro, { x: area.x, y: area.y - 0.1, w: area.w, h: 0.6, fontSize: fitSize([intro], area.w, 0.6, 18, 13), color: t.muted, valign: 'top', margin: 0, isTextBox: true });
  const tallest = area.h - introH;
  const size = Math.min(...columns.map((c) => listSize(c.points, w - 0.8, tallest - 1.4)));
  const h = Math.min(tallest, Math.max(3.2, Math.max(...columns.map((c) => heightOf(c.points, size, w - 1.1, LIST_SPACE))) + 1.7));
  columns.forEach((c, i) => {
    const box = { x: area.x + i * (w + GAP), y: area.y + introH, w, h };
    drawCard(slide, box, t.card);
    slide.addText(c.heading, {
      x: box.x + 0.4,
      y: box.y + 0.3,
      w: w - 0.8,
      h: 0.6,
      fontFace: t.headFont,
      fontSize: fitSize([c.heading], w - 0.8, 0.6, 24, 15),
      bold: true,
      color: t.accent,
      valign: 'middle',
      margin: 0,
      isTextBox: true,
    });
    bulletList(slide, c.points, t, { x: box.x + 0.4, y: box.y + 1.1, w: w - 0.8, h: box.h - 1.4 }, size);
  });
}

function drawChart(pptx: PptxGenJS, slide: Slide, s: DeckSlide, t: DeckTheme, area: Box) {
  const data = chartData(s)!;
  const side = s.points.length > 0;
  const box = { x: area.x, y: area.y, w: side ? 7.9 : area.w, h: area.h };
  const values = data.series.flatMap((x) => x.values);
  const percent = /%|percent/i.test(s.unit ?? '');
  const format = `${values.every(Number.isInteger) ? '#,##0' : '#,##0.0'}${percent ? '\\%' : ''}`;
  // What the numbers are; a bare "%" is already on every label
  const caption = s.unit && s.unit.trim() !== '%' ? s.unit : data.series.length === 1 ? data.series[0].name : '';
  if (caption) slide.addText(caption, { x: box.x, y: box.y - 0.12, w: box.w, h: 0.35, fontSize: 14, color: t.muted, margin: 0, isTextBox: true });

  const kind = s.chart ?? 'bar';
  const many = data.labels.length * data.series.length > 12;
  const labels = kind === 'line' ? data.series.length === 1 && data.labels.length <= 8 : !many;
  // Long names read better beside horizontal bars
  const horizontal = kind === 'bar' && data.series.length === 1 && Math.max(...data.labels.map((l) => l.length)) > 14;
  const text = { color: t.muted, face: t.bodyFont, size: 13 };
  const common: PptxGenJS.IChartOpts = {
    ...box,
    y: box.y + (caption ? 0.3 : 0),
    h: box.h - (caption ? 0.3 : 0),
    // One series is one colour: a colour per bar would look as if it meant something
    chartColors: data.series.length === 1 ? t.chart.slice(0, 1) : t.chart,
    showLegend: data.series.length > 1 || kind === 'pie',
    legendPos: 'b',
    legendColor: text.color,
    legendFontFace: text.face,
    legendFontSize: text.size,
    showValue: labels,
    dataLabelColor: t.ink,
    dataLabelFontFace: text.face,
    dataLabelFontSize: text.size,
    dataLabelFormatCode: format,
    altText: `${kind} chart: ${s.title}`,
  };
  // PowerPoint draws horizontal bars from the bottom up: turned round, so the first row is on top
  const inOrder = <T,>(list: T[]) => (horizontal ? [...list].reverse() : list);
  const series = data.series.map((x) => ({ name: x.name, labels: inOrder(data.labels), values: inOrder(x.values) }));
  if (kind === 'pie') {
    slide.addChart(pptx.ChartType.doughnut, series.slice(0, 1), {
      ...common,
      chartColors: pieColors(t, data.labels.length),
      holeSize: 58,
      showValue: false,
      showPercent: true,
      dataLabelColor: 'FFFFFF',
      dataLabelFontBold: true,
      dataLabelFormatCode: '0%',
      dataBorder: { pt: 1.5, color: t.background },
    });
  } else {
    slide.addChart(kind === 'line' ? pptx.ChartType.line : pptx.ChartType.bar, series, {
      ...common,
      ...(kind === 'line' ? { lineSize: 2.5, lineDataSymbolSize: 8, dataLabelPosition: 't' } : { barDir: horizontal ? 'bar' : 'col', barGapWidthPct: 55, dataLabelPosition: 'outEnd' }),
      // Direct labels replace the value axis
      valAxisHidden: labels,
      valAxisLabelColor: text.color,
      valAxisLabelFontFace: text.face,
      valAxisLabelFontSize: text.size,
      valAxisLabelFormatCode: format,
      valAxisLineShow: false,
      valGridLine: labels ? { style: 'none' } : { color: t.grid, size: 0.75 },
      catAxisLabelColor: text.color,
      catAxisLabelFontFace: text.face,
      catAxisLabelFontSize: text.size,
      catGridLine: { style: 'none' },
    });
  }
  if (!side) return;
  const card = { x: 8.8, y: area.y, w: area.x + area.w - 8.8, h: area.h };
  drawCard(slide, card, t.card);
  bulletList(slide, s.points, t, { x: card.x + 0.35, y: card.y + 0.35, w: card.w - 0.7, h: card.h - 0.7 });
}

/** A pie has one colour per slice: the theme's chart colours, then greys for the small rest. */
const pieColors = (t: DeckTheme, slices: number) => [...t.chart, t.muted, t.grid].slice(0, Math.max(2, slices));

function drawTable(slide: Slide, s: DeckSlide, t: DeckTheme, area: Box) {
  const columns = Math.min(6, s.table[0].length);
  const rows = s.table.slice(0, 11).map((r) => Array.from({ length: columns }, (_, c) => r[c] ?? ''));
  // Wide columns for long text, at least a readable width for short ones
  const weight = Array.from({ length: columns }, (_, c) => Math.min(42, Math.max(9, ...rows.map((r) => r[c].length))));
  const total = weight.reduce((a, b) => a + b, 0);
  const colW = weight.map((x) => (x / total) * area.w);
  const note = s.points.join('  ·  ');
  const available = area.h - (note ? 0.95 : 0);
  const rowsHeight = (size: number) => rows.reduce((sum, r) => sum + Math.max(...r.map((c, i) => linesOf(c, size, colW[i] - 0.25))) * ((size * 1.22) / 72) + 0.2, 0);
  let size = 18;
  while (size > 11 && rowsHeight(size) > available) size--;
  // "4.5%", "₹1,200", "3 to 4%": a column of figures is lined up on the right
  const number = (c: number) => rows.slice(1).every((r) => !r[c] || (/^[₹$€£~+\-−–<>]*\s?\d/.test(r[c]) && r[c].length <= 16));
  const height = Math.min(available, Math.max(rowsHeight(size), rows.length * 0.62));
  const border = { type: 'solid' as const, pt: 0.75, color: t.grid };
  const none = { type: 'none' as const };
  slide.addTable(
    rows.map((r, i) =>
      r.map((cell, c) => ({
        text: cell,
        options: {
          bold: i === 0 || c === 0,
          color: i === 0 ? t.onAccent : c === 0 ? t.ink : t.muted,
          fill: { color: i === 0 ? t.accent : i % 2 ? t.background : t.card },
          align: number(c) && c > 0 ? ('right' as const) : ('left' as const),
          border: [none, none, border, none] as [PptxGenJS.BorderProps, PptxGenJS.BorderProps, PptxGenJS.BorderProps, PptxGenJS.BorderProps],
        },
      })),
    ),
    { x: area.x, y: area.y, w: area.w, colW, rowH: height / rows.length, fontSize: size, valign: 'middle', margin: [0.05, 0.12, 0.05, 0.12] },
  );
  if (note) {
    const y = Math.min(area.y + height + 0.3, area.y + area.h - 0.65);
    slide.addText(note, { x: area.x, y, w: area.w, h: 0.65, fontSize: fitSize([note], area.w, 0.65, 16, 12), color: t.ink, valign: 'top', margin: 0, isTextBox: true });
  }
}

function drawTimeline(slide: Slide, s: DeckSlide, t: DeckTheme, area: Box) {
  const n = s.points.length;
  const w = (area.w - GAP * (n - 1)) / n;
  const lineY = area.y + 1.0;
  const x = (i: number) => area.x + i * (w + GAP);
  slide.addShape('line', { x: x(0) + 0.15, y: lineY, w: x(n - 1) - x(0), h: 0, line: { color: t.grid, width: 3 } });
  const steps = s.points.map((p) => splitLead(p));
  const tallest = area.y + area.h - lineY - 0.45;
  const dateSize = Math.min(...steps.map((p, i) => fitSize([p.lead ?? String(i + 1)], w, 0.62, 22, 14)));
  // Six steps make narrow cards: less inside space, so the text can stay large
  const pad = w < 2 ? 0.15 : 0.25;
  const size = Math.min(...steps.map((p) => fitSize([p.text], w - 2 * pad, tallest - 0.55, 20, 12)));
  const card = { y: lineY + 0.45, h: Math.min(tallest, Math.max(2, Math.max(...steps.map((p) => heightOf([p.text], size, w - 2 * pad))) + 0.75)) };
  steps.forEach((p, i) => {
    slide.addText(p.lead ?? String(i + 1), { x: x(i), y: area.y, w, h: 0.68, fontFace: t.headFont, fontSize: dateSize, bold: true, color: t.accent, valign: 'bottom', margin: 0, isTextBox: true });
    slide.addShape('ellipse', { x: x(i), y: lineY - 0.15, w: 0.3, h: 0.3, fill: { color: t.accent }, line: { color: t.background, width: 2 } });
    drawCard(slide, { x: x(i), y: card.y, w, h: card.h }, t.card);
    slide.addText(p.text, { x: x(i) + pad, y: card.y + 0.25, w: w - 2 * pad, h: card.h - 0.5, fontSize: size, color: t.ink, valign: 'top', margin: 0, isTextBox: true });
  });
}

function drawBigNumber(slide: Slide, s: DeckSlide, t: DeckTheme, area: Box) {
  const side = s.points.length > 0;
  const card = { x: area.x, y: area.y, w: side ? 5.3 : area.w, h: area.h };
  const number = s.number ?? '';
  const w = card.w - 0.9;
  // One line, whatever its length: "22.8%" large, "₹1,25,000 crore" smaller
  const size = Math.max(36, Math.min(96, Math.floor((w * 72) / (Math.max(3, number.length) * 0.6))));
  drawCard(slide, card, t.accent);
  slide.addText(number, { x: card.x + 0.45, y: card.y + 0.7, w, h: 1.9, fontFace: t.headFont, fontSize: size, bold: true, color: t.onAccent, valign: 'bottom', margin: 0, isTextBox: true });
  if (s.label) slide.addText(s.label, { x: card.x + 0.45, y: card.y + 2.75, w, h: 1.8, fontSize: fitSize([s.label], w, 1.8, 20, 14), color: t.onAccent, valign: 'top', margin: 0, isTextBox: true });
  if (!side) return;
  const right = { x: card.x + card.w + 0.5, y: area.y, w: area.w - card.w - 0.5, h: area.h };
  if (s.points.length <= 4) drawRows(slide, s.points, t, right);
  else bulletList(slide, s.points, t, right);
}
