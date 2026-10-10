'use client';

import React, { useState } from 'react';
import {
  X,
  Shield,
  Sun,
  Moon,
  Monitor,
  Cpu,
  Database,
  Sliders,
  Server,
  Cloud,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme = 'dark',
  onToggleTheme,
}) => {
  const { user, logout, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'inference'>('general');
  const [temperature, setTemperature] = useState(0.2);
  const [maxTokens, setMaxTokens] = useState(4096);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 select-none animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#1e1e22] border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200/80 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 shadow-xs">
              <img src="/logo-chart-transparent.png" alt="Leogix" className="w-full h-full object-contain" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
                Leogix Settings
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Customize workspace appearance, model inference, and keys.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center px-6 border-b border-gray-200/80 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 text-xs">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-3 px-3 border-b-2 font-medium transition-colors ${
              activeTab === 'general'
                ? 'border-orange-600 dark:border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
            }`}
          >
            Appearance & General
          </button>
          <button
            onClick={() => setActiveTab('inference')}
            className={`py-3 px-3 border-b-2 font-medium transition-colors ${
              activeTab === 'inference'
                ? 'border-orange-600 dark:border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
            }`}
          >
            Model & Inference
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {activeTab === 'general' && (
            <div className="space-y-5">
              {/* Appearance / Theme Choice */}
              <div>
                <label className="text-xs font-semibold text-gray-900 dark:text-zinc-100 block mb-2">
                  Theme Appearance
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      if (theme !== 'light' && onToggleTheme) onToggleTheme();
                    }}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                      theme === 'light'
                        ? 'border-orange-500 bg-orange-500/5 ring-1 ring-orange-500'
                        : 'border-gray-200 dark:border-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                      <Sun className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-zinc-100">Light Mode</div>
                      <div className="text-[11px] text-gray-500 dark:text-zinc-400">Clean, bright, crisp</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (theme !== 'dark' && onToggleTheme) onToggleTheme();
                    }}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                      theme === 'dark'
                        ? 'border-orange-500 bg-orange-500/5 ring-1 ring-orange-500'
                        : 'border-gray-200 dark:border-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-zinc-800 text-zinc-100 flex items-center justify-center shrink-0">
                      <Moon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-zinc-100">Dark Mode</div>
                      <div className="text-[11px] text-gray-500 dark:text-zinc-400">Sleek, deep contrast</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Workspace & Account info */}
              <div className="pt-3 border-t border-gray-200 dark:border-zinc-800 space-y-3">
                <div className="flex justify-between items-center py-1">
                  <div>
                    <div className="font-medium text-gray-900 dark:text-zinc-100">
                      {user ? user.name || user.email : 'Guest Workspace'}
                    </div>
                    <div className="text-gray-500 dark:text-zinc-400 text-[11px]">
                      {user ? user.email : 'Local session (Sign in to sync with cloud)'}
                    </div>
                  </div>
                  {user ? (
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-semibold text-[11px]">
                        {user.plan === 'pro' ? '⚡ Pro Member' : 'Cloud Member'}
                      </span>
                      <button
                        onClick={logout}
                        className="px-2.5 py-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-[11px] font-medium transition-colors"
                      >
                        Sign Out
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        onClose();
                        openAuthModal('login');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-[11px] font-medium transition-all shadow-xs"
                    >
                      Log In
                    </button>
                  )}
                </div>

                <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <Database className="w-3.5 h-3.5 text-orange-500" />
                    <span>Cloud Storage & Sync</span>
                  </div>
                  <span className="text-orange-600 dark:text-orange-400 font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Connected
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'inference' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1 text-xs">
                  <span className="text-gray-600 dark:text-zinc-400">Sampling Temperature</span>
                  <span className="font-mono font-medium text-gray-900 dark:text-zinc-100">{temperature}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-orange-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-gray-400 dark:text-zinc-500 mt-1">
                  <span>Deterministic (0.0)</span>
                  <span>Creative (1.0)</span>
                </div>
              </div>

              <div className="pt-2">
                <div className="flex justify-between mb-1 text-xs">
                  <span className="text-gray-600 dark:text-zinc-400">Max Completion Tokens</span>
                  <span className="font-mono font-medium text-gray-900 dark:text-zinc-100">{maxTokens}</span>
                </div>
                <input
                  type="range"
                  min="512"
                  max="8192"
                  step="512"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                  className="w-full accent-orange-600 cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-gray-900 dark:text-zinc-100 font-medium">
                    Extended Reasoning Traces
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-400">
                    Include chain-of-thought analysis for complex queries.
                  </div>
                </div>
                <input
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 accent-orange-600 rounded"
                />
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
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

