'use client';
import React, { useState, useEffect, useCallback, useRef, useEffectEvent } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { HeaderBar } from '@/components/HeaderBar';
import { HeaderSearch } from '@/components/HeaderSearch';
import { MobileHeader } from '@/components/home/MobileHeader';
import { MobileNav } from '@/components/MobileNav';
import type { ComposerMode, HomeRequest, Preset } from '@/components/home/homeContent';
import { ChatWorkspace } from '@/components/ChatWorkspace';
import { CommandPalette } from '@/components/CommandPalette';
import { SettingsModal } from '@/components/SettingsModal';
import { AuthModal } from '@/components/AuthModal';
import { UpgradeModal } from '@/components/UpgradeModal';
import { NewProjectModal, ProjectOverview } from '@/components/ProjectView';
import { LibraryView } from '@/components/LibraryView';
import { ImageStudio } from '@/components/studio/ImageStudio';
import { VideoStudio } from '@/components/studio/VideoStudio';
import { useSinglePlayingMedia } from '@/hooks/useSinglePlayingMedia';
import { useKeyboardAwareHeight } from '@/hooks/useKeyboardAwareHeight';
import { useAuth } from '@/context/AuthContext';
import {
  AppMode,
  Attachment,
  ChatMessage,
  CodeArtifact,
  DateGroup,
  Project,
  Session,
} from '@/types';
import { extractArtifacts } from '@/utils/artifacts';
import { readSSE } from '@/utils/sse';
import { uuid } from '@/utils/id';
import { useUsage } from '@/hooks/useUsage';
import { useIsMobile } from '@/hooks/useIsMobile';
import { isNewChatShortcut } from '@/hooks/useShortcut';
import { useFeatures } from '@/hooks/useFeatures';

const GUEST_NUDGE_AFTER_REPLIES = 3;
const DAY_MS = 1000 * 60 * 60 * 24;

function getDateGroup(dateStr: string): DateGroup {
  const d = new Date(dateStr);
  const startOfToday = new Date();
  
  startOfToday.setHours(0, 0, 0, 0);
  const diff = startOfToday.getTime() - d.getTime();
  if (diff <= 0) return 'Today';
  if (diff <= DAY_MS) return 'Yesterday';
  if (diff <= 7 * DAY_MS) return 'Previous 7 Days';
  if (diff <= 30 * DAY_MS) return 'Previous 30 Days';
  return 'Older';
}

function formatTime(date: Date | string = new Date()) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function generateSmartSidebarTitle(prompt: string): string { 
  const clean = prompt.trim();
  if (!clean) return 'New Chat';

  // Casual greetings & pleasantries - never use raw "hello"
  if (
    /^(hi|hello|hey|hola|namaste|good\s+(morning|afternoon|evening)|wassup|yo|kaise ho)(\s+(there|bhai|friend|sir|ji|all|everyone|how are you|kaise ho))?[\s!.]*$/i.test(
      clean
    )
  ) {
    return 'General Discussion';
  }

  // Strip conversational fillers
  const stripped = clean
    .replace(
      /^(can you please |can you |could you |please |how to |what is |explain |tell me about |write a |create a |help me with |show me )/i,
      ''
    )
    .trim();

  const words = stripped.split(/\s+/).slice(0, 4).join(' ');
  const capitalized = words.charAt(0).toUpperCase() + words.slice(1);
  return capitalized.length > 28 ? capitalized.slice(0, 28) + '...' : capitalized || 'Discussion';
}

interface ApiConversation {
  id: string;
  
  title: string;
  pinnedAt?: string | null;
  projectId?: string | null;
  updatedAt: string;
  messages?: { content: string }[];
}

interface ApiMessage {
  id: string;
  role: string;
  content: string;
  tokens?: number | null;
  sources?: { title: string; url: string }[] | null;
  attachments?: Attachment[];
  createdAt: string;
  // Leo is still making the video for this reply
  videoPending?: boolean;
  // ...and it is a GIF
  videoGif?: boolean;
  feedback?: 'up' | 'down';
}

/** Saved messages as the chat view shows them. */
function toChatMessages(raw: unknown): ChatMessage[] {
  const apiMessages: ApiMessage[] = Array.isArray(raw) ? raw : [];
  return apiMessages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({
      id: m.id,
      role: m.role as ChatMessage['role'],
      content: m.content,
      tokenCount: m.tokens ?? undefined,
      sources: Array.isArray(m.sources) && m.sources.length ? m.sources : undefined,
      attachments: Array.isArray(m.attachments) && m.attachments.length ? m.attachments : undefined,
      ...(m.videoPending
        ? { generatingVideo: true, videoStartedAt: Date.parse(m.createdAt), ...(m.videoGif ? { videoGif: true, videoLabel: 'Creating your GIF…' } : {}) }
        : {}),
      ...(m.feedback ? { feedback: m.feedback } : {}),
      timestamp: formatTime(m.createdAt),
      artifacts: m.role === 'assistant' ? extractArtifacts(m.content, m.id) : undefined,
    }));
}

type Studio = 'image' | 'video';
type Route = { chat?: string; project?: string; library?: boolean; studio?: Studio };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readRoute(search: string): Route {
  const params = new URLSearchParams(search);
  const chat = params.get('c');
  const project = params.get('p');
  if (chat && UUID.test(chat)) return { chat };
  if (project && UUID.test(project)) return { project };
  if (params.get('view') === 'library') return { library: true };
  const view = params.get('view');
  if (view === 'image' || view === 'video') return { studio: view };
  return {};
}

