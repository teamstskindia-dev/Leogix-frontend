'use client';

import React from 'react';
import {
  Columns,
  SlidersHorizontal,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeft,
  Plus,
} from 'lucide-react';
import { AppMode } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useShortcut } from '@/hooks/useShortcut';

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
}) => {
  const { user, isLoading: isAuthLoading, openAuthModal } = useAuth();
  const newChatKeys = useShortcut('Shift', 'O');
  const sidebarKeys = useShortcut('B');

  return (
    <header className="h-14 bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-md border-b border-gray-200/80 dark:border-zinc-800/80 px-3.5 sm:px-5 flex items-center justify-between select-none z-20 shrink-0 transition-colors">
      {/* Left: Sidebar toggle, new chat, product name */}
      <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            title={`${isSidebarCollapsed ? 'Open' : 'Collapse'} sidebar (${sidebarKeys})`}
            className="p-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            {isSidebarCollapsed ? (
              <PanelLeft className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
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

        {/* Product name; the AI models behind it are never shown */}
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
      </div>

      {/* Right: Actions, Theme Toggle, Artifacts Toggle */}
      <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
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
        {onToggleTheme && (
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
        <button
          onClick={onOpenSettings}
          title="Settings"
          className="p-2 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>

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
