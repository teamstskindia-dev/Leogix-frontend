'use client';

import React, { useRef, useState } from 'react';
import {
  Columns,
  SlidersHorizontal,
  Sun,
  Moon,
  PanelLeft,
  Plus,
  Bell,
} from 'lucide-react';
import { AppMode } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useShortcut } from '@/hooks/useShortcut';
import { useDismiss } from './home/ChipMenu';

interface HeaderBarProps {
  currentMode?: AppMode;
  isArtifactPanelOpen: boolean;
  onToggleArtifactPanel: () => void;
  hasArtifacts?: boolean;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onNewSession?: () => void;
  chatTitle?: string;
  // The home screen shows only the search box and notifications (phones: MobileHeader instead)
  isHome?: boolean;
  search?: React.ReactNode;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  currentMode = 'chat',
  isArtifactPanelOpen,
  onToggleArtifactPanel,
  hasArtifacts = false,
  onOpenSettings,
  theme = 'dark',
  onToggleTheme,
  isSidebarCollapsed,
  onToggleSidebar,
  onNewSession,
  chatTitle,
  isHome = false,
  search,
}) => {
  const { user, isLoading: isAuthLoading, openAuthModal } = useAuth();
  const newChatKeys = useShortcut('Shift', 'O');
  const sidebarKeys = useShortcut('B');

  return (
    <header className={`relative bg-leo-bg ${isHome ? 'hidden h-[81px] px-10 md:flex' : 'flex h-14 border-b border-leo-line px-3.5 sm:px-5'} items-center justify-between select-none z-20 shrink-0 transition-colors`}>
      {/* Left: Sidebar toggle, new chat, product name */}
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
        {/* The open sidebar has its own collapse button */}
        {onToggleSidebar && isSidebarCollapsed && (
          <button
            onClick={onToggleSidebar}
            title={`Open sidebar (${sidebarKeys})`}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        {/* Quick New Chat Button (visible when sidebar is collapsed) */}
        {isSidebarCollapsed && onNewSession && (
          <button
            onClick={onNewSession}
            title={`New Chat (${newChatKeys})`}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}

        {!isHome && (
        /* Product name; the AI models behind it are never shown */
        <div className="flex items-center gap-2 ml-1 min-w-0">
          {isSidebarCollapsed && (
            <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0">
              <img src="/logo-chart-transparent.png" alt="" className="w-full h-full object-contain" />
            </div>
          )}
          <span className="font-semibold text-base tracking-tight text-gray-900 dark:text-zinc-50 truncate shrink-0">Ask Leo</span>
          {/* The open chat's name, like Claude (wider screens only, phones keep the header short) */}
          {chatTitle && (
            <>
              <span className="hidden md:inline text-gray-300 dark:text-zinc-600">/</span>
              <span className="hidden md:inline text-sm text-gray-600 dark:text-zinc-400 truncate" title={chatTitle}>
                {chatTitle}
              </span>
            </>
          )}
        </div>
        )}
      </div>

      {/* Right: Actions, Theme Toggle, Artifacts Toggle */}
      <div className="flex items-center gap-0.5 sm:gap-2 md:gap-3 shrink-0">
        {search}
        <Notifications />
        {/* Artifacts Canvas Toggle */}
        {(currentMode === 'chat' || currentMode === 'code') && (
          <button
            onClick={onToggleArtifactPanel}
            title={isArtifactPanelOpen ? 'Hide Artifacts Canvas' : 'Show Artifacts Canvas'}
            // Only shown once the chat has something to open in the canvas (an empty canvas helps nobody)
            className={`${hasArtifacts || isArtifactPanelOpen ? 'flex' : 'hidden'} items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
              isArtifactPanelOpen
                ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-semibold'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 border border-transparent'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Canvas</span>
            {hasArtifacts && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#F75831]" />
            )}
          </button>
        )}

        {/* Clean Theme Toggle Button (Light / Dark) */}
        {!isHome && onToggleTheme && (
          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hidden sm:inline-flex p-2 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-700" />
            )}
          </button>
        )}

        {/* Settings Button */}
        {!isHome && (
        <button
          onClick={onOpenSettings}
          title="Settings"
          className="p-2 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        )}

        {/* Guest: ChatGPT-style Log in / Sign up buttons */}
        {!isAuthLoading && !user && (
          <div className="flex items-center gap-1.5 ml-1">
            <button
              onClick={() => openAuthModal('login')}
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition-opacity"
            >
              Log in
            </button>
            <button
              onClick={() => openAuthModal('register')}
              className="hidden lg:inline-flex whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Sign up for free
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

/** The bell. There are no notifications to load yet (no backend for them), and it says so. */
export const Notifications: React.FC = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-[14px] text-leo-text transition-colors hover:border-leo-dim hover:bg-leo-text/5 md:h-[42px] md:w-[42px] md:border md:border-leo-line md:bg-leo-card"
      >
        <Bell className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div className="leo-pop absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-leo-line bg-leo-card p-4 text-sm text-leo-muted shadow-2xl shadow-black/40">
          Notifications aren&apos;t available yet.
        </div>
      )}
    </div>
  );
};
