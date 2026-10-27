'use client';

import React, { useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Presentation, Sheet as SheetIcon } from 'lucide-react';
import { buildFile, describeFile, fileName, FILE_TYPES, parseSheets, parseSlides, saveBlob, splitTitle, type FileType } from '@/utils/files';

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

/**
 * A file Leo made (Excel, CSV, PDF, Word, PowerPoint): name, size, a preview, and Download.
 * `renderMarkdown` shows PDF / Word content as formatted text in the preview.
 */
export const FileCard: React.FC<{ type: FileType; text: string; renderMarkdown: (md: string) => React.ReactNode }> = ({ type, text, renderMarkdown }) => {
  const [open, setOpen] = useState(false);
  const { busy, error, download } = useFileDownload();
  const { title, body } = splitTitle(text, type);
  const { icon: Icon, tone } = STYLE[type];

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
          disabled={!!busy}
          className="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Download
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
            <ol className="space-y-2">
              {parseSlides(body).map((s, i) => (
                <li key={i} className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5">
                  <div className="text-xs font-semibold text-gray-900 dark:text-zinc-100">
                    {i + 1}. {s.title}
                  </div>
                  {s.bullets.length > 0 && (
                    <ul className="mt-1 list-disc pl-5 text-xs text-gray-600 dark:text-zinc-400">
                      {s.bullets.map((b, j) => (
                        <li key={j}>{b}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            renderMarkdown(body)
          )}
        </div>
      )}
    </div>
  );
};
