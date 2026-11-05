'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Settings,
  Columns,
  Sun,
  Moon,
  PanelLeft,
} from 'lucide-react';
import { useShortcut } from '@/hooks/useShortcut';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNewSession: () => void;
  onToggleArtifactPanel: () => void;
  onToggleSidebar: () => void;
  onOpenSettings: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = (props) => {
  // Mounted only while open, so the search and the highlighted row start fresh every time
  if (!props.isOpen) return null;
  return <PaletteDialog {...props} />;
};

const PaletteDialog: React.FC<CommandPaletteProps> = ({
  onClose,
  onNewSession,
  onToggleArtifactPanel,
  onToggleSidebar,
  onOpenSettings,
  theme,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const newChatKeys = useShortcut('Shift', 'O');
  const sidebarKeys = useShortcut('B');
  const canvasKeys = useShortcut('\\');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const actions = [
    {
      id: 'new-session',
      title: 'New Chat',
      subtitle: 'Start a fresh conversation',
      icon: Plus,
      shortcut: newChatKeys,
      run: onNewSession,
    },
    {
      id: 'toggle-theme',
      title: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      subtitle: 'Toggle interface color theme',
      icon: theme === 'dark' ? Sun : Moon,
      run: () => onToggleTheme?.(),
    },
    {
      id: 'toggle-sidebar',
      title: 'Toggle Sidebar',
      subtitle: 'Show or hide your chats',
      icon: PanelLeft,
      shortcut: sidebarKeys,
      run: onToggleSidebar,
    },
    {
      id: 'toggle-canvas',
      title: 'Toggle Canvas',
      subtitle: 'Show or hide long code and documents from this chat',
      icon: Columns,
      shortcut: canvasKeys,
      run: onToggleArtifactPanel,
    },
    {
      id: 'open-settings',
      title: 'Settings',
      subtitle: 'Theme, account, usage and memory',
      icon: Settings,
      run: onOpenSettings,
    },
  ];

  const q = query.toLowerCase();
  const filteredActions = actions.filter(
    (a) => a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q),
  );
  const active = Math.min(selected, Math.max(0, filteredActions.length - 1));

  const runAction = (action: (typeof actions)[number]) => {
    action.run();
    onClose();
  };

  // ↑ ↓ move through the list, Enter runs the highlighted command
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredActions.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((active + 1) % filteredActions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((active - 1 + filteredActions.length) % filteredActions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runAction(filteredActions[active]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-24 px-4 select-none animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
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
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Type a command or search..."
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden"
          />
          <kbd className="text-[10px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-gray-200 dark:border-zinc-700">
            ESC
          </kbd>
        </div>

        {/* Command List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-1" role="listbox" aria-label="Commands">
          {filteredActions.length > 0 ? (
            filteredActions.map((action, i) => {
              const Icon = action.icon;
              const isActive = i === active;
              return (
                <button
                  key={action.id}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => runAction(action)}
                  onMouseMove={() => setSelected(i)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left group transition-colors ${
                    isActive ? 'bg-gray-100 dark:bg-zinc-800/70' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 flex items-center justify-center transition-colors shrink-0 ${
                        isActive ? 'text-orange-600 dark:text-orange-400' : 'text-gray-500 dark:text-zinc-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-gray-900 dark:text-zinc-100">{action.title}</div>
                      <div className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">{action.subtitle}</div>
                    </div>
                  </div>

                  {action.shortcut && (
                    <kbd className="hidden sm:inline text-[10px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded border border-gray-200 dark:border-zinc-700">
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
        <div className="hidden sm:flex px-4 py-2.5 border-t border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/40 items-center justify-between text-[11px] text-gray-400 dark:text-zinc-500">
          <div className="flex items-center gap-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
          </div>
          <span>Ask Leo</span>
        </div>
      </div>
    </div>
  );
};
