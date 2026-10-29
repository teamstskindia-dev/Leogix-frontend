'use client';

import { useCallback, useState } from 'react';

export interface Usage {
  tier: 'guest' | 'free' | 'pro';
  daily: { used: number; limit: number | null; remaining: number | null };
  // Pictures Leo can still create today (limit 0 = not available on this plan)
  images?: { used: number; limit: number; remaining: number };
  // Video clips Leo can still make today
  videos?: { used: number; limit: number; remaining: number };
  resetsAt: string;
  monthly?: { spentUsd: number; budgetUsd: number };
}

/** Messages left today (from the backend quota). Call refresh() after sending a message. */
export function useUsage() {
  const [usage, setUsage] = useState<Usage | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/usage', { cache: 'no-store' });
      if (res.ok) setUsage(await res.json());
    } catch {
      // Usage is informational only; ignore network errors
    }
  }, []);

  return { usage, refresh };
}
