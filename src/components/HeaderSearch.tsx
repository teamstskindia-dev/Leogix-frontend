'use client';

import React, { useRef, useState } from 'react';
import { ImageIcon, Search, Video, X } from 'lucide-react';
import type { Session } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useChatSearch, type ChatSearchResult } from '@/hooks/useChatSearch';
import { useDismiss } from './home/ChipMenu';
import { TRENDING, type Preset } from './home/homeContent';

const SEARCH_RANGES: { label: string; days: number | null }[] = [
  { label: 'All', days: null },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

interface HeaderSearchProps {
  sessions: Session[];
  activeSessionId: string;
  onOpenChat: (id: string) => void;
  onPreset: (preset: Preset) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Opened from somewhere else: no button of its own
  hideButton?: boolean;
}

/** The search box in the header: the user's chats (titles and messages) and the ideas in Explore. */
export const HeaderSearch: React.FC<HeaderSearchProps> = ({ sessions, activeSessionId, onOpenChat, onPreset, open, onOpenChange: setOpen, hideButton }) => {
  const { user } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [days, setDays] = useState<number | null>(null);
  // 2+ characters: search titles and everything said in the user's chats on the server
  const search = useChatSearch(query, days, !!user);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hasWords = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  // Instant results while the server searches: chats (projects included) whose title has every word
  const titleMatches: ChatSearchResult[] = search.isSearching
    ? sessions
        .filter((s) => hasWords(s.title))
        .slice(0, 30)
        .map((s) => ({ id: s.id, title: s.title, updatedAt: '', snippet: '' }))
    : [];
  const showResults = open && query.trim().length >= 2;
  const ideas = showResults ? TRENDING.filter((t) => hasWords(`${t.title} ${t.tag} ${t.preset.prompt}`)).slice(0, 5) : [];

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  useDismiss(rootRef, open, close);

  return (
    <div ref={rootRef} className="shrink-0">
      {/* Phones: an icon that opens the box over the header */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        title="Search"
        className={`${hideButton ? 'hidden' : 'flex'} h-9 w-9 items-center justify-center rounded-xl text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text md:hidden`}
      >
        <Search className="h-4 w-4" />
      </button>
      <div className={`${open ? 'absolute inset-x-2 top-2 z-40' : 'hidden'} md:relative md:inset-auto md:block`}>
        <div className="flex h-[42px] items-center gap-3 rounded-[14px] border border-leo-line bg-leo-card px-4 transition-colors focus-within:border-[#a35ce4]/70 md:w-60 lg:w-80">
          <Search className="h-4 w-4 shrink-0 text-leo-dim" />
          <input
            // A new input when the phone overlay opens, so it takes the focus
            key={open ? 'open' : 'closed'}
            autoFocus={open}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your library and Explore"
            aria-label="Search your chats and Explore"
            className="min-w-0 flex-1 bg-transparent text-sm text-leo-text placeholder-leo-dim outline-none"
          />
          {open && (
            <button type="button" onClick={close} aria-label="Close search" title="Close search" className="text-leo-dim hover:text-leo-text">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {showResults && (
          <div className="leo-pop absolute right-0 top-full z-40 mt-2 max-h-[min(70vh,34rem)] w-full overflow-y-auto rounded-2xl border border-leo-line bg-leo-card p-2 shadow-2xl shadow-black/40 md:w-96">
            {search.active && (
              <>
                <div className="flex gap-1 px-1 pb-2 pt-1" role="group" aria-label="Search time range">
                  {SEARCH_RANGES.map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => setDays(r.days)}
                      aria-pressed={days === r.days}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                        days === r.days ? 'border-transparent bg-leo-active text-leo-text' : 'border-leo-line text-leo-muted hover:text-leo-text'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <SearchResults
                  query={query}
                  results={search.isSearching ? titleMatches : search.results}
                  isSearching={search.isSearching}
                  failed={search.failed}
                  activeSessionId={activeSessionId}
                  onOpen={(id) => {
                    onOpenChat(id);
                    close();
                  }}
                />
              </>
            )}
            {ideas.length > 0 && (
              <div className={search.active ? 'mt-2 border-t border-leo-line pt-2' : ''}>
                <div className="mb-1 px-2.5 text-xs font-semibold text-leo-dim">Explore</div>
                {ideas.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onPreset(item.preset);
                      close();
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-leo-text/5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt="" className="h-9 w-9 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1 truncate text-sm text-leo-text">{item.title}</span>
                    {item.duration ? <Video className="h-4 w-4 text-leo-dim" /> : <ImageIcon className="h-4 w-4 text-leo-dim" />}
                  </button>
                ))}
              </div>
            )}
            {!search.active && ideas.length === 0 && (
              <p className="px-2.5 py-5 text-center text-xs text-leo-dim">Nothing in Explore matches. Log in to search your chats.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

function searchDateLabel(iso: string) {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  });
}

/** Wraps every searched word in the text with <mark>. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!text || words.length === 0) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-orange-200/70 dark:bg-orange-500/30 text-inherit rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

const SearchResults: React.FC<{
  query: string;
  results: ChatSearchResult[];
  isSearching: boolean;
  failed: boolean;
  activeSessionId: string;
  onOpen: (id: string) => void;
}> = ({ query, results, isSearching, failed, activeSessionId, onOpen }) => {
  if (results.length === 0) {
    if (isSearching) {
      return (
        <div className="space-y-2 px-1 pt-1 animate-pulse" aria-busy="true" aria-label="Searching chats">
          {['w-3/4', 'w-5/6', 'w-2/3'].map((w, i) => (
            <div key={i} className="px-2.5 py-2.5 rounded-xl space-y-1.5">
              <div className={`h-3.5 ${w} rounded bg-gray-200/80 dark:bg-zinc-800`} />
              <div className="h-2.5 w-full rounded bg-gray-200/60 dark:bg-zinc-800/70" />
            </div>
          ))}
        </div>
      );
    }
    return (
      <p className="px-2.5 py-6 text-center text-xs text-gray-500 dark:text-zinc-400">
        {failed ? "Couldn't search right now. Please try again." : 'No chats found.'}
      </p>
    );
  }
  return (
    <div>
      <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 px-2.5 mb-1.5">
        {isSearching ? 'Searching messages…' : `${results.length} ${results.length === 1 ? 'chat' : 'chats'}`}
      </div>
      <div className="space-y-0.5">
        {results.map((r) => (
          <button
            key={r.id}
            onClick={() => onOpen(r.id)}
            className={`w-full text-left px-3 py-2 rounded-xl transition-colors ${
              activeSessionId === r.id
                ? 'bg-zinc-200/80 dark:bg-zinc-800'
                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/50'
            }`}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <Highlight text={r.title} query={query} />
              </span>
              {r.updatedAt && <span className="shrink-0 text-[10px] text-gray-400 dark:text-zinc-500">{searchDateLabel(r.updatedAt)}</span>}
            </span>
            {r.snippet && (
              <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-zinc-400 line-clamp-2 break-words">
                <Highlight text={r.snippet} query={query} />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
