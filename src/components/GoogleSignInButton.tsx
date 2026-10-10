'use client';

import React, { useEffect, useRef, useState } from 'react';

// Minimal typings for Google Identity Services (https://developers.google.com/identity/gsi/web)
interface GoogleCredentialResponse {
  credential: string;
}
interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiLoader: Promise<void> | null = null;

// Load the Google script once for the whole app, only when a sign-in button is shown
function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiLoader) {
    gsiLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GSI_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gsiLoader = null;
        reject(new Error('Failed to load Google sign-in'));
      };
      document.head.appendChild(script);
    });
  }
  return gsiLoader;
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  theme: 'light' | 'dark';
  disabled?: boolean;
}

// Renders Google's official "Continue with Google" button (Google requires its own branding),
// sized to fill the modal width.
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ onCredential, theme, disabled }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        const gsi = window.google?.accounts?.id;
        if (cancelled || !container || !gsi) return;

        gsi.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => callbackRef.current(response.credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        container.innerHTML = '';
        gsi.renderButton(container, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(Math.max(container.offsetWidth, 200), 400),
        });
      })
      .catch(() => !cancelled && setLoadError(true));

    return () => {
      cancelled = true;
    };
  }, [theme]);

  if (!GOOGLE_CLIENT_ID) {
    // In production the button is simply hidden; in development show why it isn't working yet
    if (process.env.NODE_ENV === 'production') return null;
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          disabled
          className="w-full flex items-center justify-center gap-2.5 py-2.5 rounded-full border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-500 dark:text-zinc-400 cursor-not-allowed"
        >
          <svg className="w-4 h-4" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          Continue with Google
        </button>
        <p className="text-center text-[11px] text-amber-600 dark:text-amber-400">
          Dev only: set NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env.local to enable this button.
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
        Google sign-in couldn&apos;t load. Check your connection or use email below.
      </p>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-busy={disabled}
      className={`flex justify-center min-h-[44px] ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    />
  );
};
