'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AuthPageShell } from '@/components/AuthPageShell';

export function VerifyEmail({ token }: { token: string }) {
  const [state, setState] = useState<'working' | 'done' | 'error'>(token ? 'working' : 'error');
  const [error, setError] = useState(token ? '' : 'This verification link is incomplete.');
  const started = useRef(false);

  useEffect(() => {
    // Links are single-use: make sure React's dev double-effect doesn't spend it twice
    if (!token || started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) setState('done');
        else {
          setError(data.error || 'This link is invalid or has expired.');
          setState('error');
        }
      } catch {
        setError('Network error. Please check your connection.');
        setState('error');
      }
    })();
  }, [token]);

  const title = state === 'working' ? 'Confirming your email…' : state === 'done' ? 'Email confirmed' : 'Could not confirm email';
  const subtitle =
    state === 'done'
      ? 'Thanks! You can now recover your account by email if you ever need to.'
      : state === 'error'
        ? `${error} You can request a new link from Settings.`
        : undefined;

  return (
    <AuthPageShell title={title} subtitle={subtitle}>
      {state === 'working' ? (
        <div className="space-y-2.5 py-2 animate-pulse" aria-busy="true" aria-label="Verifying email">
          <div className="h-3.5 w-3/4 mx-auto rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3.5 w-1/2 mx-auto rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ) : (
        <Link href="/" className="block text-center text-sm text-orange-600 dark:text-orange-400 hover:underline">
          Continue to Ask Leo
        </Link>
      )}
    </AuthPageShell>
  );
}
