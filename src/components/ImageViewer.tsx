import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Loader2, RotateCw, Share2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Attachment } from '@/types';
import { attachmentDownloadUrl, attachmentUrl } from '@/utils/attachments';

/** The picture's bytes (the link redirects to storage, which allows reading them from this page). */
export async function imageBlob(id: string): Promise<Blob> {
  const res = await fetch(attachmentUrl(id));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

/** Browsers only put PNG pictures on the clipboard: JPEG / WebP are redrawn as PNG first. */
async function asPng(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG conversion failed'))), 'image/png'));
}

const toolButton =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 disabled:opacity-40';

/**
 * A picture opened large on the same page, over the chat: fit to the screen or actual size, copy,
 * share, download, open the original, and the arrow keys / buttons for the other pictures of the
 * message. Escape, the close button or a click beside the picture closes it.
 */
export const ImageViewer: React.FC<{ images: Attachment[]; index: number; onClose: () => void; alt?: string }> = ({ images, index: start, onClose, alt }) => {
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const image = images[index];
  const many = images.length > 1;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const go = useCallback(
    (step: number) => {
      if (!many) return;
      setIndex((i) => (i + step + images.length) % images.length);
      setZoomed(false);
      setLoaded(false);
      setFailed(false);
    },
    [many, images.length]
  );

  // The latest handlers, so the set-up below runs once: the chat re-renders while a reply streams,
  // and re-running it would pull the focus back to the close button each time
  const handlers = useRef({ onClose, go });
  useEffect(() => {
    handlers.current = { onClose, go };
  });

  // Keys, no page scrolling behind it, and focus back where it was when it closes
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handlers.current.onClose();
      else if (e.key === 'ArrowRight') handlers.current.go(1);
      else if (e.key === 'ArrowLeft') handlers.current.go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2200);
    return () => clearTimeout(t);
  }, [notice]);

  const copy = async () => {
    try {
      // The promise goes straight into the ClipboardItem: Safari only allows it within the click
      const png = imageBlob(image.id).then(asPng);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      setNotice({ text: 'Image copied', ok: true });
    } catch {
      setNotice({ text: "Couldn't copy the image", ok: false });
    }
  };

  const share = async () => {
    try {
      const blob = await imageBlob(image.id);
      const file = new File([blob], image.name, { type: blob.type || image.mimeType });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error('files not shareable');
      await navigator.share({ files: [file], title: image.name });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') setNotice({ text: "Couldn't share the image", ok: false });
    }
  };

  if (!image) return null;
  const src = `${attachmentUrl(image.id)}${attempt ? `?r=${attempt}` : ''}`;

  return (
    <div role="dialog" aria-modal="true" aria-label={alt ?? image.name} className="fixed inset-0 z-[70] flex flex-col bg-black/90 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <span className="min-w-0 truncate text-xs text-zinc-400">
          {image.name}
          {many && <span className="ml-2 tabular-nums">{index + 1} / {images.length}</span>}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={() => setZoomed((z) => !z)} disabled={!loaded} className={toolButton} title={zoomed ? 'Fit to screen' : 'Actual size'}>
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
            <span className="hidden sm:inline">{zoomed ? 'Fit' : 'Actual size'}</span>
          </button>
          <button type="button" onClick={copy} disabled={!loaded} className={toolButton} title="Copy image">
            <Copy className="h-4 w-4" />
            <span className="hidden sm:inline">Copy</span>
          </button>
          {canShare && (
            <button type="button" onClick={share} disabled={!loaded} className={toolButton} title="Share">
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}
          <a href={attachmentDownloadUrl(image.id)} download={image.name} className={toolButton} title="Download">
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download</span>
          </a>
          <a href={attachmentUrl(image.id)} target="_blank" rel="noopener noreferrer" className={toolButton} title="Open original in a new tab">
            <ExternalLink className="h-4 w-4" />
          </a>
          <button ref={closeRef} type="button" onClick={onClose} className={`${toolButton} ml-1`} aria-label="Close" title="Close (Esc)">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* A click beside the picture closes it; on the picture it zooms */}
      <div className={`relative flex-1 min-h-0 ${zoomed ? 'overflow-auto' : 'overflow-hidden'}`} onClick={onClose}>
        <div className={`flex min-h-full min-w-full items-center justify-center ${zoomed ? 'w-max p-4' : 'h-full p-3 sm:px-16 sm:pb-6'}`}>
          {!loaded && !failed && <Loader2 className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 animate-spin text-zinc-400" aria-label="Loading" />}
          {failed ? (
            <div className="flex flex-col items-center gap-3 text-sm text-zinc-300" onClick={(e) => e.stopPropagation()}>
              Couldn&apos;t load this image.
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((a) => a + 1);
                }}
                className={`${toolButton} border border-white/20`}
              >
                <RotateCw className="h-4 w-4" /> Try again
              </button>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={alt ?? image.name}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              onClick={(e) => {
                e.stopPropagation();
                if (loaded) setZoomed((z) => !z);
              }}
              className={`select-none rounded-lg shadow-2xl transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'} ${
                zoomed ? 'max-w-none cursor-zoom-out' : 'max-h-full max-w-full object-contain cursor-zoom-in'
              }`}
              draggable={false}
            />
          )}
        </div>

        {many && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75 sm:left-4"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/75 sm:right-4"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className={`pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium shadow-lg ${
            notice.ok ? 'bg-white text-zinc-900' : 'bg-red-600 text-white'
          }`}
        >
          {notice.ok && <Check className="h-3.5 w-3.5" />}
          {notice.text}
        </div>
      )}
    </div>
  );
};
