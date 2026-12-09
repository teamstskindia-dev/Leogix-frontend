'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Search,
  Settings,
  Trash2,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Sun,
  Moon,
  PanelLeftClose,
  LogIn,
  LogOut,
  X,
  ChartBar,
  Folder,
  FolderPlus,
  FolderMinus,
  Images,
} from 'lucide-react';
import { AppMode, DATE_GROUPS, Project, Session } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useChatSearch, type ChatSearchResult } from '@/hooks/useChatSearch';
import { useShortcut } from '@/hooks/useShortcut';

const SEARCH_RANGES: { label: string; days: number | null }[] = [
  { label: 'All', days: null },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

interface SidebarProps {
  currentMode?: AppMode;
  onSelectMode?: (mode: AppMode) => void;
  sessions: Session[];
  isLoadingSessions?: boolean;
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onOpenSettings: () => void;
  onOpenCommandPalette: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onUpgrade?: () => void;
  // Phones: the sidebar is an off-canvas drawer
  isMobile?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  // Projects (folders of chats): signed-in users only
  projects?: Project[];
  activeProjectId?: string | null;
  onSelectProject?: (id: string) => void;
  onNewProject?: () => void;
  onMoveToProject?: (sessionId: string, projectId: string | null) => void;
  // Library: everything Leo has created (signed-in users only)
  isLibraryOpen?: boolean;
  onOpenLibrary?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  sessions,
  isLoadingSessions = false,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRenameSession,
  onTogglePin,
  isCollapsed,
  onToggleCollapse,
  onOpenSettings,
  theme = 'dark',
  onToggleTheme,
  onUpgrade,
  isMobile = false,
  mobileOpen = false,
  onCloseMobile,
  projects = [],
  activeProjectId,
  onSelectProject,
  onNewProject,
  onMoveToProject,
  isLibraryOpen = false,
  onOpenLibrary,
}) => {
  // While the session is still being checked (and nobody was remembered), show neither the
  // signed-in profile nor the guest "Log in" prompts, so a signed-in user never sees them flash
  const { user, isLoading: isAuthLoading, logout, openAuthModal } = useAuth();
  const isPro = user?.plan === 'pro' && (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date());
  const newChatKeys = useShortcut('Shift', 'O');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDays, setSearchDays] = useState<number | null>(null);
  // 2+ characters: search titles and everything said in the user's chats on the server
  const search = useChatSearch(searchQuery, searchDays, !!user);
  // Instant results while the server searches: chats (projects included) whose title has every word
  const searchWords = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const titleMatches: ChatSearchResult[] = search.isSearching
    ? sessions
        .filter((s) => searchWords.every((w) => s.title.toLowerCase().includes(w)))
        .slice(0, 30)
        .map((s) => ({ id: s.id, title: s.title, updatedAt: '', snippet: '' }))
    : [];

  // Phones: Escape closes the open drawer
  const drawerOpen = isMobile && mobileOpen;
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMobile?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onCloseMobile]);

  // Chats inside a project are listed on the project's page, not here (like ChatGPT / Claude)
  const filteredSessions = sessions.filter(
    (s) => !s.projectId && s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const openSearchResult = (id: string) => {
    onSelectSession(id);
    setSearchQuery('');
  };

  // Pinned chats get their own section on top; the rest are grouped by date
  const groupedSessions = [
    { group: 'Pinned', items: filteredSessions.filter((s) => s.pinned) },
    ...DATE_GROUPS.map((group) => ({
      group,
      items: filteredSessions.filter((s) => !s.pinned && s.dateGroup === group),
    })),
  ].filter((g) => g.items.length > 0);

  return (
    <>
    {/* Mobile: dim the chat behind the open drawer; tapping it closes the drawer */}
    {isMobile && mobileOpen && (
      <div className="fixed inset-0 z-30 bg-black/40 md:hidden animate-in fade-in duration-150" onClick={onCloseMobile} aria-hidden="true" />
    )}
    <aside
      inert={isMobile && !mobileOpen}
      className={`fixed md:relative inset-y-0 left-0 z-40 md:z-30 h-full flex flex-col bg-gray-50 dark:bg-[#121215] md:bg-gray-50/95 border-r border-gray-200/80 dark:border-zinc-800/80 transition-[transform,width] duration-200 select-none shrink-0 ${
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      } md:translate-x-0 md:shadow-none ${isCollapsed ? 'w-[85vw] max-w-72 md:w-16' : 'w-[85vw] max-w-72 md:w-64'}`}
    >
      {/* Top Header: Logo / Workspace Switcher & Collapse */}
      <div className="p-3 border-b border-gray-200/60 dark:border-zinc-800/60 flex items-center justify-between">
        {isCollapsed ? (
          <button
            onClick={onToggleCollapse}
            title="Expand sidebar"
            className="w-10 h-10 mx-auto rounded-xl bg-white dark:bg-zinc-800/80 p-1.5 flex items-center justify-center border border-gray-200 dark:border-zinc-700/60 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors shadow-xs"
          >
            <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
          </button>
        ) : (
          <div className="w-full flex items-center justify-between">
            {/* Brand */}
            <div className="flex-1 mr-2 flex items-center gap-2.5 min-w-0 px-2 py-1.5">
              <div className="w-7 h-7 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 shadow-xs">
                <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-bold text-gray-900 dark:text-zinc-100 tracking-tight">Ask Leo</span>
            </div>

            {/* Phones: close the drawer (on desktop the header button collapses the sidebar) */}
            {isMobile && (
              <button
                onClick={onCloseMobile}
                title="Close sidebar"
                aria-label="Close sidebar"
                className="p-2 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 rounded-lg transition-colors shrink-0"
              >
                <PanelLeftClose className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Primary Action: Clean "+ New Chat" Button */}
      <div className="p-3">
        {isCollapsed ? (
          <button
            onClick={onNewSession}
            title={`New Chat (${newChatKeys})`}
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
              <kbd className="hidden md:inline text-[11px] font-mono text-gray-400 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-900/60 px-1.5 py-0.5 rounded border border-gray-200 dark:border-zinc-800">
                {newChatKeys}
              </kbd>
            </button>

            {user && onOpenLibrary && (
              <button
                onClick={onOpenLibrary}
                aria-current={isLibraryOpen ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm transition-colors ${
                  isLibraryOpen
                    ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Images className="w-4 h-4 shrink-0" />
                <span>Library</span>
              </button>
            )}

            {/* Quick Filter Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setSearchQuery('')}
                placeholder={user ? 'Search chats...' : 'Search history...'}
                aria-label="Search chats"
                className="w-full bg-white dark:bg-zinc-900/40 border border-gray-200/80 dark:border-zinc-800 focus:border-orange-500 dark:focus:border-orange-500 rounded-xl px-2.5 py-1.5 pl-8 pr-7 text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-hidden transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-gray-700 dark:text-zinc-500 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {search.active && (
              <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Search time range">
                {SEARCH_RANGES.map((r) => (
                  <button
                    key={r.label}
                    onClick={() => setSearchDays(r.days)}
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                      searchDays === r.days
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                        : 'border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>


      {/* Session History List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 min-h-0">
        {!isCollapsed ? (
          <div className="space-y-4">
            {!user && !isAuthLoading && (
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

            {user && !search.active && onNewProject && (
              <div>
                <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 px-2.5 mb-1.5">Projects</div>
                <div className="space-y-0.5">
                  <button
                    onClick={onNewProject}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
                  >
                    <FolderPlus className="w-4 h-4 shrink-0" />
                    <span>New project</span>
                  </button>
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onSelectProject?.(p.id)}
                      title={p.name}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-left transition-colors ${
                        activeProjectId === p.id
                          ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Folder className="w-4 h-4 shrink-0 text-orange-600/80 dark:text-orange-400/80" />
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {search.active ? (
              <SearchResults
                query={searchQuery}
                results={search.isSearching ? titleMatches : search.results}
                isSearching={search.isSearching}
                failed={search.failed}
                activeSessionId={activeSessionId}
                onOpen={openSearchResult}
              />
            ) : (isAuthLoading || (user && isLoadingSessions && sessions.length === 0)) ? (
              <div className="space-y-4 px-1 pt-1 animate-pulse" aria-busy="true" aria-label="Loading chats">
                <div>
                  <div className="h-3 w-12 rounded bg-gray-200/80 dark:bg-zinc-800 mx-1.5 mb-2" />
                  <div className="space-y-1.5">
                    {['w-4/5', 'w-2/3', 'w-11/12', 'w-3/4', 'w-1/2'].map((w, i) => (
                      <div key={i} className="px-2 py-2 rounded-xl">
                        <div className={`h-3.5 ${w} rounded bg-gray-200/70 dark:bg-zinc-800`} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : groupedSessions.map(({ group, items }) => (
              <div key={group}>
                <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 px-2.5 mb-1.5 flex items-center gap-1.5">
                  {group === 'Pinned' && <Pin className="w-3 h-3" />}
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
                      onRename={(title) => onRenameSession(session.id, title)}
                      onTogglePin={() => onTogglePin(session.id, !session.pinned)}
                      projects={projects}
                      onMoveToProject={onMoveToProject && ((projectId) => onMoveToProject(session.id, projectId))}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5 flex flex-col items-center">
            {(isAuthLoading || (user && isLoadingSessions && sessions.length === 0))
              ? Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="w-9 h-9 rounded-xl bg-gray-200/70 dark:bg-zinc-800 animate-pulse" />
                ))
              : sessions.slice(0, 6).map((session) => (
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
            ) : isAuthLoading ? (
              <div className="w-9 h-9 rounded-xl bg-gray-200/70 dark:bg-zinc-800 animate-pulse" />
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
            {/* ChatGPT-style upgrade entry point for free users */}
            {/* {user && !isPro && onUpgrade && (
              <button
                onClick={onUpgrade}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors text-left"
              >
                <span className="w-8 h-8 rounded-full border border-gray-300 dark:border-zinc-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900 dark:text-zinc-100">Upgrade plan</span>
                  <span className="block text-[11px] text-gray-500 dark:text-zinc-400 truncate">More messages and top models</span>
                </span>
              </button>
            )} */}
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
                      {isPro && (
                        <span className="px-1.5 py-0.2 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 font-semibold text-[10px]">
                          Pro
                        </span>
                      )}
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

                {/* Actions: Admin dashboard, Log out, Theme, Settings */}
                <div className="flex items-center gap-0.5">
                  {user.role === 'admin' && (
                    <a
                      href="/admin"
                      title="Usage & costs (admin)"
                      className="p-1.5 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-gray-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      <ChartBar className="w-3.5 h-3.5" />
                    </a>
                  )}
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
            ) : isAuthLoading ? (
              <div className="flex items-center gap-2.5 p-1">
                <div className="w-8 h-8 rounded-full bg-gray-200/70 dark:bg-zinc-800 animate-pulse shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-24 rounded bg-gray-200/70 dark:bg-zinc-800 animate-pulse" />
                  <div className="h-2.5 w-32 rounded bg-gray-200/70 dark:bg-zinc-800 animate-pulse" />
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
    </>
  );
};

interface SessionRowProps {
  session: Session;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onRename: (title: string) => void;
  onTogglePin: () => void;
  projects?: Project[];
  onMoveToProject?: (projectId: string | null) => void;
}

const MAX_TITLE = 100;
const MENU_WIDTH = 168;

/** One chat in the list. Right-click (or the ⋯ button, for touch screens) opens Pin / Rename / Delete. */
const SessionRow: React.FC<SessionRowProps> = ({
  session,
  isActive,
  onSelect,
  onDelete,
  onRename,
  onTogglePin,
  projects = [],
  onMoveToProject,
}) => {
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(session.title);

  // Pin, Rename, Delete, then "Move to" with one row per project (the list scrolls past 6)
  const moveTargets = onMoveToProject ? projects.filter((p) => p.id !== session.projectId) : [];
  const menuHeight = 140 + (moveTargets.length ? 30 + Math.min(moveTargets.length, 6) * 36 : 0) + (session.projectId && onMoveToProject ? 36 : 0);
  const openMenu = (x: number, y: number) =>
    setMenuAt({
      x: Math.max(8, Math.min(x, window.innerWidth - MENU_WIDTH - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - menuHeight)),
    });

  const startRename = () => {
    setMenuAt(null);
    setDraft(session.title);
    setIsEditing(true);
  };

  const finishRename = (save: boolean) => {
    setIsEditing(false);
    const title = draft.trim().slice(0, MAX_TITLE);
    if (save && title && title !== session.title) onRename(title);
  };

  useEffect(() => {
    if (!menuAt) return;
    const close = (e: KeyboardEvent | Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      setMenuAt(null);
    };
    window.addEventListener('keydown', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('resize', close);
    };
  }, [menuAt]);

  return (
    <div
      onClick={() => !isEditing && onSelect()}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu(e.clientX, e.clientY);
      }}
      className={`group flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-colors relative text-sm ${
        isActive || menuAt
          ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-200'
      }`}
    >
      {isEditing ? (
        <input
          autoFocus
          value={draft}
          maxLength={MAX_TITLE}
          aria-label="Chat name"
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') finishRename(true);
            if (e.key === 'Escape') finishRename(false);
          }}
          onBlur={() => finishRename(true)}
          className="w-full min-w-0 -my-0.5 px-1.5 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-orange-500 text-sm font-normal text-zinc-900 dark:text-zinc-100 focus:outline-hidden"
        />
      ) : (
        <div className="flex items-center gap-2 truncate pr-2">
          <span className="truncate">{session.title}</span>
        </div>
      )}

      {!isEditing && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            const r = e.currentTarget.getBoundingClientRect();
            openMenu(r.right - MENU_WIDTH, r.bottom + 4);
          }}
          title="Chat options"
          aria-label="Chat options"
          aria-haspopup="menu"
          className={`shrink-0 p-1 rounded-md text-gray-400 hover:text-gray-800 dark:text-zinc-500 dark:hover:text-zinc-200 transition-opacity ${
            menuAt ? 'opacity-100' : 'md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      )}

      {/* Rendered into <body>: the sidebar's slide transform would otherwise offset a fixed menu */}
      {menuAt &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50"
              onClick={() => setMenuAt(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setMenuAt(null);
              }}
            />
            <div
              role="menu"
              style={{ left: menuAt.x, top: menuAt.y, width: MENU_WIDTH }}
              className="fixed z-50 p-1 rounded-xl bg-white dark:bg-[#1f1f23] border border-gray-200 dark:border-zinc-700/80 shadow-xl text-sm animate-in fade-in zoom-in-95 duration-100"
            >
              <button
                role="menuitem"
                autoFocus
                onClick={() => {
                  setMenuAt(null);
                  onTogglePin();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 focus-visible:bg-gray-100 dark:focus-visible:bg-zinc-800 outline-none"
              >
                {session.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                {session.pinned ? 'Unpin' : 'Pin'}
              </button>
              <button
                role="menuitem"
                onClick={startRename}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 focus-visible:bg-gray-100 dark:focus-visible:bg-zinc-800 outline-none"
              >
                <Pencil className="w-3.5 h-3.5" />
                Rename
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  setMenuAt(null);
                  onDelete();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 focus-visible:bg-rose-50 dark:focus-visible:bg-rose-500/10 outline-none"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              {onMoveToProject && (moveTargets.length > 0 || session.projectId) && (
                <div className="mt-1 pt-1 border-t border-gray-100 dark:border-zinc-800">
                  {moveTargets.length > 0 && (
                    <>
                      <div className="px-3 pt-1 pb-1 text-[11px] font-semibold text-gray-400 dark:text-zinc-500">Move to project</div>
                      <div className="max-h-[216px] overflow-y-auto">
                        {moveTargets.map((p) => (
                          <button
                            key={p.id}
                            role="menuitem"
                            onClick={() => {
                              setMenuAt(null);
                              onMoveToProject(p.id);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 focus-visible:bg-gray-100 dark:focus-visible:bg-zinc-800 outline-none"
                          >
                            <Folder className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {session.projectId && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        setMenuAt(null);
                        onMoveToProject(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-gray-800 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 focus-visible:bg-gray-100 dark:focus-visible:bg-zinc-800 outline-none"
                    >
                      <FolderMinus className="w-3.5 h-3.5 shrink-0" />
                      Remove from project
                    </button>
                  )}
                </div>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
};


function searchDateLabel(iso: string) {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  });
}

/** Wraps every searched word in the text with <mark>. */
function Highlight({ text, query }: { text: string; query: string }) {
  const words = query.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!text || words.length === 0) return <>{text}</>;
  const parts = text.split(new RegExp(`(${words.join('|')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-orange-200/70 dark:bg-orange-500/30 text-inherit rounded-sm px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

const SearchResults: React.FC<{
  query: string;
  results: ChatSearchResult[];
  isSearching: boolean;
  failed: boolean;
  activeSessionId: string;
  onOpen: (id: string) => void;
}> = ({ query, results, isSearching, failed, activeSessionId, onOpen }) => {
  if (results.length === 0) {
    if (isSearching) {
      return (
        <div className="space-y-2 px-1 pt-1 animate-pulse" aria-busy="true" aria-label="Searching chats">
          {['w-3/4', 'w-5/6', 'w-2/3'].map((w, i) => (
            <div key={i} className="px-2.5 py-2.5 rounded-xl space-y-1.5">
              <div className={`h-3.5 ${w} rounded bg-gray-200/80 dark:bg-zinc-800`} />
              <div className="h-2.5 w-full rounded bg-gray-200/60 dark:bg-zinc-800/70" />
            </div>
          ))}
        </div>
      );
    }
    return (
      <p className="px-2.5 py-6 text-center text-xs text-gray-500 dark:text-zinc-400">
        {failed ? "Couldn't search right now. Please try again." : 'No chats found.'}
      </p>
    );
  }
  return (
    <div>
      <div className="text-xs font-semibold text-gray-500 dark:text-zinc-400 px-2.5 mb-1.5">
        {isSearching ? 'Searching messages…' : `${results.length} ${results.length === 1 ? 'chat' : 'chats'}`}
      </div>
      <div className="space-y-0.5">
        {results.map((r) => (
          <button
            key={r.id}
            onClick={() => onOpen(r.id)}
            className={`w-full text-left px-3 py-2 rounded-xl transition-colors ${
              activeSessionId === r.id
                ? 'bg-zinc-200/80 dark:bg-zinc-800'
                : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/50'
            }`}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                <Highlight text={r.title} query={query} />
              </span>
              {r.updatedAt && <span className="shrink-0 text-[10px] text-gray-400 dark:text-zinc-500">{searchDateLabel(r.updatedAt)}</span>}
            </span>
            {r.snippet && (
              <span className="mt-0.5 block text-xs leading-snug text-gray-500 dark:text-zinc-400 line-clamp-2 break-words">
                <Highlight text={r.snippet} query={query} />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
