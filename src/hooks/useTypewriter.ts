'use client';

import { useEffect, useState } from 'react';

// Replies that already finished typing, so reopening the chat doesn't replay the effect
const typedIds = new Set<string>();

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Reveals a streaming reply a few characters per frame, so text flows in smoothly instead of
 * jumping in network-sized bursts. It speeds up when it falls behind, so it never lags far.
 */
export function useTypewriter(id: string, text: string, enabled: boolean) {
  const [shown, setShown] = useState(() => (!enabled || typedIds.has(id) || reducedMotion() ? Infinity : 0));
  const total = text.length;
  const caughtUp = shown >= total;

  useEffect(() => {
    if (caughtUp) {
      if (total > 0) typedIds.add(id);
      return;
    }
    const frame = requestAnimationFrame(() =>
      setShown((n) => Math.min(total, n + Math.max(2, Math.ceil((total - n) / 15))))
    );
    return () => cancelAnimationFrame(frame);
  }, [id, shown, total, caughtUp]);

  return { text: caughtUp ? text : text.slice(0, shown), isTyping: !caughtUp };
}
