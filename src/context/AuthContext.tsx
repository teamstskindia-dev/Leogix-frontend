'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl?: string | null;
  role: string;
  plan: 'free' | 'pro' | string;
  createdAt?: string;
}

type AuthResult = { success: boolean; error?: string };

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  initialAuthTab: 'login' | 'register';
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  checkEmail: (email: string) => Promise<{ exists?: boolean; methods?: string[]; error?: string }>;
  loginWithGoogle: (credential: string) => Promise<AuthResult>;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (email: string, password: string, name?: string) => Promise<AuthResult>;
  logout: () => void;
  authHeaders: Record<string, string>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'leogix_auth_token';

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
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

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {}
    setToken(null);
    setUser(null);
  }, []);

  // Verify stored token on initial mount
  useEffect(() => {
    const verifyToken = async () => {
      let storedToken: string | null = null;
      try {
        storedToken = localStorage.getItem(TOKEN_KEY);
      } catch {}

      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${storedToken}` },
        });

        if (res.ok) {
          const data = await res.json();
          // Backend responds with { user: {...} }
          setUser(data.user);
          setToken(storedToken);
        } else if (res.status === 401 || res.status === 404) {
          // Token expired / invalid / user deleted
          logout();
        } else {
          // Server hiccup: keep the token, try again on next load
          setToken(storedToken);
        }
      } catch (err) {
        console.error('Auth verification error:', err);
        setToken(storedToken);
      } finally {
        setIsLoading(false);
      }
    };

    verifyToken();
  }, [logout]);

  const applySession = (data: { accessToken?: string; token?: string; user?: AuthUser }) => {
    const receivedToken = data.accessToken || data.token;
    if (!receivedToken || !data.user) return false;
    try {
      localStorage.setItem(TOKEN_KEY, receivedToken);
    } catch {}
    setToken(receivedToken);
    setUser(data.user);
    setIsAuthModalOpen(false);
    return true;
  };

  const checkEmail = useCallback(async (email: string) => {
    try {
      const { res, data } = await postJson('/api/auth/check-email', { email });
      if (!res.ok) return { error: data.error || 'Could not verify this email' };
      return { exists: !!data.exists, methods: Array.isArray(data.methods) ? data.methods : [] };
    } catch {
      return { error: 'Network error. Please check your connection.' };
    }
  }, []);

  const login = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson('/api/auth/login', { email, password });
      if (!res.ok) return { success: false, error: data.error || 'Incorrect email or password' };
      return applySession(data)
        ? { success: true }
        : { success: false, error: 'Unexpected response from server' };
    } catch {
      return { success: false, error: 'Network error. Please check your connection.' };
    }
  };

  const loginWithGoogle = async (credential: string): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson('/api/auth/google', { credential });
      if (!res.ok) return { success: false, error: data.error || 'Google sign-in failed. Please try again.' };
      return applySession(data)
        ? { success: true }
        : { success: false, error: 'Unexpected response from server' };
    } catch {
      return { success: false, error: 'Network error. Please check your connection.' };
    }
  };

  const register = async (email: string, password: string, name?: string): Promise<AuthResult> => {
    try {
      const { res, data } = await postJson('/api/auth/register', { email, password, name });
      if (!res.ok) return { success: false, error: data.error || 'Could not create your account' };
      return applySession(data)
        ? { success: true }
        : { success: false, error: 'Unexpected response from server' };
    } catch {
      return { success: false, error: 'Network error. Please check your connection.' };
    }
  };

  // Stable object so effects that depend on it don't re-run on every render
  const authHeaders = useMemo<Record<string, string>>(
    () => (token ? { Authorization: `Bearer ${token}` } : ({} as Record<string, string>)),
    [token],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthModalOpen,
        initialAuthTab,
        openAuthModal,
        closeAuthModal,
        checkEmail,
        loginWithGoogle,
        login,
        register,
        logout,
        authHeaders,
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
