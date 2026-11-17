'use client';

import { useEffect, useState } from 'react';

export interface ChatSearchResult {
  id: string;
  title: string;
  // Empty for an instant match from the chat list (shown while the server search runs)
  updatedAt: string;
  snippet: string;
}

// Recent searches, so typing a query again (or deleting back to it) shows its results at once
const CACHE_MS = 30_000;
const cache = new Map<string, { at: number; results: ChatSearchResult[] }>();

const cached = (key: string) => {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < CACHE_MS ? hit.results : undefined;
};

/**
 * Server-side search over the user's chats: titles, the user's messages and Leo's replies.
 * Debounced; recent queries are answered from memory.
 */
export function useChatSearch(query: string, days: number | null, enabled: boolean) {
  const [fetched, setFetched] = useState<{ key: string; results: ChatSearchResult[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const q = query.trim();
  const active = enabled && q.length >= 2;
  const key = `${q.toLowerCase()}|${days ?? ''}`;
  const fromCache = active ? cached(key) : undefined;

  useEffect(() => {
    if (!active || cached(key)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        if (days) params.set('days', String(days));
        const res = await fetch(`/api/conversations/search?${params}`, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const results: ChatSearchResult[] = Array.isArray(data) ? data : [];
        cache.set(key, { at: Date.now(), results });
        setFetched({ key, results });
        setFailedKey(null);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setFailedKey(key);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, key, days, active]);

  const results = fromCache ?? (fetched?.key === key ? fetched.results : undefined);
  return {
    active,
    results: active ? (results ?? []) : [],
    // Still waiting for this query's results (instant title matches are shown meanwhile)
    isSearching: active && !results && failedKey !== key,
    failed: active && failedKey === key && !results,
  };
}
