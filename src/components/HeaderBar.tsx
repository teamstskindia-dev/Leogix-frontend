'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  Columns,
  Share2,
  Zap,
  Check,
  Sparkles,
  SlidersHorizontal,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeft,
  Plus,
} from 'lucide-react';
import { AIModel, AppMode } from '@/types';
import { AI_MODELS } from '@/data/mockData';
import { useAuth } from '@/context/AuthContext';

interface HeaderBarProps {
  currentMode?: AppMode;
  selectedModel: AIModel;
  onSelectModel: (model: AIModel) => void;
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
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  currentMode = 'chat',
  selectedModel,
  onSelectModel,
  isArtifactPanelOpen,
  onToggleArtifactPanel,
  hasArtifacts = false,
  onOpenCommandPalette,
  onOpenSettings,
  theme = 'dark',
  onToggleTheme,
  isSidebarCollapsed,
  onToggleSidebar,
  onNewSession,
}) => {
  const { user, isLoading: isAuthLoading, openAuthModal } = useAuth();
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const handleShare = () => {
    setCopiedShare(true);
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
    }
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const getModeTitle = (mode: AppMode) => {
    switch (mode) {
      case 'chat':
        return 'Chat';
      case 'code':
        return 'Code & Canvas';
    }
  };

  return (
    <header className="h-14 bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-md border-b border-gray-200/80 dark:border-zinc-800/80 px-3.5 sm:px-5 flex items-center justify-between select-none z-20 shrink-0 transition-colors">
      {/* Left: Sidebar toggle + Model Selector */}
      <div className="flex items-center gap-2.5">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            title={isSidebarCollapsed ? 'Open sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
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
            title="New Chat (⌘N)"
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}

        {/* Brand Logo & Name (visible when sidebar collapsed or mobile) */}
        {isSidebarCollapsed && (
          <div className="flex items-center gap-2 ml-1 mr-1.5">
            <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0">
              <img src="/logo-chart-transparent.png" alt="Leogix" className="w-full h-full object-contain" />
            </div>
            <span className="font-bold text-sm tracking-tight text-gray-900 dark:text-zinc-50 hidden sm:inline-block">
              Leogix
            </span>
            <div className="h-4 w-px bg-gray-200 dark:bg-zinc-800 hidden sm:block ml-1" />
          </div>
        )}

        {/* Clean Model Selector Dropdown (ChatGPT & Claude style) */}
        <div className="relative">
          <button
            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800/80 text-gray-900 dark:text-zinc-100 text-sm font-medium transition-all group border border-transparent hover:border-gray-200 dark:hover:border-zinc-700/60"
          >
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight text-gray-900 dark:text-zinc-50 text-base">
                {selectedModel.name}
              </span>
              {selectedModel.badge && (
                <span className="hidden md:inline-flex text-xs font-normal px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 font-sans">
                  {selectedModel.badge}
                </span>
              )}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 dark:text-zinc-400 group-hover:text-gray-700 dark:group-hover:text-zinc-200 transition-transform duration-150" />
          </button>

          {isModelDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsModelDropdownOpen(false)}
              />
              <div className="absolute left-0 top-full mt-1.5 w-76 bg-white dark:bg-[#1f1f23] border border-gray-200 dark:border-zinc-700/80 rounded-2xl shadow-xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 text-[11px] font-medium text-gray-500 dark:text-zinc-400 border-b border-gray-100 dark:border-zinc-800/80 mb-1">
                  Choose AI Model
                </div>

                <div className="space-y-1">
                  {AI_MODELS.map((model) => {
                    const isSelected = selectedModel.id === model.id;
                    return (
                      <button
                        key={model.id}
                        onClick={() => {
                          onSelectModel(model);
                          setIsModelDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all ${
                          isSelected
                            ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300 font-medium'
                            : 'text-gray-700 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold">{model.name}</span>
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5">
                            <span>{model.provider}</span>
                            <span>·</span>
                            <span>{model.contextWindow} context</span>
                          </div>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions, Theme Toggle, Artifacts Toggle */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Artifacts Canvas Toggle */}
        {(currentMode === 'chat' || currentMode === 'code') && (
          <button
            onClick={onToggleArtifactPanel}
            title={isArtifactPanelOpen ? 'Hide Artifacts Canvas' : 'Show Artifacts Canvas'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
              isArtifactPanelOpen
                ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 font-semibold'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 border border-transparent'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Canvas</span>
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
            className="p-2 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-700" />
            )}
          </button>
        )}

        {/* Share Button */}
        <button
          onClick={handleShare}
          title="Share conversation"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800/70 text-xs font-medium transition-colors"
        >
          {copiedShare ? (
            <>
              <Check className="w-3.5 h-3.5 text-orange-500" />
              <span className="hidden sm:inline text-orange-600 dark:text-orange-400 text-xs font-medium">Copied</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
            </>
          )}
        </button>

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
              className="hidden sm:inline-flex px-3 py-1.5 rounded-full text-xs font-semibold border border-gray-300 dark:border-zinc-700 text-gray-900 dark:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Sign up for free
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

