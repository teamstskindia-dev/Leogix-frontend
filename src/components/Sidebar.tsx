'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChartBar,
  ChevronRight,
  Compass,
  FileText,
  Folder,
  FolderMinus,
  FolderPlus,
  House,
  ImageIcon,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Video,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Project, Session } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useChatKinds } from '@/hooks/useChatKinds';
import { useShortcut } from '@/hooks/useShortcut';
import { useDismiss } from './home/ChipMenu';
import type { ComposerMode } from './home/homeContent';

interface SidebarProps {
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
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onUpgrade?: () => void;
  // Phones: the sidebar is an off-canvas drawer
  isMobile?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  // The home screen is open
  isHome?: boolean;
  // The page of one kind of creation is open (the image or video studio)
  activeCreate?: ComposerMode;
  // Home (mode null), or home with the message box set to one mode
  onOpenHome: (mode: ComposerMode | null) => void;
  onExplore: () => void;
  // Projects (folders of chats): signed-in users only
  projects?: Project[];
  activeProjectId?: string | null;
  onSelectProject?: (id: string) => void;
  onNewProject?: () => void;
  onMoveToProject?: (sessionId: string, projectId: string | null) => void;
  // Library: everything Leo has created (signed-in users only)
  isLibraryOpen?: boolean;
  onOpenLibrary?: () => void;
  // Phones: the home screen's header has no room for the search box
  onOpenSearch?: () => void;
}

const NAV_ROW = 'flex w-full items-center gap-[13px] rounded-xl px-[13px] text-[15px] font-medium transition-colors active:scale-[0.99]';
const ICON_BUTTON = 'flex h-9 w-9 items-center justify-center rounded-xl text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text';

