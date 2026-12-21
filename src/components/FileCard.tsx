'use client';

import React, { useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Presentation, Sheet as SheetIcon } from 'lucide-react';
import { buildFile, describeFile, fileName, FILE_TYPES, parseSheets, saveBlob, splitTitle, type FileType } from '@/utils/files';
import { attachmentUrl } from '@/utils/attachments';
import { parseDeck, splitLead, type DeckSlide, type DeckTheme } from '@/utils/slides';

const STYLE: Record<FileType, { icon: React.ElementType; tone: string }> = {
  xlsx: { icon: FileSpreadsheet, tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  csv: { icon: SheetIcon, tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' },
  pdf: { icon: FileText, tone: 'bg-rose-500/10 text-rose-700 dark:text-rose-400' },
  docx: { icon: FileText, tone: 'bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  pptx: { icon: Presentation, tone: 'bg-orange-500/10 text-orange-700 dark:text-orange-400' },
};

/** Builds the file in the browser and downloads it; shows progress and a readable error. */
export function useFileDownload() {
  const [busy, setBusy] = useState<FileType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const download = async (type: FileType, text: string) => {
    setBusy(type);
    setError(null);
    try {
      const { blob, name } = await buildFile(type, text);
      saveBlob(blob, name);
    } catch (err) {
      console.error('File build failed:', err);
      setError(`Couldn't build the ${FILE_TYPES[type].label} file. Try asking Leo again.`);
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, download };
}

/** First rows of a sheet, as a small table. */
const SheetPreview: React.FC<{ rows: string[][] }> = ({ rows }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs border-collapse">
      <tbody>
        {rows.slice(0, 15).map((r, i) => (
          <tr key={i} className={i === 0 ? 'bg-gray-50 dark:bg-zinc-800/60 font-semibold' : 'border-t border-gray-100 dark:border-zinc-800'}>
            {r.map((c, j) => (
              <td key={j} className="px-2.5 py-1.5 whitespace-nowrap text-gray-700 dark:text-zinc-300">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    {rows.length > 15 && <p className="px-2.5 py-1.5 text-[11px] text-gray-400">…and {rows.length - 15} more rows</p>}
  </div>
);

/** One slide in small, in the deck's colours: what it says and shows, not its exact PowerPoint layout. */
const SlidePreview: React.FC<{ slide: DeckSlide; theme: DeckTheme; n: number }> = ({ slide: s, theme: t, n }) => {
  const cover = s.layout === 'cover';
  const photo = s.photoId && (cover || s.layout === 'photo') ? s.photoId : undefined;
  const ink = { color: `#${cover ? t.coverInk : t.ink}` };
  const muted = { color: `#${cover ? t.coverMuted : t.muted}` };
  const card = { backgroundColor: `#${t.card}` };
  return (
    <li className="flex aspect-video overflow-hidden rounded-lg border border-gray-200 dark:border-zinc-700" style={{ backgroundColor: `#${cover ? t.coverBackground : t.background}` }}>
      <div className={`flex min-w-0 flex-1 flex-col gap-1.5 p-3 ${cover ? 'justify-center' : ''}`}>
        <div className={`font-bold leading-tight line-clamp-2 ${cover ? 'text-sm' : 'text-xs'}`} style={ink}>
          {s.title}
        </div>
        {s.subtitle && (
          <div className="text-[10px] leading-snug line-clamp-2" style={muted}>
            {s.subtitle}
          </div>
        )}
        {s.layout === 'big-number' && (
          <div className="flex items-baseline gap-2 rounded-md px-2 py-1" style={{ backgroundColor: `#${t.accent}`, color: `#${t.onAccent}` }}>
            <span className="shrink-0 text-lg font-bold">{s.number}</span>
            <span className="text-[10px] leading-snug line-clamp-2">{s.label}</span>
          </div>
        )}
        {(s.layout === 'chart' || s.layout === 'table') && (
          <table className="w-full rounded-md text-[9px]" style={{ ...card, ...muted }}>
            <tbody>
              {s.table.slice(0, 5).map((r, i) => (
                <tr key={i} className={i === 0 ? 'font-semibold' : ''}>
                  {r.slice(0, 4).map((c, j) => (
                    <td key={j} className="max-w-24 truncate px-1.5 py-0.5">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {s.layout === 'two-column' ? (
          <div className="flex min-h-0 flex-1 gap-1.5">
            {s.columns.slice(0, 3).map((c, i) => (
              <div key={i} className="min-w-0 flex-1 overflow-hidden rounded-md p-1.5" style={card}>
                <div className="truncate text-[10px] font-semibold" style={{ color: `#${t.accent}` }}>
                  {c.heading}
                </div>
                {c.points.map((p, j) => (
                  <div key={j} className="truncate text-[9px]" style={ink}>
                    {p}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          !cover && (
            <ul className="min-h-0 space-y-0.5 overflow-hidden text-[10px] leading-snug" style={ink}>
              {s.points.map((p, j) => {
                const { lead, text } = splitLead(p);
                return (
                  <li key={j} className="truncate">
                    {lead && <b>{lead}: </b>}
                    {text}
                  </li>
                );
              })}
            </ul>
          )
        )}
        {!cover && (
          <div className="mt-auto text-right text-[9px]" style={muted}>
            {n}
          </div>
        )}
      </div>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={attachmentUrl(photo)} alt="" loading="lazy" className="h-full w-2/5 shrink-0 object-cover" onError={(e) => (e.currentTarget.hidden = true)} />
      )}
    </li>
  );
};

/** The slides of a deck, two in a row. */
const DeckPreview: React.FC<{ body: string }> = ({ body }) => {
  const { slides, theme } = parseDeck(body);
  return (
    <ol className="grid gap-2 sm:grid-cols-2">
      {slides.map((s, i) => (
        <SlidePreview key={i} slide={s} theme={theme} n={i + 1} />
      ))}
    </ol>
  );
};

/**
 * A file Leo made (Excel, CSV, PDF, Word, PowerPoint): name, size, a preview, and Download.
 * `renderMarkdown` shows PDF / Word content as formatted text in the preview. `writing`: the reply is
 * still coming in; a deck can't be downloaded before its last slide and its photos are there.
 */
export const FileCard: React.FC<{ type: FileType; text: string; writing?: boolean; renderMarkdown: (md: string) => React.ReactNode }> = ({ type, text, writing, renderMarkdown }) => {
  const [open, setOpen] = useState(false);
  const { busy, error, download } = useFileDownload();
  const { title, body } = splitTitle(text, type);
  const { icon: Icon, tone } = STYLE[type];
  const waiting = !!writing && type === 'pptx';

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1c1c20] shadow-xs not-prose">
      <div className="flex items-center gap-3 p-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-gray-900 dark:text-zinc-100">{fileName(title, type)}</div>
          <div className="truncate text-xs text-gray-500 dark:text-zinc-400">
            {FILE_TYPES[type].label} · {describeFile(type, text)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="hidden sm:flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          Preview
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => void download(type, text)}
          disabled={!!busy || waiting}
          className="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {busy || waiting ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          {waiting ? 'Making slides' : 'Download'}
        </button>
      </div>
      {error && <p className="border-t border-gray-100 dark:border-zinc-800 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      {open && (
        <div className="max-h-96 overflow-y-auto border-t border-gray-100 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 px-3 py-3 text-sm">
          {type === 'xlsx' || type === 'csv' ? (
            parseSheets(body).map((s) => (
              <div key={s.name} className="mb-3 last:mb-0">
                {parseSheets(body).length > 1 && <div className="mb-1 text-xs font-semibold text-gray-500">{s.name}</div>}
                <SheetPreview rows={s.rows} />
              </div>
            ))
          ) : type === 'pptx' ? (
            <DeckPreview body={body} />
          ) : (
            renderMarkdown(body)
          )}
        </div>
      )}
    </div>
  );
};
