'use client';

import React, { useEffect, useState } from 'react';

interface WorkingStatusProps {
  // What Leo is doing, from the server or from what was sent ("Looking at your image")
  label?: string;
  // When the reply was asked for
  since?: number;
}

// Shown seconds after which the timer appears, and after which a generic label admits it is slow
const SHOW_TIMER_AFTER_S = 3;
const STILL_WORKING_AFTER_S = 20;
const SLOW_AFTER_S = 45;

/**
 * Claude-style progress while the answer is on its way: a shimmering label saying what Leo is
 * doing, with a seconds timer once it takes a moment. Bare typing dots for 10-30 seconds looked
 * stuck (Dec 2026). Only says what is true: no "almost done" guesses.
 */
export const WorkingStatus: React.FC<WorkingStatusProps> = ({ label, since }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsed = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;
  const text = workingText(label, elapsed);

  return (
    <div className="flex flex-col gap-0.5 pt-1" role="status" aria-live="polite" aria-label={text}>
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-400">
        <span className="thinking-shimmer font-medium">{text}</span>
        {elapsed >= SHOW_TIMER_AFTER_S && <span className="text-xs tabular-nums text-gray-400 dark:text-zinc-500">{elapsed}s</span>}
      </div>
      {elapsed >= SLOW_AFTER_S && (
        <span className="text-[11px] text-gray-400 dark:text-zinc-500">Taking longer than usual. You can wait or press Stop and send again.</span>
      )}
    </div>
  );
};

/** The label shown after `elapsed` seconds: a generic "Thinking" becomes "Still working on it". */
export function workingText(label: string | undefined, elapsed: number): string {
  if ((!label || label === 'Thinking') && elapsed >= STILL_WORKING_AFTER_S) return 'Still working on it';
  return label || 'Thinking';
}
