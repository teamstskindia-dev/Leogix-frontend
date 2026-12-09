'use client';

import React, { useEffect, useState } from 'react';
import { X, Sun, Moon, CheckCircle2, AlertCircle, LogOut, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useUsage } from '@/hooks/useUsage';
import { MemoryPanel } from './MemoryPanel';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onUpgrade?: () => void;
}

type Tab = 'general' | 'account' | 'memory';

const sectionTitle = 'text-xs font-semibold text-gray-900 dark:text-zinc-100 block mb-2';
const row = 'flex items-center justify-between gap-3 py-2';
const smallBtn =
  'px-3 py-1.5 rounded-lg text-[11px] font-medium border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50';

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, theme = 'dark', onToggleTheme, onUpgrade }) => {
  const { user, logout, logoutEverywhere, deleteAccount, resendVerification, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('general');
  const { usage, refresh: refreshUsage } = useUsage();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    if (isOpen) void refreshUsage();
  }, [isOpen, refreshUsage]);

  if (!isOpen) return null;

  const run = async (key: string, fn: () => Promise<{ success: boolean; error?: string }>, ok: string) => {
    setBusy(key);
    setNotice('');
    const res = await fn();
    setBusy(null);
    setNotice(res.success ? ok : res.error || 'Something went wrong');
    return res.success;
  };

  const tabBtn = (tab: Tab, label: string) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`py-3 px-3 border-b-2 font-medium transition-colors ${
        activeTab === tab
          ? 'border-orange-600 dark:border-orange-500 text-orange-600 dark:text-orange-400'
          : 'border-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
      }`}
    >
      {label}
    </button>
  );

  const daily = usage?.daily;
  const isPro = user?.plan === 'pro' && (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date());
  const usedPct = daily?.limit ? Math.min(100, Math.round((daily.used / daily.limit) * 100)) : 0;
  const resets = usage?.resetsAt
    ? new Date(usage.resetsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 select-none animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-xl bg-white dark:bg-[#1e1e22] border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/80 dark:border-zinc-800">
          <h2 id="settings-title" className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
            Settings
          </h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center px-6 border-b border-gray-200/80 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 text-xs">
          {tabBtn('general', 'General')}
          {tabBtn('account', 'Account & usage')}
          {user && tabBtn('memory', 'Memory')}
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-xs select-text">
          {activeTab === 'general' && (
            <div>
              <label className={sectionTitle}>Theme</label>
              <div className="grid grid-cols-2 gap-3">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => theme !== t && onToggleTheme?.()}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                      theme === t
                        ? 'border-orange-500 bg-orange-500/5 ring-1 ring-orange-500'
                        : 'border-gray-200 dark:border-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        t === 'light' ? 'bg-amber-100 text-amber-600' : 'bg-zinc-800 text-zinc-100'
                      }`}
                    >
                      {t === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </div>
                    <div className="font-semibold text-gray-900 dark:text-zinc-100">{t === 'light' ? 'Light' : 'Dark'}</div>
                  </button>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-gray-200 dark:border-zinc-800 text-[11px] text-gray-500 dark:text-zinc-400 flex gap-4">
                <a href="/terms" target="_blank" className="hover:underline">
                  Terms of Use
                </a>
                <a href="/privacy" target="_blank" className="hover:underline">
                  Privacy Policy
                </a>
              </div>
            </div>
          )}

          {activeTab === 'memory' && user && <MemoryPanel />}

          {activeTab === 'account' && (
            <div className="space-y-6">
              {/* Profile */}
              <div>
                <label className={sectionTitle}>Account</label>
                {user ? (
                  <>
                    <div className={row}>
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900 dark:text-zinc-100 truncate">{user.name || user.email}</div>
                        <div className="text-gray-500 dark:text-zinc-400 text-[11px] truncate">{user.email}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-semibold text-[11px] shrink-0">
                        {isPro ? 'Pro' : 'Free'}
                      </span>
                    </div>
                    <div className={row}>
                      <span className="text-gray-600 dark:text-zinc-300">
                        {isPro
                          ? user.planExpiresAt
                            ? `Pro until ${new Date(user.planExpiresAt).toLocaleDateString()}`
                            : 'Pro (no expiry)'
                          : 'Free plan'}
                      </span>
                      {/* {onUpgrade && (
                        <button
                          className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-orange-600 hover:bg-orange-700 text-white"
                          onClick={() => {
                            onClose();
                            onUpgrade();
                          }}
                        >
                          {isPro ? 'Renew / extend' : 'Upgrade to Pro'}
                        </button>
                      )} */}
                    </div>
                    <div className={row}>
                      {user.emailVerified ? (
                        <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Email verified
                        </span>
                      ) : (
                        <>
                          <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-3.5 h-3.5" /> Email not verified
                          </span>
                          <button
                            className={smallBtn}
                            disabled={busy === 'verify'}
                            onClick={() => run('verify', resendVerification, `Verification email sent to ${user.email}.`)}
                          >
                            Send verification email
                          </button>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className={row}>
                    <span className="text-gray-500 dark:text-zinc-400">You&apos;re using Ask Leo as a guest. Chats aren&apos;t saved.</span>
                    <button
                      onClick={() => {
                        onClose();
                        openAuthModal('login');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-[11px] font-medium shrink-0"
                    >
                      Log in
                    </button>
                  </div>
                )}
              </div>

              {/* Usage */}
              <div>
                <label className={sectionTitle}>Today&apos;s usage</label>
                {!usage ? (
                  <div className="space-y-2 animate-pulse" aria-busy="true" aria-label="Loading usage">
                    <div className="flex justify-between">
                      <div className="h-3 w-28 rounded bg-gray-100 dark:bg-zinc-800" />
                      <div className="h-3 w-20 rounded bg-gray-100 dark:bg-zinc-800" />
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-zinc-800" />
                  </div>
                ) : daily?.limit ? (
                  <>
                    <div className="flex justify-between text-gray-600 dark:text-zinc-300 mb-1.5">
                      <span>
                        {daily.used} of {daily.limit} messages
                      </span>
                      {resets && <span className="text-gray-400 dark:text-zinc-500">Resets at {resets}</span>}
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${usedPct >= 90 ? 'bg-rose-500' : 'bg-orange-500'}`}
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="text-gray-600 dark:text-zinc-300">{daily?.used ?? 0} messages today · no daily limit</div>
                )}
                {usage?.monthly && (
                  <div className="mt-3 text-gray-600 dark:text-zinc-300">
                    Premium allowance this month: ${usage.monthly.spentUsd.toFixed(2)} of ${usage.monthly.budgetUsd.toFixed(2)}
                  </div>
                )}
              </div>

              {/* Sessions & danger zone */}
              {user && (
                <div className="space-y-1 pt-4 border-t border-gray-200 dark:border-zinc-800">
                  <div className={row}>
                    <span className="text-gray-600 dark:text-zinc-300">Sign out of this device</span>
                    <button className={smallBtn} onClick={() => logout().then(onClose)}>
                      <span className="flex items-center gap-1.5">
                        <LogOut className="w-3 h-3" /> Log out
                      </span>
                    </button>
                  </div>
                  <div className={row}>
                    <span className="text-gray-600 dark:text-zinc-300">Sign out everywhere (all devices)</span>
                    <button
                      className={smallBtn}
                      disabled={busy === 'all'}
                      onClick={async () => {
                        if (await run('all', logoutEverywhere, 'Signed out of all devices.')) onClose();
                      }}
                    >
                      Log out all
                    </button>
                  </div>
                  <div className={row}>
                    <span className="text-rose-600 dark:text-rose-400">Delete account and all chats</span>
                    <button
                      className="px-3 py-1.5 rounded-lg text-[11px] font-medium border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      onClick={() => setShowDelete(!showDelete)}
                    >
                      <span className="flex items-center gap-1.5">
                        <Trash2 className="w-3 h-3" /> Delete
                      </span>
                    </button>
                  </div>
                  {showDelete && (
                    <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
                      <p className="text-rose-700 dark:text-rose-300">
                        This permanently deletes your account and every conversation. It can&apos;t be undone. Type{' '}
                        <strong>DELETE</strong> to confirm.
                      </p>
                      <div className="flex gap-2">
                        <input
                          value={confirmDelete}
                          onChange={(e) => setConfirmDelete(e.target.value)}
                          placeholder="DELETE"
                          aria-label="Type DELETE to confirm"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-white dark:bg-zinc-900 text-xs"
                        />
                        <button
                          disabled={confirmDelete !== 'DELETE' || busy === 'delete'}
                          onClick={async () => {
                            if (await run('delete', () => deleteAccount('DELETE'), 'Your account was deleted.')) onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold disabled:opacity-40"
                        >
                          Delete forever
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {notice && (
                <div role="status" className="p-2.5 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200">
                  {notice}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold hover:opacity-90 transition-all shadow-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
