'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, ImageIcon, Loader2, MessageSquare, Play, X } from 'lucide-react';
import { attachmentDownloadUrl, attachmentUrl } from '@/utils/attachments';

type Kind = 'image' | 'gif' | 'video';

interface LibraryItem {
  id: string;
  name: string;
  kind: string;
  mimeType: string;
  size: number;
  createdAt: string;
  prompt: string | null;
  conversationId: string | null;
  conversationTitle: string | null;
}

const FILTERS: { label: string; kind: Kind | null }[] = [
  { label: 'All', kind: null },
  { label: 'Images', kind: 'image' },
  { label: 'GIFs', kind: 'gif' },
  { label: 'Videos', kind: 'video' },
];

const isVideo = (item: LibraryItem) => item.mimeType.startsWith('video/');

/** A video's first frame, loaded only once the tile scrolls into view (videos are large). */
const LazyVideoThumb: React.FC<{ src: string }> = ({ src }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="w-full h-full">
      {visible && <video src={`${src}#t=0.1`} preload="metadata" muted playsInline className="w-full h-full object-cover" />}
    </div>
  );
};

/** A picture that tries once more if it fails (e.g. a busy moment on the server). */
const RetryImage: React.FC<{ src: string; alt: string; className: string; lazy?: boolean; onLoad?: () => void }> = ({ src, alt, className, lazy, onLoad }) => {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="w-full h-full flex items-center justify-center text-gray-400 dark:text-zinc-500">
        <ImageIcon className="w-6 h-6" aria-label="Couldn't load this picture" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the user's own files, served by our API
    <img
      key={attempt}
      src={attempt ? `${src}?retry=${attempt}` : src}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      onLoad={onLoad}
      onError={() => {
        if (attempt >= 1) setFailed(true);
        else setTimeout(() => setAttempt(1), 1500);
      }}
      className={className}
    />
  );
};

async function fetchPage(kind: Kind | null, before?: string): Promise<{ items: LibraryItem[]; nextBefore: string | null }> {
  const params = new URLSearchParams();
  if (kind) params.set('kind', kind);
  if (before) params.set('before', before);
  const res = await fetch(`/api/library?${params}`, { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data?.items)) throw new Error(data?.error || 'Could not load your library');
  return data;
}

/**
 * The Library (like ChatGPT's): every picture, GIF and video Leo made for the user, newest first.
 * Opening one shows it large with its prompt, a download button and a link to its chat.
 */
export const LibraryView: React.FC<{ onOpenChat: (id: string) => void }> = ({ onOpenChat }) => {
  const [kind, setKind] = useState<Kind | null>(null);
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<LibraryItem | null>(null);
  // The large view's file has arrived (a spinner shows until then)
  const [openReady, setOpenReady] = useState(false);
  const openItem = (item: LibraryItem | null) => {
    setOpenReady(false);
    setOpen(item);
  };

  // A new filter starts from the first page (items null = loading)
  useEffect(() => {
    let cancelled = false;
    fetchPage(kind)
      .then((page) => {
        if (cancelled) return;
        setItems(page.items);
        setNextBefore(page.nextBefore);
        setError('');
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setItems([]);
        setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  // Escape closes the large view
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const loadMore = async () => {
    if (!nextBefore || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchPage(kind, nextBefore);
      setItems((prev) => [...(prev ?? []), ...page.items]);
      setNextBefore(page.nextBefore);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-6 md:px-8 py-5 sm:py-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-gray-900 dark:text-zinc-50">Library</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">Everything Leo has created for you: images, GIFs and videos.</p>

        <div className="mt-4 flex gap-1.5 overflow-x-auto" role="group" aria-label="Filter library">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => {
                if (f.kind === kind) return;
                setItems(null);
                setKind(f.kind);
              }}
              aria-pressed={kind === f.kind}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                kind === f.kind
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                  : 'border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error && <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">{error}</p>}

        {items === null ? (
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3" aria-busy="true" aria-label="Loading library">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="aspect-square rounded-xl bg-gray-100 dark:bg-zinc-800 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 && !error ? (
          <div className="mt-16 flex flex-col items-center text-center text-sm text-gray-500 dark:text-zinc-400">
            <ImageIcon className="w-8 h-8 mb-3 text-gray-300 dark:text-zinc-600" />
            Nothing here yet. Ask Leo to create an image, GIF or video and it will show up here.
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
              {items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => openItem(item)}
                  title={item.prompt ?? item.name}
                  className="group relative aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-orange-500 outline-none"
                >
                  {isVideo(item) ? (
                    <>
                      {/* The first frame as a thumbnail; it plays in the large view */}
                      <LazyVideoThumb src={attachmentUrl(item.id)} />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </span>
                    </>
                  ) : (
                    <RetryImage
                      src={attachmentUrl(item.id)}
                      alt={item.prompt ?? item.name}
                      lazy
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  )}
                  {item.mimeType === 'image/gif' && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-semibold">GIF</span>
                  )}
                </button>
              ))}
            </div>
            {nextBefore && (
              <div className="mt-6 flex justify-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                  Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 animate-in fade-in duration-150" onClick={() => setOpen(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open.prompt ?? open.name}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-full flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#1f1f23] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 dark:border-zinc-800">
              <span className="flex items-center gap-1.5 min-w-0 text-xs text-gray-500 dark:text-zinc-400">
                {isVideo(open) ? <Film className="w-3.5 h-3.5 shrink-0" /> : <ImageIcon className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{new Date(open.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {open.conversationId && (
                  <button
                    onClick={() => {
                      const id = open.conversationId!;
                      setOpen(null);
                      onOpenChat(id);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Open chat</span>
                  </button>
                )}
                <a
                  href={attachmentDownloadUrl(open.id)}
                  download={open.name}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button onClick={() => setOpen(null)} aria-label="Close" className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="relative flex-1 min-h-[40dvh] flex items-center justify-center bg-gray-50 dark:bg-black/40">
              {!openReady && (
                <Loader2 className="absolute w-6 h-6 animate-spin text-gray-400 dark:text-zinc-500" aria-label="Loading" />
              )}
              {isVideo(open) ? (
                <video
                  src={attachmentUrl(open.id)}
                  controls
                  autoPlay
                  playsInline
                  onLoadedData={() => setOpenReady(true)}
                  className="max-w-full max-h-[70dvh]"
                />
              ) : (
                <RetryImage
                  src={attachmentUrl(open.id)}
                  alt={open.prompt ?? open.name}
                  onLoad={() => setOpenReady(true)}
                  className="max-w-full max-h-[70dvh] object-contain"
                />
              )}
            </div>
            {(open.prompt || open.conversationTitle) && (
              <div className="px-4 py-3 border-t border-gray-100 dark:border-zinc-800 text-sm space-y-1 overflow-y-auto max-h-32">
                {open.conversationTitle && <div className="text-xs font-medium text-gray-500 dark:text-zinc-400">From: {open.conversationTitle}</div>}
                {open.prompt && <p className="text-gray-700 dark:text-zinc-300 leading-relaxed">{open.prompt}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
