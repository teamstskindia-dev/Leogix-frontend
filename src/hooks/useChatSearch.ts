'use client';

import { useEffect, useState } from 'react';

export interface ChatSearchResult {
  id: string;
  title: string;
  updatedAt: string;
  snippet: string;
}

/** Server-side search over the user's chats (titles and message text), debounced. */
export function useChatSearch(query: string, days: number | null, enabled: boolean) {
  const [results, setResults] = useState<ChatSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const q = query.trim();
  const active = enabled && q.length >= 2;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setFailed(false);
      try {
        const params = new URLSearchParams({ q });
        if (days) params.set('days', String(days));
        const res = await fetch(`/api/conversations/search?${params}`, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setResults([]);
        setFailed(true);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, days, active]);

  return { active, results: active ? results : [], isSearching: active && isSearching, failed: active && failed };
}
