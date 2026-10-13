'use client';

import { useEffect, useState } from 'react';

export interface Features {
  /** Email + password sign-up (needs a mail provider on the backend). null while loading. */
  emailAuth: boolean | null;
  /** Razorpay checkout is set up, so Upgrade can be offered. */
  payments: boolean;
}

let cached: Promise<Features> | null = null;

async function load(): Promise<Features> {
  const json = (url: string) =>
    fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  const [auth, plans] = await Promise.all([json('/api/auth/config'), json('/api/billing/plans')]);
  // If the backend can't be reached, keep email sign-in visible so its errors explain the problem
  return { emailAuth: auth ? !!auth.emailAuth : true, payments: !!plans?.paymentsEnabled };
}

/** Optional features the backend has switched on, fetched once per page load. */
export function useFeatures(): Features {
  const [features, setFeatures] = useState<Features>({ emailAuth: null, payments: false });

  useEffect(() => {
    let cancelled = false;
    cached ??= load();
    cached.then((f) => !cancelled && setFeatures(f));
    return () => {
      cancelled = true;
    };
  }, []);

  return features;
}
