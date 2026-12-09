'use client';

import React, { useEffect, useState } from 'react';
import { Brain, Trash2 } from 'lucide-react';

interface MemoryItem {
  id: string;
  content: string;
  createdAt: string;
}

/** Settings > Memory: what Leo remembers about the user across chats, with delete. */
export const MemoryPanel: React.FC = () => {
  const [items, setItems] = useState<MemoryItem[] | null>(null);
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/memories', { cache: 'no-store' });
        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data)) throw new Error(data?.error || 'Could not load memory');
        if (!cancelled) setItems(data);
      } catch (err) {
        if (!cancelled) {
          setItems([]);
          setError((err as Error).message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const removeOne = async (id: string) => {
    const previous = items;
    setItems((list) => list?.filter((m) => m.id !== id) ?? null);
    const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) {
      setItems(previous);
      setError('Could not delete it. Please try again.');
    }
  };

  const clearAll = async () => {
    setConfirmClear(false);
    const previous = items;
    setItems([]);
    const res = await fetch('/api/memories', { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) {
      setItems(previous);
      setError('Could not clear memory. Please try again.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
          <Brain className="w-4 h-4" />
        </div>
        <p className="text-gray-600 dark:text-zinc-400 leading-5">
          Leo remembers useful things you tell it, like what to call you or how you like answers, and uses them in every new
          chat. Say <span className="font-medium text-gray-900 dark:text-zinc-100">&quot;remember that…&quot;</span> or{' '}
          <span className="font-medium text-gray-900 dark:text-zinc-100">&quot;forget that…&quot;</span> anytime.
        </p>
      </div>

      {error && <p className="text-rose-600 dark:text-rose-400">{error}</p>}

      {items === null ? (
        <ul className="divide-y divide-gray-100 dark:divide-zinc-800 rounded-xl border border-gray-200 dark:border-zinc-800 animate-pulse" aria-busy="true" aria-label="Loading memories">
          {['w-3/4', 'w-2/3', 'w-4/5'].map((w, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className={`h-3.5 ${w} rounded bg-gray-100 dark:bg-zinc-800`} />
              <div className="h-4 w-4 rounded bg-gray-100 dark:bg-zinc-800 shrink-0" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 p-4 text-center text-gray-500 dark:text-zinc-400">
          Nothing saved yet. Try telling Leo: &quot;Call me buddy&quot;.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-zinc-800 rounded-xl border border-gray-200 dark:border-zinc-800">
          {items.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="text-gray-800 dark:text-zinc-200 leading-5">{m.content}</span>
              <button
                onClick={() => removeOne(m.id)}
                title="Delete this memory"
                aria-label={`Delete memory: ${m.content}`}
                className="p-1.5 rounded-md text-gray-400 hover:text-rose-500 dark:text-zinc-500 dark:hover:text-rose-400 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {items && items.length > 0 && (
        <div className="flex justify-end gap-2">
          {confirmClear ? (
            <>
              <span className="self-center text-gray-600 dark:text-zinc-400">Delete everything Leo remembers?</span>
              <button
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button onClick={clearAll} className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700">
                Clear all
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmClear(true)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800"
            >
              Clear memory
            </button>
          )}
        </div>
      )}
    </div>
  );
};
