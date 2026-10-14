'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthPageShell } from '@/components/AuthPageShell';

const MIN_PASSWORD = 8;

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const router = useRouter();

  if (!token) {
    return (
      <AuthPageShell title="Link not valid" subtitle="This reset link is incomplete. Request a new one from the login screen.">
        <Link href="/" className="block text-center text-sm text-orange-600 dark:text-orange-400 hover:underline">
          Back to Ask Leo
        </Link>
      </AuthPageShell>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD) return setError(`Password must be at least ${MIN_PASSWORD} characters.`);
    if (password !== confirm) return setError("Passwords don't match.");
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || 'Could not reset your password.');
      setDone(true);
      // The response set a fresh session cookie; open the app signed in
      setTimeout(() => router.push('/'), 1200);
    } catch {
      setError('Network error. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (done) {
    return <AuthPageShell title="Password updated" subtitle="You're signed in. Other devices have been signed out." >{null}</AuthPageShell>;
  }

  const input =
    'w-full px-4 py-3 bg-white dark:bg-zinc-900/80 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500';

  return (
    <AuthPageShell title="Choose a new password" subtitle={`Use at least ${MIN_PASSWORD} characters.`}>
      <form onSubmit={submit} className="space-y-3" noValidate>
        <input
          type="password"
          autoComplete="new-password"
          autoFocus
          placeholder="New password"
          aria-label="New password"
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={input}
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Confirm new password"
          aria-label="Confirm new password"
          maxLength={72}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={input}
        />
        {error && (
          <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 px-4 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 font-medium text-sm rounded-xl disabled:opacity-50"
        >
          {isSubmitting ? 'Please wait…' : 'Update password'}
        </button>
      </form>
    </AuthPageShell>
  );
}