function routeUrl(route: Route): string {
  if (route.chat) return `/?c=${route.chat}`;
  if (route.project) return `/?p=${route.project}`;
  if (route.library) return '/?view=library';
  if (route.studio) return `/?view=${route.studio}`;
  return '/';
}

/**
 * Loading saved chats: a busy moment (rate limit, a server restart, a dropped connection) is tried
 * again a couple of times before the user sees an error. 401 / 404 are answers, not hiccups.
 */
async function fetchWithRetry(url: string, init: RequestInit, tries = 3): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= tries - 1;
    try {
      const res = await fetch(url, init);
      const hiccup = res.status === 429 || res.status >= 500;
      if (!hiccup || last) return res;
    } catch (err) {
      if (last || (err as Error).name === 'AbortError') throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, 700 * 2 ** attempt));
  }
}

// The view shows only the "couldn't load" notice (not a real chat)
const isLoadError = (messages: ChatMessage[]) => messages.length === 1 && !!messages[0].isError && messages[0].id.startsWith('err-');

function errorMessage(id: string, text: string): Partial<ChatMessage> {
  return { id, content: `⚠️ ${text}`, isError: true };
}

function LeogixApp() {
  const {
    user,
    authHeaders,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    initialAuthTab,
    logout,
  } = useAuth();

  const [currentMode, setCurrentMode] = useState<AppMode>('chat');
  const [sessions, setSessions] = useState<Session[]>([]);
  // '' means a fresh, not-yet-saved chat. The conversation is only created when the first message is sent.
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  // Projects (folders of chats). With a project open and no chat selected, its page is shown and
  // the next message starts a new chat inside it
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [projectRefreshKey, setProjectRefreshKey] = useState(0);
  const closeNewProject = useCallback(() => setIsNewProjectOpen(false), []);
  // Library: everything Leo has created (shown instead of the chat)
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  // Image or video studio (shown instead of the chat, too). Its latest picture or video is the open chat
  const [studio, setStudio] = useState<Studio | null>(null);
  const isStudioOpen = !!studio;
  // What the sidebar or the search box asked the home screen to show
  const [homeRequest, setHomeRequest] = useState<HomeRequest | null>(null);
  // Only one video plays at a time; the layout stays above the on-screen keyboard on tablets
  useSinglePlayingMedia();
  useKeyboardAwareHeight();

  // Artifact Canvas state
  const [activeArtifact, setActiveArtifact] = useState<CodeArtifact | null>(null);
  const [isArtifactPanelOpen, setIsArtifactPanelOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // UI Navigation toggles
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  // Phones: the sidebar is a drawer that starts closed
  const isMobile = useIsMobile();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const closeMobileSidebar = useCallback(() => setIsMobileSidebarOpen(false), []);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Phones: "Explore" is lit in the bottom bar while Trending is in view
  const [isExploring, setIsExploring] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const openUpgrade = useCallback(() => setIsUpgradeOpen(true), []);
  // Upgrade is only offered once payments are set up on the backend
  const { payments } = useFeatures();
  const upgradeHandler = payments ? openUpgrade : undefined;

  // Theme Management (Light / Dark)
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');

  const { usage, refresh: refreshUsage } = useUsage();
  const streamAbortRef = useRef<AbortController | null>(null);
  // Chats already opened in this visit, so switching back to one is instant
  const conversationCacheRef = useRef(new Map<string, ChatMessage[]>());
  const [isSessionsLoading, setIsSessionsLoading] = useState(false);
  const [isConversationLoading, setIsConversationLoading] = useState(false);
  // The open chat has older messages than the ones loaded (long chats load the latest page only)
  const [hasEarlier, setHasEarlier] = useState(false);
  const [isLoadingEarlier, setIsLoadingEarlier] = useState(false);
  const hasEarlierRef = useRef(new Map<string, boolean>());
  const loadRequestRef = useRef(0);
  const guestRepliesRef = useRef(0);
  const guestNudgeShownRef = useRef(false);

  const stopStreaming = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
  }, []);

  const resetToNewChat = useCallback(() => {
    stopStreaming();
    loadRequestRef.current++;
    setActiveSessionId('');
    setChatMessages([]);
    setHasEarlier(false);
    setActiveArtifact(null);
    setIsArtifactPanelOpen(false);
  }, [stopStreaming]);

  // Theme setup (runs once): read the persisted choice after hydration to avoid an SSR mismatch
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
      if (savedTheme) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from localStorage
        setTheme(savedTheme);
        document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        return;
      }
    } catch {}
    setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  }, []);

  // Load saved conversations for a signed-in user (also the remembered one, while the session is
  // still being checked: a stale session gets a 401 and signs out). Guests have no saved history.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setIsSessionsLoading(true);
      try {
        const res = await fetchWithRetry('/api/conversations', { headers: authHeaders }, 4);
        if (res.status === 401) {
          logout();
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // Projects load on their own: the chat list still shows if they fail
        void fetch('/api/projects', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : []))
          .then((list) => {
            if (!cancelled && Array.isArray(list)) setProjects(list as Project[]);
          })
          .catch(() => undefined);
        const dbConversations = await res.json();
        if (cancelled || !Array.isArray(dbConversations)) return;

        setSessions(
          (dbConversations as ApiConversation[]).map((c) => ({
            id: c.id,
            title: c.title,
            mode: 'chat',
            timestamp: formatTime(c.updatedAt),
            dateGroup: getDateGroup(c.updatedAt),
            pinned: !!c.pinnedAt,
            projectId: c.projectId ?? null,
            modelId: 'auto',
            previewSnippet: c.messages?.[0]?.content?.slice(0, 60) || '',
          }))
        );
      } catch (err) {
        console.error('Error fetching conversations:', err);
      } finally {
        if (!cancelled) setIsSessionsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, authHeaders, logout]);

  const loadConversationMessages = useCallback(
    async (conversationId: string, opts: { silent?: boolean } = {}) => {
      const requestId = ++loadRequestRef.current;
      try {
        const res = await fetchWithRetry(`/api/conversations/${encodeURIComponent(conversationId)}`, {
          headers: authHeaders,
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (res.status === 404) {
          if (requestId !== loadRequestRef.current) return;
          conversationCacheRef.current.delete(conversationId);
          setActiveSessionId('');
          setChatMessages([]);
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        // Ignore the response if the user already clicked another chat
        if (requestId !== loadRequestRef.current) return;

        const fresh = toChatMessages(data?.messages);
        // A refresh brings the latest page only: older messages the user already loaded stay
        const shown = conversationCacheRef.current.get(conversationId) ?? [];
        const at = fresh.length ? shown.findIndex((m) => m.id === fresh[0].id) : -1;
        const loaded = at > 0 ? [...shown.slice(0, at), ...fresh] : fresh;
        const hasMore = at > 0 ? (hasEarlierRef.current.get(conversationId) ?? !!data?.hasMore) : !!data?.hasMore;
        hasEarlierRef.current.set(conversationId, hasMore);
        setHasEarlier(hasMore);
        conversationCacheRef.current.set(conversationId, loaded);
        setChatMessages(loaded);
      } catch (err) {
    
        console.error('Error loading conversation messages:', err);
        if (requestId === loadRequestRef.current && !opts.silent) {
          conversationCacheRef.current.delete(conversationId);
          setChatMessages([
            {
              ...(errorMessage(`err-${Date.now()}`, "Couldn't load this chat right now. It is saved: click it in the sidebar to try again.") as ChatMessage),
              role: 'assistant',
              timestamp: formatTime(),
            },
          ]);
        }
      } finally {
        if (requestId === loadRequestRef.current) setIsConversationLoading(false);
      }
    },
    [authHeaders, logout]
  );

  // "Load earlier messages": the page before the oldest saved message, put in front
  const loadEarlierMessages = useCallback(async () => {
    const conversationId = activeSessionId;
    const oldest = chatMessages.find((m) => !m.id.startsWith('msg-') && !m.id.startsWith('err-'));
    if (!conversationId || !oldest || isLoadingEarlier) return;
    setIsLoadingEarlier(true);
    try {
      const res = await fetchWithRetry(
        `/api/conversations/${encodeURIComponent(conversationId)}?before=${encodeURIComponent(oldest.id)}`,
        { headers: authHeaders },
      );
      if (res.status === 401) {
        logout();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const older = toChatMessages(data?.messages);
      hasEarlierRef.current.set(conversationId, !!data?.hasMore);
      setHasEarlier(!!data?.hasMore);
      setChatMessages((prev) => {
        // Another chat was opened meanwhile, or the page was already added
        if (prev[0]?.id !== chatMessages[0]?.id) return prev;
        const seen = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !seen.has(m.id)), ...prev];
      });
    } catch (err) {
      console.error('Error loading earlier messages:', err);
    } finally {
      setIsLoadingEarlier(false);
    }
  }, [activeSessionId, chatMessages, isLoadingEarlier, authHeaders, logout]);

  // Keep the cache in step with what's on screen (new messages, finished answers)
  useEffect(() => {
    if (activeSessionId && !isLoading && !isConversationLoading && !isLoadError(chatMessages)) {
      conversationCacheRef.current.set(activeSessionId, chatMessages);
    }
  }, [activeSessionId, chatMessages, isLoading, isConversationLoading]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    try {
      localStorage.setItem('theme', nextTheme);
    } catch {}
  };

  const updateSession = (id: string, patch: Partial<Session>) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const updateMessage = (id: string, patch: Partial<ChatMessage>) => {
    setChatMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  // Handle sending new chat message with real-time SSE streaming
  const handleSendMessage = async (
    content: string,
    opts: {
      regenerate?: boolean;
      attachments?: Attachment[];
      mode?: 'image' | 'video';
      // Start a new chat, whichever one is open (the studios: each picture or video is its own chat)
      newChat?: boolean;
      imageOptions?: { style?: string; aspectRatio?: string };
      videoOptions?: {
        aspectRatio?: string;
        gif?: boolean;
        audio?: boolean;
        style?: 'realistic' | 'cinematic' | 'vintage' | 'animation';
        camera?: 'auto' | 'static' | 'dolly' | 'drone' | 'orbit' | 'pan';
      };
    } = {}
  ) => {
    const text = content.trim();
    const files = opts.attachments ?? [];
    // A message can be just a file (e.g. a photo with no question)
    if ((!text && !files.length) || isLoading) return;
    const sidebarText = text || files.map((f) => f.name).join(', ');
    const regenerate = !!opts.regenerate;
    const openChatId = opts.newChat ? '' : activeSessionId;
    const openMessages = opts.newChat ? [] : chatMessages;
    loadRequestRef.current++;
    setIsConversationLoading(false);
    // For a regenerate, everything after the last user message (the old answer) is replaced
    const lastUserIndex = regenerate ? chatMessages.map((m) => m.role).lastIndexOf('user') : -1;
    if (regenerate && lastUserIndex === -1) return;

    // Logged-in users get a persisted conversation; the id is created client-side on the first message
    let conversationId: string | undefined;
    if (user) {
      conversationId = openChatId || uuid();
      if (!openChatId) {
        setActiveSessionId(conversationId);
        setSessions((prev) => [
          {
            id: conversationId!,
            title: generateSmartSidebarTitle(sidebarText),
            mode: currentMode,
            timestamp: 'Just now',
            dateGroup: 'Today',
            projectId: activeProjectId,
            modelId: 'auto',
            previewSnippet: sidebarText.slice(0, 60),
          },
          ...prev,
        ]);
      } else {
        // Move the active chat to the top, like ChatGPT
        setSessions((prev) => {
          const current = prev.find((s) => s.id === conversationId);
          if (!current) return prev;
          const updated = {
            ...current,
            previewSnippet: sidebarText.slice(0, 60),
            modelId: 'auto',
            timestamp: 'Just now',
            dateGroup: 'Today' as DateGroup,
          };
          return [updated, ...prev.filter((s) => s.id !== conversationId)];
        });
      }
    }

    const history = (regenerate ? openMessages.slice(0, lastUserIndex) : openMessages)
      .filter((m) => !m.isError && (m.content.trim() || m.attachments?.length))
      .map((m) => ({
        role: m.role,
        content: m.content,
        ...(m.role === 'user' && m.attachments?.length ? { attachmentIds: m.attachments.map((a) => a.id) } : {}),
      }));

    const userMsg: ChatMessage = {
      id: `msg-${uuid()}`,
      role: 'user',
      content: text,
      ...(files.length ? { attachments: files } : {}),
      ...(opts.mode === 'image' ? { imageRequest: true, imageOptions: opts.imageOptions } : {}),
      ...(opts.mode === 'video' ? { videoRequest: true, videoOptions: opts.videoOptions } : {}),
      timestamp: formatTime(),
    };
    const assistantMsgId = `msg-${uuid()}`;
    const startedAt = Date.now();
    // Until the server says what it is doing, the page says it from what was sent
    const sentFiles = regenerate ? chatMessages[lastUserIndex]?.attachments ?? [] : files;
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: formatTime(),
      pendingSince: startedAt,
      ...(sentFiles.some((f) => f.kind === 'image')
        ? { statusLabel: 'Looking at your image' }
        : sentFiles.length
          ? { statusLabel: 'Reading your file' }
          : {}),
      // Revealed with a typing effect as it streams in
      animate: true,
    };
    setChatMessages((prev) =>
      regenerate ? [...prev.slice(0, lastUserIndex + 1), placeholder] : [...(opts.newChat ? [] : prev), userMsg, placeholder]
    );

    const abortController = new AbortController();
    streamAbortRef.current?.abort();
    streamAbortRef.current = abortController;
    setIsLoading(true);

    let accumulated = '';
    let reasoning = '';
    let thinkingStartedAt: number | undefined;
    let answeringAttempt: number | undefined;
    // A video keeps being made on the server even if this connection drops
    let makingVideo = false;
    // Tokens arrive many times per frame: they are collected and drawn once per frame, so a long
    // answer doesn't re-render the whole chat for every few characters. Any other update first
    // draws what is waiting, so the order of changes is kept.
    let pending: Partial<ChatMessage> | null = null;
    let frame = 0;
    const flush = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!pending) return;
      const patch = pending;
      pending = null;
      updateMessage(assistantMsgId, patch);
    };
    const queue = (patch: Partial<ChatMessage>) => {
      pending = { ...pending, ...patch };
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const update = (patch: Partial<ChatMessage>) => {
      flush();
      updateMessage(assistantMsgId, patch);
    };
    try {
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          message: text,
          attachmentIds: files.map((f) => f.id),
          conversationId,
          // Only a new chat is started in the open project; a saved chat keeps its own
          ...(!openChatId && activeProjectId ? { projectId: activeProjectId } : {}),
          history,
          regenerate,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          ...(opts.mode === 'image' ? { mode: 'image', imageOptions: opts.imageOptions } : {}),
          ...(opts.mode === 'video' ? { mode: 'video', videoOptions: opts.videoOptions } : {}),
        }),
        signal: abortController.signal,
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 401) logout();
        // Guest used up today's free messages: offer login, like ChatGPT
        if (res.status === 429 && data.code === 'quota_exceeded' && data.scope === 'guest') openAuthModal('login');
        // Free user out of messages: show the plans, like ChatGPT
        if (res.status === 429 && data.code === 'quota_exceeded' && data.scope === 'free' && payments) setIsUpgradeOpen(true);
        // Pictures: guests are asked to log in; a free user out of today's images sees the plans
        if (res.status === 429 && (data.code === 'image_quota_exceeded' || data.code === 'video_quota_exceeded')) {
          if (data.scope === 'guest') openAuthModal('login');
          else if (data.scope === 'free' && payments) setIsUpgradeOpen(true);
        }
        updateMessage(
          assistantMsgId,
          errorMessage(assistantMsgId, data.error || 'Something went wrong. Please try again.')
        );
        return;
      }

      let streamError: string | undefined;
      let truncated = false;
      for await (const event of readSSE<{
        chunk?: string;
        title?: string;
        meta?: { attempt: number; notice?: string };
        status?: 'searching' | 'generating_image' | 'generating_video' | 'thinking' | 'working';
        gif?: boolean;
        label?: string;
        sources?: { title: string; url: string }[];
        images?: Attachment[];
        videos?: Attachment[];
        reasoning?: string;
        error?: string;
        truncated?: boolean;
        done?: boolean;
        messageId?: string;
      }>(res.body)) {
        // The id the reply was saved under, so it can be rated right away
        if (event.messageId) update({ savedId: event.messageId });
        if (event.title && conversationId) {
          updateSession(conversationId, { title: event.title });
        }
        if (event.meta) {
          // A new attempt means the previous one failed before answering: drop its thinking
          if (answeringAttempt && answeringAttempt !== event.meta.attempt) {
            reasoning = '';
            thinkingStartedAt = undefined;
          }
          answeringAttempt = event.meta.attempt;
          update({ notice: event.meta.notice, reasoning });
        }
        if (event.status === 'searching') update({ searching: true });
        if (event.status === 'generating_image') update({ generatingImage: true, ...(event.label ? { imageLabel: event.label } : {}) });
        if (event.status === 'thinking') {
          thinkingStartedAt ??= Date.now();
          update({ thinking: true, ...(event.label ? { statusLabel: event.label } : {}) });
        }
        // What Leo is doing before the first words ("Writing the code", "Still working on it")
        if (event.status === 'working' && event.label) update({ statusLabel: event.label });
        if (event.status === 'generating_video') {
          makingVideo = true;
          update({ generatingVideo: true, videoStartedAt: startedAt, ...(event.label ? { videoLabel: event.label } : {}), ...(event.gif ? { videoGif: true } : {}) });
        }
        // A picture that comes after the answer's text was drawn from that answer: it goes last
        if (event.images) update({ attachments: event.images, generatingImage: false, ...(accumulated ? { imagesAfterText: true } : {}) });
        if (event.videos) {
          makingVideo = false;
          update({ attachments: event.videos, generatingVideo: false });
        }
        if (event.sources) update({ sources: event.sources });
        if (event.reasoning) {
          thinkingStartedAt ??= Date.now();
          reasoning += event.reasoning;
          queue({ reasoning });
        }
        if (event.chunk) {
          // First answer token ends the "Thinking" phase
          const thinkingMs =
            !accumulated && thinkingStartedAt ? Date.now() - thinkingStartedAt : undefined;
          accumulated += event.chunk;
          makingVideo = false;
          queue({ content: accumulated, searching: false, generatingImage: false, generatingVideo: false, ...(thinkingMs ? { thinkingMs } : {}) });
        }
        if (event.error) streamError = event.error;
        if (event.truncated) truncated = true;
        if (event.done) break;
      }

      if (streamError && !accumulated) {
        update(errorMessage(assistantMsgId, streamError));
        return;
      }

      const artifacts = extractArtifacts(accumulated, assistantMsgId);
      update({
        content: accumulated,
        artifacts,
        latencyMs: Date.now() - startedAt,
        ...(truncated && !streamError
          ? { content: `${accumulated}\n\n⚠️ This answer was too long and got cut off. Type "continue" to get the rest.` }
          : {}),
        ...(streamError ? { content: `${accumulated}\n\n⚠️ ${streamError}` } : {}),
      });

      if (artifacts.length > 0) {
        setActiveArtifact(artifacts[0]);
        if (!isMobile) setIsArtifactPanelOpen(true);
      }

      if (!user) {
        guestRepliesRef.current++;
        if (guestRepliesRef.current >= GUEST_NUDGE_AFTER_REPLIES && !guestNudgeShownRef.current) {
          guestNudgeShownRef.current = true;
          openAuthModal('register');
        }
      }
    } catch (err) {
      flush();
      if (abortController.signal.aborted) {
        // User pressed stop / switched chats: keep the partial answer
        if (!accumulated) {
          setChatMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
        }
        return;
      }
      console.error('Chat error:', err);
      // The clip is still being made and saved to this chat: keep showing progress (it is picked up when ready)
      if (makingVideo && conversationId) return;
      updateMessage(
        assistantMsgId,
        accumulated
          ? { content: `${accumulated}\n\n⚠️ Connection lost before the answer finished.` }
          : errorMessage(assistantMsgId, 'Could not reach Ask Leo. Check your connection and try again.')
      );
    } finally {
      flush();
      if (streamAbortRef.current === abortController) streamAbortRef.current = null;
      setIsLoading(false);
      void refreshUsage();
    }
  };

  // A video still being made (chat reopened, or the stream dropped): check the chat until the clip is saved
  const videoPending = !isLoading && !!activeSessionId && chatMessages.some((m) => m.generatingVideo);
  useEffect(() => {
    if (!videoPending || !activeSessionId) return;
    const id = activeSessionId;
    const timer = setInterval(() => {
      void loadConversationMessages(id, { silent: true }).then(() => refreshUsage());
    }, 10_000);
    return () => clearInterval(timer);
  }, [videoPending, activeSessionId, loadConversationMessages, refreshUsage]);

  // New chat is purely client-side until the first message is sent: no empty rows in the database
  const handleNewSession = () => {
    resetToNewChat();
    setActiveProjectId(null);
    setIsLibraryOpen(false);
    setStudio(null);
    setHomeRequest(null);
  };

  const handleOpenStudio = (kind: Studio) => {
    // Already there with a picture or video on its way: opening it again must not stop that
    if (studio === kind && (isLoading || videoPending)) return;
    handleNewSession();
    setStudio(kind);
  };

  // Home, optionally with the message box set to a mode or filled with an idea, or at "Trending"
  const openHome = (request: { mode?: ComposerMode | null; explore?: boolean; preset?: Preset } = {}) => {
    const mode = request.preset?.mode ?? request.mode ?? null;
    closeMobileSidebar();
    // Pictures and videos are made for an account
    if (!user && (mode === 'image' || mode === 'video')) return openAuthModal('login');
    if ((mode === 'image' || mode === 'video') && !request.preset) return handleOpenStudio(mode);
    handleNewSession();
    setHomeRequest({ ...request, mode, id: Date.now() });
  };

  const handleOpenLibrary = () => {
    resetToNewChat();
    setHomeRequest(null);
    setActiveProjectId(null);
    setStudio(null);
    setIsLibraryOpen(true);
  };

  // Opens a project's page (instructions, files, chats); typing there starts a chat in it
  const handleSelectProject = (id: string) => {
    resetToNewChat();
    setHomeRequest(null);
    setActiveProjectId(id);
    setIsLibraryOpen(false);
    setStudio(null);
  };

  const handleProjectChanged = (patch: Partial<Project> & { id: string }) => {
    setProjects((prev) => prev.map((p) => (p.id === patch.id ? { ...p, ...patch } : p)));
  };

  // The project is gone; its chats were kept and move back to the chat list
  const handleProjectDeleted = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setSessions((prev) => prev.map((s) => (s.projectId === id ? { ...s, projectId: null } : s)));
    if (activeProjectId === id) setActiveProjectId(null);
  };

  const handleMoveToProject = async (id: string, projectId: string | null) => {
    const before = sessions.find((s) => s.id === id)?.projectId ?? null;
    updateSession(id, { projectId });
    // The open chat moved: the header shows its new project
    if (id === activeSessionId) setActiveProjectId(projectId);
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setProjectRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Error moving conversation:', err);
      updateSession(id, { projectId: before });
      if (id === activeSessionId) setActiveProjectId(before);
    }
  };

  const handleDeleteSession = async (id: string) => {
    conversationCacheRef.current.delete(id);
    const previous = sessions;
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) resetToNewChat();

    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      // 404 means it's already gone (e.g. never got saved), which is fine
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('Error deleting conversation:', err);
      setSessions(previous);
    }
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    updateSession(id, { pinned });
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ pinned }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('Error pinning conversation:', err);
      updateSession(id, { pinned: !pinned });
    }
  };

  // Thumbs up / down on a reply (clicking the same one again takes it back)
  const handleFeedback = async (message: ChatMessage, rating: 'up' | 'down' | null) => {
    const savedId = message.savedId ?? message.id;
    if (!activeSessionId) return;
    const previous = message.feedback;
    updateMessage(message.id, { feedback: rating ?? undefined });
    try {
      const res = await fetch(
        `/api/conversations/${encodeURIComponent(activeSessionId)}/messages/${encodeURIComponent(savedId)}/feedback`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({ rating }),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('Error saving feedback:', err);
      updateMessage(message.id, { feedback: previous });
    }
  };

  const handleRenameSession = async (id: string, title: string) => {
    const oldTitle = sessions.find((s) => s.id === id)?.title;
    updateSession(id, { title });
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error('Error renaming conversation:', err);
      if (oldTitle !== undefined) updateSession(id, { title: oldTitle });
    }
  };

  const handleSelectSession = (id: string) => {
    setHomeRequest(null);
    setIsLibraryOpen(false);
    setStudio(null);
    if (id === activeSessionId && !isLoadError(chatMessages)) return;
    stopStreaming();
    setActiveSessionId(id);
    // Show the chat immediately if we've opened it before (refresh quietly in the background);
    // otherwise show a loading skeleton, never the empty "new chat" screen
    const cached = conversationCacheRef.current.get(id);
    setChatMessages(cached ?? []);
    setHasEarlier(!!cached && !!hasEarlierRef.current.get(id));
    setIsConversationLoading(!cached);
    setActiveArtifact(null);
    setIsArtifactPanelOpen(false);
    const session = sessions.find((s) => s.id === id);
    // A chat inside a project keeps the project open (its name shows in the header)
    setActiveProjectId(session?.projectId ?? null);
    if (session) {
      setCurrentMode(session.mode);
    }
    loadConversationMessages(id, { silent: !!cached });
  };

  const handleRegenerate = () => {
    const lastUser = [...chatMessages].reverse().find((m) => m.role === 'user');
    if (lastUser)
      void handleSendMessage(lastUser.content, {
        regenerate: true,
        attachments: lastUser.attachments,
        // A picture asked for with "Create image" is created again, not answered in text
        ...(lastUser.imageRequest ? { mode: 'image' as const, imageOptions: lastUser.imageOptions } : {}),
        ...(lastUser.videoRequest ? { mode: 'video' as const, videoOptions: lastUser.videoOptions } : {}),
      });
  };

  // Global Keyboard Shortcuts (Ctrl/Cmd + K, B, Shift+O, \)
  const onNewChatShortcut = useEffectEvent(() => {
    openHome();
  });
  // Phones (or a narrow window): the sidebar is a drawer, so the shortcut opens / closes it
  const onSidebarShortcut = useEffectEvent(() => {
    if (isMobile) setIsMobileSidebarOpen((prev) => !prev);
    else setIsSidebarCollapsed((prev) => !prev);
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (isNewChatShortcut(e)) {
        e.preventDefault();
        onNewChatShortcut();
      } else if (e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'b') {
        e.preventDefault();
        onSidebarShortcut();
      } else if (e.key === '\\') {
        e.preventDefault();
        setIsArtifactPanelOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Messages left today, shown near the input when running low
  useEffect(() => {
    void refreshUsage();
  }, [refreshUsage]);

  // The open chat's own project (it may load after the chat, e.g. a chat opened from its URL)
  const activeSession = activeSessionId ? sessions.find((s) => s.id === activeSessionId) : undefined;
  const shownProjectId = activeSession ? (activeSession.projectId ?? null) : activeProjectId;
  const activeProject = shownProjectId ? projects.find((p) => p.id === shownProjectId) : undefined;

  // Keep the URL in step with what is open (signed-in users; guests have nothing saved to link to)
  const currentUrl = routeUrl(
    isLibraryOpen ? { library: true } : studio ? { studio } : activeSessionId ? { chat: activeSessionId } : activeProjectId ? { project: activeProjectId } : {},
  );
  const routeReadyRef = useRef(false);
  useEffect(() => {
    if (!userId || !routeReadyRef.current) return;
    if (window.location.pathname + window.location.search !== currentUrl) window.history.pushState(null, '', currentUrl);
  }, [currentUrl, userId]);

  // Opens what a URL points to: on page load, and on the browser's back / forward buttons
  const openRoute = useEffectEvent((route: Route) => {
    if (route.chat) handleSelectSession(route.chat);
    else if (route.project) handleSelectProject(route.project);
    else if (route.library) handleOpenLibrary();
    else if (route.studio) handleOpenStudio(route.studio);
    else if (activeSessionId || activeProjectId || isLibraryOpen || isStudioOpen) handleNewSession();
  });
  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from the URL (an external system) once on load
    openRoute(readRoute(window.location.search));
    routeReadyRef.current = true;
    const onPopState = () => openRoute(readRoute(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [userId]);
  const activeChatTitle = sessions.find((s) => s.id === activeSessionId)?.title;

  const isHome = !isLibraryOpen && !isStudioOpen && !activeSessionId && !activeProject && !chatMessages.length && !isConversationLoading;

  // Code or documents in this chat that the canvas can open
  const hasCanvasItems = chatMessages.some((m) => m.artifacts?.length);

  // Phones: the home screen has its own header, so the search box opens from the sidebar
  const isPhoneHome = isMobile && isHome;
  const headerSearch = (
    <HeaderSearch
      sessions={sessions}
      activeSessionId={activeSessionId}
      onOpenChat={handleSelectSession}
      onPreset={(preset) => openHome({ preset })}
      open={isSearchOpen}
      onOpenChange={setIsSearchOpen}
      hideButton={isPhoneHome}
    />
  );

  // Abort any in-flight stream when the page unmounts
  useEffect(() => stopStreaming, [stopStreaming]);

  return (
    <div className="flex h-[var(--app-height,100dvh)] w-full bg-leo-bg text-leo-text overflow-hidden font-sans transition-colors duration-200">
      {/* 1. Collapsible Minimal Sidebar with User Auth */}
      <Sidebar
        isHome={isHome}
        activeCreate={studio ?? undefined}
        onOpenHome={(mode) => openHome({ mode })}
        onExplore={() => openHome({ explore: true })}
        sessions={sessions}
        isLoadingSessions={isSessionsLoading}
        activeSessionId={isStudioOpen ? '' : activeSessionId}
        onSelectSession={(id) => {
          handleSelectSession(id);
          closeMobileSidebar();
        }}
        onNewSession={() => openHome()}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onTogglePin={handleTogglePin}
        isCollapsed={isSidebarCollapsed && !isMobile}
        isMobile={isMobile}
        mobileOpen={isMobileSidebarOpen}
        onCloseMobile={closeMobileSidebar}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        onOpenSettings={() => {
          closeMobileSidebar();
          setIsSettingsOpen(true);
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        projects={projects}
        activeProjectId={isLibraryOpen ? null : shownProjectId}
        onSelectProject={(id) => {
          handleSelectProject(id);
          closeMobileSidebar();
        }}
        onNewProject={() => {
          closeMobileSidebar();
          setIsNewProjectOpen(true);
        }}
        onMoveToProject={handleMoveToProject}
        isLibraryOpen={isLibraryOpen}
        onOpenLibrary={() => {
          handleOpenLibrary();
          closeMobileSidebar();
        }}
        onOpenSearch={
          isPhoneHome
            ? () => {
                closeMobileSidebar();
                setIsSearchOpen(true);
              }
            : undefined
        }
        onUpgrade={
          upgradeHandler &&
          (() => {
            closeMobileSidebar();
            upgradeHandler();
          })
        }
      />

      {/* Main Center Stage */}
      <div className="relative flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-leo-bg">
        {/* 2. Header Bar */}
        {isPhoneHome && <div className="absolute inset-x-0 top-[env(safe-area-inset-top)] z-40">{headerSearch}</div>}
        {/* The studio has its own header */}
        <div className={isStudioOpen ? 'hidden' : 'contents'}>
        <HeaderBar
          currentMode={currentMode}
          isArtifactPanelOpen={isArtifactPanelOpen}
          onToggleArtifactPanel={() => setIsArtifactPanelOpen(!isArtifactPanelOpen)}
          hasArtifacts={hasCanvasItems}
          chatTitle={isLibraryOpen ? 'Library' : studio ? (studio === 'image' ? 'Image studio' : 'Video studio') : activeProject ? (activeChatTitle ? `${activeProject.name} › ${activeChatTitle}` : activeProject.name) : activeChatTitle}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          // On phones the header always shows the "open menu" button, logo and new-chat button
          isSidebarCollapsed={isMobile || isSidebarCollapsed}
          onToggleSidebar={() =>
            isMobile ? setIsMobileSidebarOpen(true) : setIsSidebarCollapsed(!isSidebarCollapsed)
          }
          onNewSession={() => openHome()}
          isHome={isHome}
          search={!isPhoneHome && headerSearch}
        />
        </div>

        {/* 3. Center Workspace */}
        <main className="flex-1 flex overflow-hidden relative">
          {isLibraryOpen ? (
            <LibraryView onOpenChat={handleSelectSession} />
          ) : studio === 'video' ? (
            <VideoStudio
              messages={chatMessages}
              isLoading={isLoading}
              onGenerate={(prompt, request) => void handleSendMessage(prompt, { ...request, mode: 'video', newChat: true })}
              // Changes a finished video: the next video of the same chat
              onEdit={(prompt, request) => void handleSendMessage(prompt, { ...request, mode: 'video' })}
              onRegenerate={(prompt, request) => void handleSendMessage(prompt, { ...request, mode: 'video', regenerate: true })}
              onUpgrade={upgradeHandler}
              onBack={() => openHome()}
              onOpenChat={activeSessionId ? () => handleSelectSession(activeSessionId) : undefined}
            />
          ) : studio === 'image' ? (
            <ImageStudio
              messages={chatMessages}
              isLoading={isLoading}
              usage={usage}
              onGenerate={(prompt, options) => void handleSendMessage(prompt, { ...options, mode: 'image', newChat: true })}
              onEdit={(prompt, options) => void handleSendMessage(prompt, { ...options, mode: 'image' })}
              // The clip is made in the picture's chat, which shows its progress
              onAnimate={(prompt, image) => {
                setStudio(null);
                void handleSendMessage(prompt, { mode: 'video', attachments: [image], videoOptions: { audio: true } });
              }}
              onRegenerate={handleRegenerate}
              onStop={stopStreaming}
              onUpgrade={upgradeHandler}
              onBack={() => openHome()}
              onOpenChat={activeSessionId ? () => handleSelectSession(activeSessionId) : undefined}
            />
          ) : (
          <ChatWorkspace
            messages={chatMessages}
            onSendMessage={handleSendMessage}
            onRegenerate={handleRegenerate}
            // Saved chats only (guests' chats aren't stored)
            onFeedback={user && activeSessionId ? handleFeedback : undefined}
            onStop={stopStreaming}
            usage={usage}
            onLogin={() => openAuthModal('login')}
            onUpgrade={upgradeHandler}
            canAttach={!!user}
            activeArtifact={activeArtifact}
            onSelectArtifact={(art) => setActiveArtifact(art)}
            isArtifactPanelOpen={isArtifactPanelOpen}
            onToggleArtifactPanel={() => setIsArtifactPanelOpen(!isArtifactPanelOpen)}
            isLoading={isLoading}
            isConversationLoading={isConversationLoading}
            hasEarlierMessages={!!activeSessionId && hasEarlier}
            isLoadingEarlier={isLoadingEarlier}
            onLoadEarlier={loadEarlierMessages}
            emptyState={
              activeProject && !activeSessionId ? (
                <ProjectOverview
                  key={activeProject.id}
                  projectId={activeProject.id}
                  refreshKey={projectRefreshKey}
                  onOpenChat={handleSelectSession}
                  onChanged={handleProjectChanged}
                  onDeleted={handleProjectDeleted}
                />
              ) : undefined
            }
            homeRequest={homeRequest}
            onOpenVideoStudio={() => openHome({ mode: 'video' })}
            homeHeader={<MobileHeader onOpenMenu={() => setIsMobileSidebarOpen(true)} onUpgrade={upgradeHandler} />}
            onExploring={setIsExploring}
            inputPlaceholder={activeProject && !activeSessionId ? `New chat in ${activeProject.name}…` : undefined}
          />
          )}
        </main>

        {/* Phones: a chat has its message box at the bottom instead, the studios their Generate button */}
        {(isHome || isLibraryOpen) && (
          <MobileNav
            active={isLibraryOpen ? 'library' : isExploring ? 'explore' : 'home'}
            onHome={() => openHome()}
            onExplore={() => openHome({ explore: true })}
            onCreate={(mode) => openHome({ mode })}
            onLibrary={() => (user ? handleOpenLibrary() : openAuthModal('login'))}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}
      </div>

      {/* Raycast / Linear Style Command Palette (Cmd+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNewSession={() => openHome()}
        onToggleArtifactPanel={() => setIsArtifactPanelOpen(!isArtifactPanelOpen)}
        onToggleSidebar={() =>
          isMobile ? setIsMobileSidebarOpen((prev) => !prev) : setIsSidebarCollapsed((prev) => !prev)
        }
        onOpenSettings={() => setIsSettingsOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Platform Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onUpgrade={upgradeHandler}
      />

      {/* Plans & payment (Razorpay) */}
      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={() => {
          setIsUpgradeOpen(false);
          void refreshUsage();
        }}
      />

      {/* New project: opened from the sidebar */}
      {isNewProjectOpen && (
        <NewProjectModal
          onClose={closeNewProject}
          onCreated={(project) => {
            setIsNewProjectOpen(false);
            setProjects((prev) => [project, ...prev]);
            handleSelectProject(project.id);
          }}
        />
      )}

      {/* Authentication & User Account Modal */}
      {!user && isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={closeAuthModal}
          initialTab={initialAuthTab}
          theme={theme}
        />
      )}
    </div>
  );
}

function LeogixRoot() {
  const { user } = useAuth();
  return <LeogixApp key={user?.id ?? 'guest'} />;
}

// AuthProvider lives in the root layout, so the session survives moving between pages
export default function Home() {
  return <LeogixRoot />;
}
