'use client';

import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useCallback } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl?: string | null;
  role: string;
  plan: 'free' | 'pro' | string;
  planExpiresAt?: string | null;
  emailVerified?: boolean;
  createdAt?: string;
}

type AuthResult = { success: boolean; error?: string };

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  initialAuthTab: 'login' | 'register';
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  checkEmail: (email: string) => Promise<{ exists?: boolean; methods?: string[]; error?: string }>;
  loginWithGoogle: (credential: string) => Promise<AuthResult>;
  login: (email: string, password: string) => Promise<AuthResult>;
  // Starts sign-up: emails a 6-digit code (no account yet)
  register: (email: string, password: string, name?: string) => Promise<AuthResult>;
  verifySignup: (email: string, code: string) => Promise<AuthResult>;
  resendSignupCode: (email: string) => Promise<AuthResult>;
  forgotPassword: (email: string) => Promise<AuthResult>;
  resendVerification: () => Promise<AuthResult>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<AuthResult>;
  deleteAccount: (confirmation: string) => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
  // Kept for existing callers: the session now travels in an httpOnly cookie, so no header is needed
  authHeaders: Record<string, string>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Where the old (pre-cookie) login stored its token; migrated once, then removed
const LEGACY_TOKEN_KEY = 'leogix_auth_token';
const NO_HEADERS: Record<string, string> = {};

// Who was signed in last time (display fields only, never the token), so a reload shows the
// signed-in app at once instead of flashing the guest screen while the session is checked.
// The server check still decides: an expired session switches to guest right after.
const USER_HINT_KEY = 'leogix_user_hint';

function readUserHint(): AuthUser | null {
  try {
    const hint = JSON.parse(localStorage.getItem(USER_HINT_KEY) ?? 'null');
    return hint && typeof hint.id === 'string' && typeof hint.email === 'string' ? hint : null;
  } catch {
    return null;
  }
}

function saveUserHint(user: AuthUser | null) {
  try {
    if (!user) return localStorage.removeItem(USER_HINT_KEY);
    const { id, email, name, avatarUrl, role, plan, planExpiresAt, emailVerified } = user;
    localStorage.setItem(USER_HINT_KEY, JSON.stringify({ id, email, name, avatarUrl, role, plan, planExpiresAt, emailVerified }));
  } catch {}
}

async function postJson(url: string, body: unknown, method = 'POST') {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

const networkError = { success: false, error: 'Network error. Please check your connection.' };

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [initialAuthTab, setInitialAuthTab] = useState<'login' | 'register'>('login');

  const openAuthModal = useCallback((tab: 'login' | 'register' = 'login') => {
    if (user) return; // If already logged in, do not open
    setInitialAuthTab(tab);
    setIsAuthModalOpen(true);
  }, [user]);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  /** Asks the server who is signed in (the session cookie is sent automatically). */
  const loadSession = useCallback(async (legacyToken?: string | null) => {
    const res = await fetch('/api/auth/me', {
      headers: legacyToken ? { Authorization: `Bearer ${legacyToken}` } : {},
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else if (res.status === 401 || res.status === 404) {
      setUser(null);
    }
    return res.ok;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      await loadSession();
    } catch {}
  }, [loadSession]);

  // Before the first paint: show who was signed in last time while the session is being checked
  useLayoutEffect(() => {
    const hint = readUserHint();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from localStorage before paint
    if (hint) setUser(hint);
  }, []);

  // Keep the hint in step with the confirmed session (signed in, switched account, signed out)
  useEffect(() => {
    if (!isLoading) saveUserHint(user);
  }, [user, isLoading]);

  // Restore the session on page load (and migrate an old localStorage token into the cookie once)
  useEffect(() => {
    (async () => {
      let legacy: string | null = null;
      try {
        legacy = localStorage.getItem(LEGACY_TOKEN_KEY);
      } catch {}
      try {
        await loadSession(legacy);
      } catch (err) {
        console.error('Auth verification error:', err);
      } finally {
        if (legacy) {
          try {
            localStorage.removeItem(LEGACY_TOKEN_KEY);
          } catch {}
        }
        setIsLoading(false);
      }
    })();
  }, [loadSession]);

  const applySession = (data: { user?: AuthUser }) => {
    if (!data.user) return false;
    setUser(data.user);
    setIsAuthModalOpen(false);
    return true;
  };

  const sessionCall = async (url: string, body: unknown, fallback: string): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson(url, body);
      if (!res.ok) return { success: false, error: data.error || fallback };
      return applySession(data) ? { success: true } : { success: false, error: 'Unexpected response from server' };
    } catch {
      return networkError;
    }
  };

  const checkEmail = useCallback(async (email: string) => {
    try {
      const { res, data } = await postJson('/api/auth/check-email', { email });
      if (!res.ok) return { error: data.error || 'Could not verify this email' };
      return { exists: !!data.exists, methods: Array.isArray(data.methods) ? data.methods : [] };
    } catch {
      return { error: networkError.error };
    }
  }, []);

  const login = (email: string, password: string) =>
    sessionCall('/api/auth/login', { email, password }, 'Incorrect email or password');

  // Sign-up is two steps: register() emails a 6-digit code, verifySignup() creates the account
  const register = async (email: string, password: string, name?: string): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson('/api/auth/register', { email, password, name });
      return res.ok ? { success: true } : { success: false, error: data.error || 'Could not start sign-up' };
    } catch {
      return networkError;
    }
  };

  const verifySignup = (email: string, code: string) =>
    sessionCall('/api/auth/register/verify', { email, code }, 'Could not verify the code');

  const loginWithGoogle = (credential: string) =>
    sessionCall('/api/auth/google', { credential }, 'Google sign-in failed. Please try again.');

  const simpleCall = async (url: string, body: unknown, fallback: string, method = 'POST'): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson(url, body, method);
      return res.ok ? { success: true } : { success: false, error: data.error || fallback };
    } catch {
      return networkError;
    }
  };

  const forgotPassword = (email: string) =>
    simpleCall('/api/auth/forgot-password', { email }, 'Could not send the reset email');

  const resendVerification = () => simpleCall('/api/auth/resend-verification', {}, 'Could not send the email');

  const resendSignupCode = (email: string) =>
    simpleCall('/api/auth/register/resend', { email }, 'Could not resend the code');

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    saveUserHint(null);
    setUser(null);
  }, []);

  const logoutEverywhere = async (): Promise<AuthResult> => {
    const result = await simpleCall('/api/auth/logout-all', {}, 'Could not sign out other devices');
    if (result.success) setUser(null);
    return result;
  };

  const deleteAccount = async (confirmation: string): Promise<AuthResult> => {
    const result = await simpleCall('/api/auth/me', { confirmation }, 'Could not delete your account', 'DELETE');
    if (result.success) setUser(null);
    return result;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthModalOpen,
        initialAuthTab,
        openAuthModal,
        closeAuthModal,
        checkEmail,
        loginWithGoogle,
        login,
        register,
        verifySignup,
        resendSignupCode,
        forgotPassword,
        resendVerification,
        logout,
        logoutEverywhere,
        deleteAccount,
        refreshUser,
        authHeaders: NO_HEADERS,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
