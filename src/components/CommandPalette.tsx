'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  MessageSquare,
  Code2,
  Plus,
  Settings,
  Columns,
  Sun,
  Moon,
} from 'lucide-react';
import { AIModel, AppMode } from '@/types';
import { AI_MODELS } from '@/data/mockData';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMode: (mode: AppMode) => void;
  onNewSession: () => void;
  onToggleArtifactPanel: () => void;
  onOpenSettings: () => void;
  onSelectModel: (model: AIModel) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectMode,
  onNewSession,
  onToggleArtifactPanel,
  onOpenSettings,
  onSelectModel,
  theme,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    {
      id: 'new-session',
      title: 'New Chat',
      subtitle: 'Start a fresh conversation',
      icon: Plus,
      shortcut: '⌘N',
      run: () => {
        onNewSession();
        onClose();
      },
    },
    {
      id: 'toggle-theme',
      title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      subtitle: 'Toggle interface color theme',
      icon: theme === 'dark' ? Sun : Moon,
      run: () => {
        onToggleTheme?.();
        onClose();
      },
    },
    {
      id: 'mode-chat',
      title: 'Switch to Chat',
      subtitle: 'Conversational reasoning and writing',
      icon: MessageSquare,
      run: () => {
        onSelectMode('chat');
        onClose();
      },
    },
    {
      id: 'mode-code',
      title: 'Switch to Code & Canvas',
      subtitle: 'Interactive code canvas and workspace',
      icon: Code2,
      run: () => {
        onSelectMode?.('code');
        onClose();
      },
    },
    {
      id: 'toggle-canvas',
      title: 'Toggle Artifacts Canvas',
      subtitle: 'Show or hide side-by-side code canvas',
      icon: Columns,
      shortcut: '⌘\\',
      run: () => {
        onToggleArtifactPanel();
        onClose();
      },
    },
    {
      id: 'open-settings',
      title: 'Settings',
      subtitle: 'Manage theme, models, and preferences',
      icon: Settings,
      run: () => {
        onOpenSettings();
        onClose();
      },
    },
  ];

  const filteredActions = actions.filter((a) =>
    a.title.toLowerCase().includes(query.toLowerCase()) ||
    a.subtitle.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-24 px-4 select-none animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#1e1e22] border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col transition-colors"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3 border-b border-gray-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-gray-400 dark:text-zinc-500 mr-3" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search..."
            className="w-full bg-transparent text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden"
          />
          <kbd className="text-[10px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-gray-200 dark:border-zinc-700">
            ESC
          </kbd>
        </div>

        {/* Command List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {filteredActions.length > 0 ? (
            filteredActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  onClick={action.run}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left hover:bg-gray-100 dark:hover:bg-zinc-800/70 group transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-500 dark:text-zinc-400 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-gray-900 dark:text-zinc-100">{action.title}</div>
                      <div className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">{action.subtitle}</div>
                    </div>
                  </div>

                  {action.shortcut && (
                    <kbd className="text-[10px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded border border-gray-200 dark:border-zinc-700">
                      {action.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          ) : (
            <div className="py-8 text-center text-xs text-gray-400 dark:text-zinc-500">
              No commands matching &ldquo;{query}&rdquo;
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 border-t border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 flex items-center justify-between text-[11px] text-gray-400 dark:text-zinc-500">
          <div className="flex items-center gap-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
          </div>
          <span>Leogix Studio</span>
        </div>
      </div>
    </div>
  );
};

