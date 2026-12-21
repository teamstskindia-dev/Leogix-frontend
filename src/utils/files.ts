/**
 * Downloadable files from Leo's replies, built in the browser (nothing is uploaded or stored):
 * the reply carries the content in a fenced block tagged with the file type, and the user gets
 * a real file when they click Download. Formats (what the system prompt asks the model for):
 *   ```xlsx  CSV rows (first row = headers); "## Sheet: Name" lines start extra sheets
 *   ```csv   CSV rows
 *   ```pdf   Markdown document (first line "# Title")
 *   ```docx  Markdown document (first line "# Title")
 *   ```pptx  Slides: a theme, then "# Title", a layout and its content per slide (see slides.ts)
 * The heavy libraries are loaded only when a download is clicked.
 */
import type { Token, Tokens } from 'marked';
import { attachmentUrl } from './attachments';
import { parseDeck, type Deck } from './slides';

export const FILE_TYPES = {
  xlsx: { label: 'Excel', ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  csv: { label: 'CSV', ext: 'csv', mime: 'text/csv;charset=utf-8' },
  pdf: { label: 'PDF', ext: 'pdf', mime: 'application/pdf' },
  docx: { label: 'Word', ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  pptx: { label: 'PowerPoint', ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
} as const;
export type FileType = keyof typeof FILE_TYPES;

export const isFileType = (lang: string): lang is FileType => lang in FILE_TYPES;

// ---------- Reading the block ----------

/** "# Sales Report\n..." → title + the rest (a block without a title gets a generic one). */
export function splitTitle(text: string, type: FileType): { title: string; body: string } {
  // A slide deck's first "# " is its first slide, not a file title (its theme may stand above it)
  const m = text.match(type === 'pptx' ? /^\s*#\s+(.+)\n?/m : /^\s*#\s+(.+)\n?/);
  if (m && type !== 'pptx') return { title: m[1].trim(), body: text.slice(m[0].length).trim() };
  const fallback = { xlsx: 'Spreadsheet', csv: 'Data', pdf: 'Document', docx: 'Document', pptx: m?.[1]?.trim() || 'Presentation' }[type];
  return { title: fallback, body: text.trim() };
}

export function fileName(title: string, type: FileType) {
  const base = title.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Leo file';
  return `${base}.${FILE_TYPES[type].ext}`;
}

/** RFC 4180 CSV (quoted fields, "" escapes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/** A Markdown table ("| a | b |") as rows, for models that send one instead of CSV. */
function parseMarkdownTable(text: string): string[][] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && !/^\|[\s:|-]+\|$/.test(l))
    .map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
}

export interface Sheet {
  name: string;
  rows: string[][];
}

/** The sheets of an xlsx/csv block ("## Sheet: Name" starts a new one). */
export function parseSheets(body: string): Sheet[] {
  const sheets: Sheet[] = [];
  let name = 'Sheet1';
  let lines: string[] = [];
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) sheets.push({ name: name.slice(0, 31), rows: text.startsWith('|') ? parseMarkdownTable(text) : parseCsv(text) });
    lines = [];
  };
  for (const line of body.split('\n')) {
    const m = line.match(/^\s*#{1,3}\s*Sheet\s*:?\s*(.+)$/i);
    if (m) {
      flush();
      name = m[1].trim().replace(/[\\/?*[\]:]/g, '') || `Sheet${sheets.length + 1}`;
    } else lines.push(line);
  }
  flush();
  return sheets;
}

/** Numbers stay numbers in Excel: "1,250.50" → 1250.5, "45%" → 0.45. Text stays text. */
function cellValue(raw: string): string | number {
  const t = raw.trim();
  // Over 15 digits (card, account, IMEI numbers) Excel would round them: they stay text
  if (t.replace(/\D/g, '').length > 15) return t;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$|^-?\d+(\.\d+)?$/.test(t) && !/^0\d/.test(t)) return Number(t.replace(/,/g, ''));
  if (/^-?\d+(\.\d+)?%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  return t;
}

// ---------- Inline Markdown → styled runs ----------

interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

function runs(tokens: Token[] | undefined, style: Omit<Run, 'text'> = {}): Run[] {
  const out: Run[] = [];
  for (const t of tokens ?? []) {
    if (t.type === 'strong') out.push(...runs((t as Tokens.Strong).tokens, { ...style, bold: true }));
    else if (t.type === 'em') out.push(...runs((t as Tokens.Em).tokens, { ...style, italic: true }));
    else if (t.type === 'codespan') out.push({ ...style, code: true, text: decode((t as Tokens.Codespan).text) });
    else if (t.type === 'br') out.push({ ...style, text: '\n' });
    else if ('tokens' in t && Array.isArray(t.tokens) && t.tokens.length) out.push(...runs(t.tokens as Token[], style));
    else if ('text' in t) out.push({ ...style, text: decode(String(t.text)) });
  }
  return out;
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const plain = (tokens: Token[] | undefined) => runs(tokens).map((r) => r.text).join('');

async function lex(md: string): Promise<Token[]> {
  const { marked } = await import('marked');
  return marked.lexer(md, { gfm: true });
}

// ---------- Builders ----------

async function buildXlsx(title: string, body: string): Promise<Blob> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Ask Leo';
  const sheets = parseSheets(body);
  // A single unnamed sheet is named after the file ("Students Marks Sheet", not "Sheet1")
  const tabName = title.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet1';
  if (sheets.length === 1 && sheets[0].name === 'Sheet1') sheets[0].name = tabName;
  for (const sheet of sheets.length ? sheets : [{ name: tabName, rows: [] }]) {
    const ws = wb.addWorksheet(sheet.name);
    sheet.rows.forEach((r, i) => ws.addRow(i === 0 ? r : r.map(cellValue)));
    if (sheet.rows.length) {
      const header = ws.getRow(1);
      header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEA580C' } };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
      const widths = sheet.rows[0].map((_, c) => Math.min(60, Math.max(10, ...sheet.rows.map((r) => (r[c] ?? '').length + 2))));
      ws.columns.forEach((col, c) => (col.width = widths[c] ?? 12));
      // Percentages entered as "45%" keep showing as percentages
      sheet.rows.slice(1).forEach((r, i) =>
        r.forEach((v, c) => {
          if (/^-?\d+(\.\d+)?%$/.test(v.trim())) ws.getCell(i + 2, c + 1).numFmt = '0.##%';
        }),
      );
    }
  }
  return new Blob([await wb.xlsx.writeBuffer()], { type: FILE_TYPES.xlsx.mime });
}

/** One CSV field, quoted when it holds a comma, quote or line break. */
const csvField = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function buildCsv(body: string): Blob {
  // Written from the parsed rows, so a Markdown table or "## Sheet:" lines become real CSV too
  const rows = parseSheets(body).flatMap((s) => s.rows);
  const text = rows.length ? rows.map((r) => r.map(csvField).join(',')).join('\r\n') : body.trim();
  // BOM: Excel opens the file as UTF-8 (₹, Hindi, accents stay right)
  return new Blob(['﻿' + text + '\r\n'], { type: FILE_TYPES.csv.mime });
}

/** jsPDF's built-in fonts only cover Latin-1, so a few common symbols are spelled out. */
const pdfSafe = (s: string) =>
  s
    .replace(/₹\s?/g, 'Rs. ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•●]/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');

async function buildPdf(title: string, body: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 56;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const bottom = doc.internal.pageSize.getHeight() - margin;
  let y = margin;

  const ensure = (h: number) => {
    if (y + h > bottom) {
      doc.addPage();
      y = margin;
    }
  };
  const write = (text: string, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', indent = 0, gap = 6, font = 'helvetica') => {
    doc.setFont(font, style);
    doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(pdfSafe(text), width - indent);
    const lineH = size * 1.4;
    for (const line of lines) {
      ensure(lineH);
      doc.text(line, margin + indent, y + size);
      y += lineH;
    }
    y += gap;
  };

  write(title, 20, 'bold', 0, 10);
  for (const t of await lex(body)) {
    if (t.type === 'heading') {
      const h = t as Tokens.Heading;
      y += 6;
      write(plain(h.tokens), h.depth <= 1 ? 17 : h.depth === 2 ? 15 : 13, 'bold', 0, 4);
    } else if (t.type === 'paragraph') write(plain((t as Tokens.Paragraph).tokens), 11);
    else if (t.type === 'list') {
      const list = t as Tokens.List;
      list.items.forEach((item, i) => write(`${list.ordered ? `${Number(list.start || 1) + i}.` : '-'}  ${plain(item.tokens).trim()}`, 11, 'normal', 14, 2));
      y += 6;
    } else if (t.type === 'table') {
      const table = t as Tokens.Table;
      ensure(40);
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [table.header.map((c) => pdfSafe(plain(c.tokens)))],
        body: table.rows.map((r) => r.map((c) => pdfSafe(plain(c.tokens)))),
        styles: { fontSize: 10, cellPadding: 5 },
        headStyles: { fillColor: [234, 88, 12] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
    } else if (t.type === 'code') write((t as Tokens.Code).text, 9.5, 'normal', 8, 8, 'courier');
    else if (t.type === 'blockquote') write(plain((t as Tokens.Blockquote).tokens), 11, 'italic', 14);
    else if (t.type === 'hr') {
      ensure(16);
      doc.setDrawColor(210);
      doc.line(margin, y + 6, margin + width, y + 6);
      y += 16;
    }
  }
  return doc.output('blob');
}

async function buildDocx(title: string, body: string): Promise<Blob> {
  const d = await import('docx');
  const textRuns = (rs: Run[], size?: number) =>
    rs.map((r) => new d.TextRun({ text: r.text, bold: r.bold, italics: r.italic, font: r.code ? 'Consolas' : undefined, size }));
  const children: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [
    new d.Paragraph({ heading: d.HeadingLevel.TITLE, children: [new d.TextRun(title)] }),
  ];
  const headings = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3, d.HeadingLevel.HEADING_4];
  let listInstance = 0;

  for (const t of await lex(body)) {
    if (t.type === 'heading') {
      const h = t as Tokens.Heading;
      children.push(new d.Paragraph({ heading: headings[Math.min(h.depth, 4) - 1], children: textRuns(runs(h.tokens)) }));
    } else if (t.type === 'paragraph') children.push(new d.Paragraph({ children: textRuns(runs((t as Tokens.Paragraph).tokens)), spacing: { after: 160 } }));
    else if (t.type === 'list') {
      const list = t as Tokens.List;
      listInstance++;
      for (const item of list.items) {
        children.push(
          new d.Paragraph({
            children: textRuns(runs(item.tokens)),
            ...(list.ordered ? { numbering: { reference: 'numbered', level: 0, instance: listInstance } } : { bullet: { level: 0 } }),
          }),
        );
      }
    } else if (t.type === 'table') {
      const table = t as Tokens.Table;
      const cell = (c: Tokens.TableCell, header: boolean) =>
        new d.TableCell({ children: [new d.Paragraph({ children: textRuns(runs(c.tokens).map((r) => ({ ...r, bold: r.bold || header }))) })] });
      children.push(
        new d.Table({
          width: { size: 100, type: d.WidthType.PERCENTAGE },
          rows: [
            new d.TableRow({ tableHeader: true, children: table.header.map((c) => cell(c, true)) }),
            ...table.rows.map((r) => new d.TableRow({ children: r.map((c) => cell(c, false)) })),
          ],
        }),
        new d.Paragraph(''),
      );
    } else if (t.type === 'code') {
      for (const line of (t as Tokens.Code).text.split('\n')) children.push(new d.Paragraph({ children: [new d.TextRun({ text: line, font: 'Consolas', size: 19 })] }));
    } else if (t.type === 'blockquote') children.push(new d.Paragraph({ children: textRuns(runs((t as Tokens.Blockquote).tokens).map((r) => ({ ...r, italic: true }))), indent: { left: 400 } }));
    else if (t.type === 'hr') children.push(new d.Paragraph({ thematicBreak: true }));
  }

  const doc = new d.Document({
    creator: 'Ask Leo',
    title,
    numbering: {
      config: [{ reference: 'numbered', levels: [{ level: 0, format: d.LevelFormat.DECIMAL, text: '%1.', alignment: d.AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }],
    },
    sections: [{ children }],
  });
  return await d.Packer.toBlob(doc);
}

/**
 * The deck's photos as JPEGs cropped to where they go, by id. They are the user's own files, read
 * through this site (?raw=1: a storage link on another domain could be refused here). One that can't
 * be loaded is left out: its slide is then drawn without a photo.
 */
async function loadPhotos(deck: Deck, boxes: { cover: { w: number; h: number }; side: { w: number; h: number } }): Promise<Map<string, string>> {
  const photos = new Map<string, string>();
  await Promise.all(
    deck.slides.map(async ({ photoId, layout }) => {
      if (!photoId) return;
      try {
        const res = await fetch(`${attachmentUrl(photoId)}?raw=1`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const picture = await createImageBitmap(await res.blob());
        const box = layout === 'cover' ? boxes.cover : boxes.side;
        const scale = Math.min(picture.width / box.w, picture.height / box.h);
        const [w, h] = [box.w * scale, box.h * scale];
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w);
        canvas.height = Math.round(h);
        canvas.getContext('2d')!.drawImage(picture, (picture.width - w) / 2, (picture.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
        picture.close();
        photos.set(photoId, canvas.toDataURL('image/jpeg', 0.88));
      } catch (err) {
        console.warn('Slide photo left out:', err);
      }
    }),
  );
  return photos;
}

async function buildPptx(title: string, body: string): Promise<Blob> {
  const PptxGenJS = (await import('pptxgenjs')).default;
  const { drawDeck, COVER_PHOTO, SIDE_PHOTO } = await import('./slides-pptx');
  const deck = parseDeck(body);
  const pptx = new PptxGenJS();
  drawDeck(pptx, deck, title, await loadPhotos(deck, { cover: COVER_PHOTO, side: SIDE_PHOTO }));
  return (await pptx.write({ outputType: 'blob' })) as Blob;
}

/** Builds the file for a block. Throws with a readable message when the content can't be read. */
export async function buildFile(type: FileType, text: string): Promise<{ blob: Blob; name: string }> {
  const { title, body } = splitTitle(text, type);
  const blob =
    type === 'xlsx'
      ? await buildXlsx(title, body)
      : type === 'csv'
        ? buildCsv(body)
        : type === 'pdf'
          ? await buildPdf(title, body)
          : type === 'docx'
            ? await buildDocx(title, body)
            : await buildPptx(title, body);
  return { blob, name: fileName(title, type) };
}

/** Saves a blob through the browser's normal download. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** What the card says about the file: "12 rows · 4 columns", "3 slides", "420 words". */
export function describeFile(type: FileType, text: string): string {
  const { body } = splitTitle(text, type);
  if (type === 'xlsx' || type === 'csv') {
    const sheets = parseSheets(body);
    const rows = sheets.reduce((n, s) => n + Math.max(0, s.rows.length - 1), 0);
    const cols = sheets[0]?.rows[0]?.length ?? 0;
    return `${rows} row${rows === 1 ? '' : 's'} · ${cols} column${cols === 1 ? '' : 's'}${sheets.length > 1 ? ` · ${sheets.length} sheets` : ''}`;
  }
  if (type === 'pptx') {
    const { slides, theme } = parseDeck(body);
    return `${slides.length} slide${slides.length === 1 ? '' : 's'} · ${theme.label} theme`;
  }
  const words = body.split(/\s+/).filter(Boolean).length;
  return `${words} word${words === 1 ? '' : 's'}`;
}