const NavRow: React.FC<{
  icon: LucideIcon;
  label: string;
  active?: boolean;
  collapsed?: boolean;
  compact?: boolean;
  onClick: () => void;
}> = ({ icon: Icon, label, active, collapsed, compact, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={collapsed ? label : undefined}
    aria-label={collapsed ? label : undefined}
    aria-current={active ? 'page' : undefined}
    className={`${collapsed ? 'mx-auto flex h-10 w-10 items-center justify-center rounded-xl transition-colors' : `${NAV_ROW} ${compact ? 'h-[42px]' : 'h-11'}`} ${
      active ? 'bg-leo-active text-leo-text' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'
    }`}
  >
    <Icon className="h-[18px] w-[18px] shrink-0" />
    {!collapsed && <span>{label}</span>}
  </button>
);

const SECTION_LABEL = 'px-3 text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-leo-dim';

export const CREATE: { mode: ComposerMode; label: string; icon: LucideIcon; color: string }[] = [
  { mode: 'chat', label: 'Chat', icon: MessageCircle, color: 'bg-[#f6667c]' },
  { mode: 'image', label: 'Image', icon: ImageIcon, color: 'bg-[#e24d9c]' },
  { mode: 'video', label: 'Video', icon: Video, color: 'bg-[#9a5bef]' },
  { mode: 'pdf', label: 'PDF', icon: FileText, color: 'bg-[#5980f6]' },
];

export const hasProPlan = (user: ReturnType<typeof useAuth>['user']) =>
  user?.plan === 'pro' && (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date());

/** The icon of a chat in Recent: what Leo made in it, or a plain chat. */
function chatIcon(session: Session, made: 'image' | 'video' | undefined): LucideIcon {
  if (made) return made === 'video' ? Video : ImageIcon;
  // Leo's last reply is a PDF (it arrives as a ```pdf block)
  return session.previewSnippet.includes('```pdf') ? FileText : MessageCircle;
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
  isHome = false,
  activeCreate,
  onOpenHome,
  onExplore,
  projects = [],
  activeProjectId,
  onSelectProject,
  onNewProject,
  onMoveToProject,
  isLibraryOpen = false,
  onOpenLibrary,
  onOpenSearch,
}) => {
  // While the session is still being checked (and nobody was remembered), show neither the
  // signed-in profile nor the guest "Log in" prompts, so a signed-in user never sees them flash
  const { user, isLoading: isAuthLoading, openAuthModal } = useAuth();
  const isPro = hasProPlan(user);
  const newChatKeys = useShortcut('Shift', 'O');
  // Projects are folded away until asked for (or while one is open)
  const [projectsOpen, setProjectsOpen] = useState(false);
  const showProjects = projectsOpen || !!activeProjectId;

  // Phones: Escape closes the open drawer
  const drawerOpen = isMobile && mobileOpen;
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseMobile?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onCloseMobile]);

  // Chats inside a project are listed on the project's page, not here (like ChatGPT / Claude).
  // Pinned chats come first; the rest are listed newest first
  const looseSessions = sessions.filter((s) => !s.projectId);
  const recent = [...looseSessions.filter((s) => s.pinned), ...looseSessions.filter((s) => !s.pinned)];
  const chatKinds = useChatKinds(user?.id, `${sessions[0]?.id ?? ''}|${activeSessionId}`);
  // Wide screens list what to create; the phone drawer has its own design, with tiles
  const isList = !isMobile;
  const libraryRow = onOpenLibrary && (
    <NavRow
      icon={LayoutGrid}
      label="Library"
      active={isLibraryOpen}
      collapsed={isCollapsed}
      compact={isList}
      // Guests have no library: they are asked to log in
      onClick={() => (user ? onOpenLibrary() : openAuthModal('login'))}
    />
  );
  const isLoadingList = isAuthLoading || (!!user && isLoadingSessions && sessions.length === 0);

  return (
    <>
    {/* Mobile: dim the chat behind the open drawer; tapping it closes the drawer */}
    {isMobile && mobileOpen && (
      <div className="fixed inset-0 z-30 leo-fade bg-black/60 md:hidden" onClick={onCloseMobile} aria-hidden="true" />
    )}
    <aside
      inert={isMobile && !mobileOpen}
      className={`fixed md:relative inset-y-0 left-0 z-40 md:z-30 h-full flex flex-col bg-leo-side border-r ${isList ? 'border-leo-line/70' : 'border-leo-line rounded-r-[28px]'} transition-[transform,width] duration-200 select-none shrink-0 ${
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      } md:translate-x-0 md:shadow-none w-[85vw] max-w-[310px] ${isCollapsed ? 'md:w-16' : 'md:w-[260px]'}`}
    >
      {/* Logo and collapse */}
      <div className={`flex shrink-0 items-center ${isList ? 'pt-5' : 'pt-4'} ${isCollapsed ? 'justify-center' : isList ? 'justify-between pl-5 pr-5' : 'justify-between px-[18px]'}`}>
        {isCollapsed ? (
          <button onClick={onToggleCollapse} title="Expand sidebar" aria-label="Expand sidebar" className="h-10 w-10 rounded-[10px] bg-white p-1 transition-transform hover:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-chart-transparent.png" alt="" className="h-full w-full object-contain" />
          </button>
        ) : (
          <>
            <button onClick={() => onOpenHome(null)} className="flex items-center gap-[11px]" title="Home">
              <span className="h-[38px] w-[38px] rounded-[10px] bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-chart-transparent.png" alt="" className="h-full w-full object-contain" />
              </span>
              <span className={`${isList ? 'text-lg' : 'text-[19px]'} font-semibold text-leo-text`}>Ask Leo</span>
            </button>
            <button
              onClick={isMobile ? onCloseMobile : onToggleCollapse}
              title={isMobile ? 'Close sidebar' : 'Collapse sidebar'}
              aria-label={isMobile ? 'Close sidebar' : 'Collapse sidebar'}
              className={isList ? ICON_BUTTON : 'flex h-11 w-11 items-center justify-center rounded-[14px] bg-leo-text/5 text-leo-muted transition hover:bg-leo-text/10 hover:text-leo-text active:scale-95'}
            >
              {isMobile ? <X className="h-[18px] w-[18px]" /> : <PanelLeft className={isList ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />}
            </button>
          </>
        )}
      </div>

      <div className={`shrink-0 px-3.5 ${isList ? 'py-[18px]' : 'py-4'}`}>
        <button
          onClick={onNewSession}
          title={`New chat (${newChatKeys})`}
          aria-label="New chat"
          className={`leo-gradient flex items-center justify-center gap-2.5 ${isList ? 'h-11 rounded-[14px] text-[15px]' : 'h-12 rounded-2xl text-base'} font-bold text-white transition hover:brightness-110 active:scale-[0.98] dark:bg-white dark:bg-none! dark:text-[#1a1a1a] dark:hover:bg-[#ece8f4] dark:hover:brightness-100 ${
            isCollapsed ? 'mx-auto w-10 max-w-full' : 'w-full'
          }`}
        >
          <Plus className="h-[18px] w-[18px] shrink-0" />
          {!isCollapsed && <span>New</span>}
        </button>
      </div>

      <nav className={`min-h-0 flex-1 overflow-y-auto pb-3 ${isCollapsed ? 'px-2' : 'px-3.5'}`} aria-label="Main">
        <div className="space-y-0.5">
          <NavRow icon={House} label="Home" active={isHome} collapsed={isCollapsed} compact={isList} onClick={() => onOpenHome(null)} />
          <NavRow icon={Compass} label="Explore" collapsed={isCollapsed} compact={isList} onClick={onExplore} />
          {!isList && libraryRow}
        </div>

        {!isCollapsed && <div className={`${SECTION_LABEL} pb-[7px] ${isList ? 'pt-[17px]' : 'pt-[13px]'}`}>Create</div>}
        {isList ? (
          <>
            <div className="space-y-0.5">
              {CREATE.map(({ mode, label, icon }) => (
                <NavRow key={mode} icon={icon} label={label} active={mode === activeCreate} collapsed={isCollapsed} compact onClick={() => onOpenHome(mode)} />
              ))}
            </div>
            <div className={isCollapsed ? 'mt-0.5' : 'mt-[18px]'}>{libraryRow}</div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {CREATE.map(({ mode, label, icon: Icon, color }) => (
              <button
                key={mode}
                type="button"
                onClick={() => onOpenHome(mode)}
                aria-current={mode === activeCreate ? 'page' : undefined}
                className={`group flex h-[52px] min-w-0 items-center gap-2.5 rounded-[14px] border px-3 text-[15px] font-medium text-leo-text transition hover:border-leo-dim active:scale-[0.97] ${
                  mode === activeCreate ? 'border-leo-dim bg-leo-active' : 'border-leo-line bg-leo-card'
                }`}
              >
                <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] text-white transition-transform group-hover:scale-105 ${color}`}>
                  <Icon className="h-[15px] w-[15px]" />
                </span>
                {label}
              </button>
            ))}
          </div>
        )}

        {isCollapsed ? null : isLoadingList ? (
          <div className="animate-pulse" aria-busy="true" aria-label="Loading chats">
            <div className={`${SECTION_LABEL} pb-1.5 pt-[17px]`}>Recent</div>
            {['w-4/5', 'w-2/3', 'w-11/12', 'w-3/4'].map((w) => (
              <div key={w} className="px-3 py-3">
                <div className={`h-3.5 ${w} rounded bg-leo-text/10`} />
              </div>
            ))}
          </div>
        ) : !user ? (
          // Guests can chat, but history is an account feature (same as ChatGPT)
          <div className="mt-5 rounded-2xl border border-leo-line bg-leo-card p-4">
            <div className="text-sm font-semibold text-leo-text">Save your chat history</div>
            <p className="mt-1 text-[13px] leading-[19px] text-leo-dim">Log in to keep your conversations and continue them on any device.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between pb-1.5 pt-[17px]">
              <div className={SECTION_LABEL}>Recent</div>
              {onOpenSearch && (
                <button type="button" onClick={onOpenSearch} aria-label="Search chats" title="Search chats" className="-my-3 ml-auto p-3 text-leo-dim transition-colors hover:text-leo-text">
                  <Search className="h-3.5 w-3.5" />
                </button>
              )}
              {onNewProject && (
                <button
                  type="button"
                  onClick={() => setProjectsOpen(!showProjects)}
                  aria-expanded={showProjects}
                  className="flex items-center gap-1 rounded-md px-1.5 text-xs font-medium leading-4 text-leo-dim transition-colors hover:text-leo-text"
                >
                  Projects
                  <ChevronRight className={`h-3 w-3 transition-transform ${showProjects ? 'rotate-90' : ''}`} />
                </button>
              )}
            </div>
            {onNewProject && showProjects && (
              <div className="mb-2 space-y-0.5 rounded-[14px] border border-leo-line p-1">
                <button onClick={onNewProject} className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-sm text-leo-muted transition-colors hover:bg-leo-text/5 hover:text-leo-text">
                  <FolderPlus className="h-4 w-4 shrink-0" />
                  New project
                </button>
                {projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectProject?.(p.id)}
                    title={p.name}
                    aria-current={activeProjectId === p.id ? 'page' : undefined}
                    className={`flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-sm transition-colors ${
                      activeProjectId === p.id ? 'bg-leo-active text-leo-text' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'
                    }`}
                  >
                    <Folder className="h-4 w-4 shrink-0" />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            )}
            {recent.length === 0 && <p className="px-3 py-2 text-[13px] leading-[19px] text-leo-dim">Your chats will show up here.</p>}
            <div className="space-y-0.5">
              {recent.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  icon={chatIcon(session, chatKinds.get(session.id))}
                  isActive={activeSessionId === session.id}
                  compact={isList}
                  onSelect={() => onSelectSession(session.id)}
                  onDelete={() => onDeleteSession(session.id)}
                  onRename={(title) => onRenameSession(session.id, title)}
                  onTogglePin={() => onTogglePin(session.id, !session.pinned)}
                  projects={projects}
                  onMoveToProject={onMoveToProject && ((projectId) => onMoveToProject(session.id, projectId))}
                />
              ))}
            </div>
          </>
        )}
      </nav>

      <div className={`shrink-0 ${isList ? 'pb-[22px]' : 'pb-5'} pt-2 ${isCollapsed ? 'px-2' : 'px-3.5'}`}>
        {user && !isPro && !isCollapsed && (
          <div className={`border border-leo-line p-4 ${isList ? 'mb-[15px] rounded-[18px] bg-leo-card' : 'leo-plan mb-3.5 rounded-[20px]'}`}>
            <div className={`${isList ? 'text-base' : 'text-[15px]'} font-semibold leading-5 text-leo-text`}>Free plan</div>
            <p className={`text-[13px] leading-[19px] ${isList ? 'mt-1.5 text-leo-dim' : 'mt-1 text-leo-muted'}`}>
              {isList ? 'Upgrade for longer videos, bigger PDFs and more creations each day.' : 'Free up to a limit. Upgrade to keep creating.'}
            </p>
            {/* Payments may be switched off on the backend: there is nothing to open then */}
            <button
              onClick={onUpgrade}
              disabled={!onUpgrade}
              title={onUpgrade ? undefined : 'Upgrades are not available yet'}
              className={`h-11 w-full rounded-[14px] ${isList ? 'mt-3.5 bg-[#17141f] text-base font-semibold text-white enabled:hover:opacity-90 dark:bg-[#f4f1f8] dark:text-[#17141f]' : 'mt-3 bg-white text-sm font-bold text-[#2a1746] enabled:hover:bg-[#ece8f4]'} transition enabled:active:scale-[0.98] disabled:cursor-not-allowed`}
            >
              Upgrade
            </button>
          </div>
        )}
        {user ? (
          <ProfileMenu compact={isList} collapsed={isCollapsed} isPro={isPro} theme={theme} onToggleTheme={onToggleTheme} onOpenSettings={onOpenSettings} />
        ) : isAuthLoading ? (
          <div className="flex animate-pulse items-center gap-2.5 px-2">
            <div className="h-[34px] w-[34px] shrink-0 rounded-full bg-leo-text/10" />
            {!isCollapsed && <div className="h-3 w-24 rounded bg-leo-text/10" />}
          </div>
        ) : (
          <div className={`flex items-center gap-2 ${isCollapsed ? 'flex-col' : ''}`}>
            {isCollapsed ? (
              <button onClick={() => openAuthModal('login')} title="Log in" aria-label="Log in" className={ICON_BUTTON}>
                <LogIn className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => openAuthModal('login')}
                  className="h-10 flex-1 rounded-[14px] bg-[#17141f] text-sm font-semibold text-white transition hover:opacity-90 dark:bg-[#f4f1f8] dark:text-[#17141f]"
                >
                  Log in
                </button>
                <button
                  onClick={() => openAuthModal('register')}
                  className="h-10 flex-1 rounded-[14px] border border-leo-line text-sm font-medium text-leo-text transition-colors hover:bg-leo-text/5"
                >
                  Sign up
                </button>
              </>
            )}
            <button onClick={onOpenSettings} title="Settings" aria-label="Settings" className={`${ICON_BUTTON} shrink-0`}>
              <Settings className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
    </>
  );
};

/** Settings, theme, the admin page and log out: opened from the profile, or "Me" on phones. */
export const AccountMenu: React.FC<{
  theme: 'light' | 'dark';
  onToggleTheme?: () => void;
  onOpenSettings: () => void;
  onClose: () => void;
  className: string;
}> = ({ theme, onToggleTheme, onOpenSettings, onClose, className }) => {
  const { user, logout } = useAuth();
  if (!user) return null;
  const row = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-leo-text transition-colors hover:bg-leo-text/5 max-md:py-3';
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <div role="menu" className={`leo-pop absolute bottom-full z-40 w-56 rounded-2xl border border-leo-line bg-leo-card p-1.5 shadow-2xl shadow-black/40 ${className}`}>
      <div className="truncate px-3 py-2 text-xs text-leo-dim">{user.email}</div>
      <button role="menuitem" className={row} onClick={run(onOpenSettings)}>
        <Settings className="h-4 w-4" /> Settings
      </button>
      {onToggleTheme && (
        <button role="menuitem" className={row} onClick={run(onToggleTheme)}>
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
      )}
      {user.role === 'admin' && (
        <a role="menuitem" href="/admin" className={row}>
          <ChartBar className="h-4 w-4" /> Usage &amp; costs (admin)
        </a>
      )}
      <button role="menuitem" className={row} onClick={run(() => void logout())}>
        <LogOut className="h-4 w-4" /> Log out
      </button>
    </div>
  );
};

/** Name and photo initials at the bottom; opens settings, theme, the admin page and log out. */
const ProfileMenu: React.FC<{
  collapsed: boolean;
  compact: boolean;
  isPro: boolean;
  theme: 'light' | 'dark';
  onToggleTheme?: () => void;
  onOpenSettings: () => void;
}> = ({ collapsed, compact, isPro, theme, onToggleTheme, onOpenSettings }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  if (!user) return null;
  const name = user.name || user.email.split('@')[0];
  const initials = (user.name?.trim() ? user.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') : user.email.slice(0, 2)).toUpperCase();
  return (
    <div ref={ref} className="relative">
      {open && (
        <AccountMenu theme={theme} onToggleTheme={onToggleTheme} onOpenSettings={onOpenSettings} onClose={() => setOpen(false)} className="left-0 mb-2" />
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={name}
        className={`flex items-center gap-2.5 rounded-xl transition-colors hover:bg-leo-text/5 ${collapsed ? 'mx-auto p-1' : 'w-full px-2 py-1.5 text-left'}`}
      >
        <span className={`flex ${compact ? 'h-[34px] w-[34px] bg-leo-active dark:bg-[#2a2434]' : 'h-9 w-9 bg-leo-text/[0.13]'} shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-leo-text`}>{initials}</span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-semibold leading-[18px] text-leo-text">
              <span className="truncate">{name}</span>
              {(isPro || user.role === 'admin') && (
                <span className="rounded bg-leo-active px-1.5 text-[10px] font-semibold text-leo-link">{user.role === 'admin' ? 'Admin' : 'Pro'}</span>
              )}
            </span>
            <span className="block text-xs leading-4 text-leo-dim">{compact ? 'Settings' : 'Account & settings'}</span>
          </span>
        )}
      </button>
    </div>
  );
};

interface SessionRowProps {
  session: Session;
  icon: LucideIcon;
  isActive: boolean;
  compact: boolean;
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
  icon: Icon,
  isActive,
  compact,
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
      className={`group flex ${compact ? 'h-[38px]' : 'h-11'} items-center justify-between px-3 rounded-xl cursor-pointer transition-colors relative text-sm ${
        isActive || menuAt ? 'bg-leo-active text-leo-text' : 'text-leo-muted hover:bg-leo-text/5 hover:text-leo-text'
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
        <div className="flex items-center gap-3 truncate pr-2" title={`${session.title} · ${session.dateGroup}`}>
          <Icon className="h-3.5 w-3.5 shrink-0 text-leo-dim" />
          <span className="truncate">{session.title}</span>
          {session.pinned && <Pin className="h-3 w-3 shrink-0 text-leo-dim" aria-label="Pinned" />}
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
