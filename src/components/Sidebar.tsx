'use client';

import React, { useState } from 'react';
import {
  MessageSquare,
  Code2,
  Plus,
  Search,
  Settings,
  Trash2,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeft,
  ChevronDown,
  Sparkles,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AppMode, DATE_GROUPS, Session, Workspace } from '@/types';
import { WORKSPACES } from '@/data/mockData';
import { useAuth } from '@/context/AuthContext';

interface SidebarProps {
  currentMode?: AppMode;
  onSelectMode?: (mode: AppMode) => void;
  sessions: Session[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onOpenSettings: () => void;
  onOpenCommandPalette: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentMode = 'chat',
  onSelectMode,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  isCollapsed,
  onToggleCollapse,
  onOpenSettings,
  onOpenCommandPalette,
  theme = 'dark',
  onToggleTheme,
}) => {
  const { user, logout, openAuthModal } = useAuth();
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>(WORKSPACES[0]);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groupedSessions = DATE_GROUPS.map((group) => ({
    group,
    items: filteredSessions.filter((s) => s.dateGroup === group),
  })).filter((g) => g.items.length > 0);

  return (
    <aside
      className={`relative h-full flex flex-col bg-gray-50/95 dark:bg-[#121215] border-r border-gray-200/80 dark:border-zinc-800/80 transition-all duration-200 select-none z-30 shrink-0 ${
        isCollapsed ? 'w-16' : 'w-64 sm:w-68'
      }`}
    >
      {/* Top Header: Logo / Workspace Switcher & Collapse */}
      <div className="p-3 border-b border-gray-200/60 dark:border-zinc-800/60 flex items-center justify-between">
        {isCollapsed ? (
          <button
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="w-10 h-10 mx-auto rounded-xl bg-white dark:bg-zinc-800/80 p-1.5 flex items-center justify-center border border-gray-200 dark:border-zinc-700/60 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors shadow-xs"
          >
            <img src="/logo-chart-transparent.png" alt="Leogix" className="w-full h-full object-contain" />
          </button>
        ) : (
          <div className="w-full flex items-center justify-between">
            {/* Minimal Brand & Workspace Selector */}
            <div className="relative flex-1 mr-2">
              <button
                onClick={() => setIsWorkspaceMenuOpen(!isWorkspaceMenuOpen)}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 shadow-xs">
                    <img src="/logo-chart-transparent.png" alt="Leogix" className="w-full h-full object-contain" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-gray-900 dark:text-zinc-100 tracking-tight">
                        Leogix
                      </span>
                      <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-orange-100 dark:bg-orange-950/80 text-orange-600 dark:text-orange-400">
                        AI
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-500 dark:text-zinc-400 truncate">
                      {activeWorkspace.name}
                    </div>
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 dark:text-zinc-500 group-hover:text-gray-700 dark:group-hover:text-zinc-300 transition-colors shrink-0" />
              </button>

              {/* Workspace Switcher dropdown */}
              {isWorkspaceMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsWorkspaceMenuOpen(false)}
                  />
                  <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#1f1f23] border border-gray-200 dark:border-zinc-700/80 rounded-xl shadow-xl p-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="text-[10px] uppercase font-semibold text-gray-400 dark:text-zinc-500 px-2 py-1">
                      Workspaces
                    </div>
                    {WORKSPACES.map((ws) => (
                      <button
                        key={ws.id}
                        onClick={() => {
                          setActiveWorkspace(ws);
                          setIsWorkspaceMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                          activeWorkspace.id === ws.id
                            ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 font-medium'
                            : 'text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <span className="truncate">{ws.name}</span>
                        <span className="text-[10px] text-gray-400 dark:text-zinc-500 font-mono">
                          {ws.tier}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Collapse toggle */}
            <button
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              className="p-1.5 text-gray-400 hover:text-gray-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 rounded-lg transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Primary Action: Clean "+ New Chat" Button */}
      <div className="p-3">
        {isCollapsed ? (
          <button
            onClick={onNewSession}
            title="New Chat"
            className="w-10 h-10 mx-auto rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition-all flex items-center justify-center shadow-xs"
          >
            <Plus className="w-4 h-4" />
          </button>
        ) : (
          <div className="space-y-2">
            <button
              onClick={onNewSession}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-800/70 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200/90 dark:border-zinc-700/60 text-gray-900 dark:text-zinc-100 text-sm font-medium transition-all shadow-xs group"
            >
              <span className="flex items-center gap-2.5">
                <Plus className="w-4 h-4 text-orange-600 dark:text-orange-400 group-hover:scale-110 transition-transform" />
                <span>New Chat</span>
              </span>
              <kbd className="text-[11px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-900/60 px-1.5 py-0.5 rounded border border-gray-200 dark:border-zinc-800">
                ⌘N
              </kbd>
            </button>

            {/* Quick Filter Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history..."
                className="w-full bg-white dark:bg-zinc-900/40 border border-gray-200/80 dark:border-zinc-800 focus:border-orange-500 dark:focus:border-orange-500 rounded-xl px-2.5 py-1.5 pl-8 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden transition-colors"
              />
            </div>
          </div>
        )}
      </div>


      {/* Session History List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 min-h-0">
        {!isCollapsed ? (
          <div className="space-y-4">
            {!user && (
              // Guests can chat, but history is an account feature (same as ChatGPT)
              <div className="mx-1 mt-1 p-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40">
                <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
                  Save your chat history
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
                  Log in to keep your conversations and continue them on any device.
                </p>
                <button
                  onClick={() => openAuthModal('login')}
                  className="mt-2.5 w-full py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition-opacity"
                >
                  Log in
                </button>
              </div>
            )}

            {groupedSessions.map(({ group, items }) => (
              <div key={group}>
                <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 px-2.5 mb-1.5">
                  {group}
                </div>
                <div className="space-y-0.5">
                  {items.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      isActive={activeSessionId === session.id}
                      onSelect={() => onSelectSession(session.id)}
                      onDelete={() => onDeleteSession(session.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5 flex flex-col items-center">
            {sessions.slice(0, 6).map((session) => (
              <button
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                title={session.title}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors text-xs font-semibold ${
                  activeSessionId === session.id
                    ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 font-bold'
                    : 'text-gray-500 dark:text-zinc-400 hover:bg-gray-200/50 dark:hover:bg-zinc-800/50 hover:text-gray-900 dark:hover:text-zinc-200'
                }`}
              >
                {session.title.substring(0, 1).toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Profile & Theme / Settings Switcher */}
      <div className="p-3 border-t border-gray-200/70 dark:border-zinc-800/70 bg-white/40 dark:bg-zinc-900/40">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            {user ? (
              <button
                onClick={logout}
                title={`Signed in as ${user.name || user.email} (Click to log out)`}
                className="w-9 h-9 rounded-xl bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-500 dark:hover:text-white flex items-center justify-center transition-colors text-xs font-semibold shadow-xs"
              >
                {(user.name || user.email || 'A').slice(0, 2).toUpperCase()}
              </button>
            ) : (
              <button
                onClick={() => openAuthModal('login')}
                title="Log in"
                className="w-9 h-9 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 flex items-center justify-center transition-all shadow-xs"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}

            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="w-9 h-9 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/50 dark:hover:bg-zinc-800/50 flex items-center justify-center transition-colors"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-zinc-700" />
                )}
              </button>
            )}
            <button
              onClick={onOpenSettings}
              title="Settings"
              className="w-9 h-9 rounded-xl text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/50 dark:hover:bg-zinc-800/50 flex items-center justify-center transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {user ? (
              <div className="flex items-center justify-between p-1">
                {/* User Profile (ChatGPT Style) */}
                <div className="flex items-center gap-2.5 text-left min-w-0 pr-1">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900 flex items-center justify-center text-xs font-semibold shrink-0 shadow-xs">
                    {(user.name || user.email || 'A').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="truncate">
                    <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100 truncate">
                      {user.name || user.email.split('@')[0]}
                    </div>
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate flex items-center gap-1.5">
                      {user.role === 'admin' ? (
                        <span className="px-1.5 py-0.2 rounded bg-orange-100 dark:bg-orange-950/80 text-orange-600 dark:text-orange-400 font-semibold text-[10px]">
                          Admin
                        </span>
                      ) : (
                        <span>{user.email}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions: Log out, Theme, Settings */}
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={logout}
                    title="Log out"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-500 dark:text-zinc-500 dark:hover:text-rose-400 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                  {onToggleTheme && (
                    <button
                      onClick={onToggleTheme}
                      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                      className="p-1.5 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      {theme === 'dark' ? (
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-zinc-700" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={onOpenSettings}
                    title="Settings"
                    className="p-1.5 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openAuthModal('login')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 rounded-xl text-xs font-semibold transition-all shadow-xs"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Log in</span>
                  </button>
                  <button
                    onClick={() => openAuthModal('register')}
                    className="flex-1 py-2 px-3 bg-transparent hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 rounded-xl text-xs font-medium transition-all"
                  >
                    Sign up
                  </button>
                </div>
                <div className="flex items-center justify-end px-1 pt-0.5">
                  <div className="flex items-center gap-1">
                    {onToggleTheme && (
                      <button
                        onClick={onToggleTheme}
                        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        className="p-1 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                      >
                        {theme === 'dark' ? (
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-zinc-700" />
                        )}
                      </button>
                    )}
                    <button
                      onClick={onOpenSettings}
                      title="Settings"
                      className="p-1 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

interface SessionRowProps {
  session: Session;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

const SessionRow: React.FC<SessionRowProps> = ({
  session,
  isActive,
  onSelect,
  onDelete,
}) => {
  return (
    <div
      onClick={onSelect}
      className={`group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-colors relative text-sm ${
        isActive
          ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
      }`}
    >
      <div className="flex items-center gap-2 truncate pr-2">
        <span className="truncate">{session.title}</span>
      </div>

      <div className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete chat"
          className="p-1 text-gray-400 hover:text-rose-500 dark:text-zinc-500 dark:hover:text-rose-400 transition-colors rounded-md"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

