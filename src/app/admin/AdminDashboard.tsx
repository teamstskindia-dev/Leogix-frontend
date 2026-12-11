'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bot,
  Calendar,
  Check,
  CircleDollarSign,
  Coins,
  Copy,
  Cpu,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Film,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  Plus,
  Receipt,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';

interface ModelUse {
  model: string;
  requests: number;
}

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: string;
  plan: string;
  planExpiresAt: string | null;
  createdAt: string;
  requests: number;
  costUsd: number;
  inputTokens: number;
  outputTokens: number;
  models: ModelUse[];
  lastActiveAt: string | null;
}

interface ModelRow {
  model: string;
  requests: number;
  costUsd: number;
  inputTokens: number;
  outputTokens: number;
}

interface Overview {
  since: string;
  days: number;
  totals: { requests: number; costUsd: number; inputTokens: number; outputTokens: number; users: number; activeUsers: number };
  byModel: ModelRow[];
  users: UserRow[];
  guests: Omit<UserRow, 'id' | 'email' | 'name' | 'role' | 'plan' | 'planExpiresAt' | 'createdAt'>;
}

interface RequestRow {
  id: string;
  createdAt: string;
  user: { id: string; email: string; name: string | null } | null;
  tier: string;
  model: string;
  taskType: string;
  complexity: string;
  // The closest pgvector prompt type; routed = one of its five models answered
  promptType?: string | null;
  promptTypeSimilarity?: number | null;
  promptTypeRouted?: boolean;
  status: string;
  errorKind: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  estCostUsd: number;
  latencyMs: number | null;
  prompt: string | null;
}

interface MediaItem {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'gif';
  mimeType: string;
  size: number;
  prompt: string | null;
  createdAt: string;
  user: { id: string; email: string; name: string | null; avatarUrl: string | null } | null;
  conversationId: string | null;
  conversationTitle: string | null;
}

interface MediaStats {
  total: number;
  images: number;
  videos: number;
  gifs: number;
  creators: number;
}

interface WalletData {
  configured: boolean;
  balance: number | null;
  totalCredits: number | null;
  totalUsage: number | null;
  limit: number | null;
  limitRemaining: number | null;
  usageDaily: number | null;
  usageWeekly: number | null;
  usageMonthly: number | null;
  isFreeTier: boolean;
  keyLabel: string | null;
  dbTotalUsage?: number | null;
  dbTotalRequests?: number | null;
  error?: string;
  updatedAt: string;
}

interface TransactionItem {
  id: string;
  type: 'credit' | 'debit';
  category: string;
  amountUsd: number;
  rawAmount: number;
  currency: string;
  date: string;
  status: string;
  description: string;
  referenceId: string;
  user: { id: string; email: string; name: string | null } | null;
  details?: {
    model?: string;
    taskType?: string;
    inputTokens?: number;
    outputTokens?: number;
    latencyMs?: number;
    errorKind?: string | null;
    prompt?: string | null;
    orderId?: string;
    paymentId?: string;
    plan?: string;
    periodDays?: number;
    provider?: string;
    type?: string;
    note?: string;
  };
}

interface TransactionSummary {
  totalCreditsUsd: number;
  totalDebitsUsd: number;
  netFlowUsd: number;
  creditsCount: number;
  debitsCount: number;
  openRouterTotalCredits?: number | null;
  openRouterTotalUsage?: number | null;
  openRouterBalance?: number | null;
  openRouterUsageMonthly?: number;
  openRouterUsageWeekly?: number;
  openRouterUsageDaily?: number;
  // Recharges entered by admins (all time), compared with OpenRouter's own total bought
  recordedRechargesUsd?: number;
  recordedRechargesCount?: number;
}

type Section = 'overview' | 'wallet' | 'users' | 'media' | 'models' | 'requests';
type RequestScope = { id: string; label: string } | null;

const NAV: { id: Section; label: string; icon: React.ElementType; hint: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, hint: 'Spend, usage and activity at a glance' },
  { id: 'wallet', label: 'Wallet & Ledger', icon: Wallet, hint: 'OpenRouter balance, limits & transaction history' },
  { id: 'users', label: 'Users', icon: Users, hint: 'Every account with its spend and the models it used' },
  { id: 'media', label: 'Generated media', icon: Sparkles, hint: 'All images, videos and GIFs generated across all users' },
  { id: 'models', label: 'Models', icon: Cpu, hint: 'Which AI models answered and what each one cost' },
  { id: 'requests', label: 'Prompts & charges', icon: ScrollText, hint: 'Every AI answer: prompt, model, tokens and charge' },
];

const RANGES = [7, 30, 90, 365];
const PAGE_SIZE = 100;

// Formatting helpers
const usd = (n: number | null | undefined) => {
  if (n === null || n === undefined) return '—';
  if (n === 0) return '$0';
  return `$${n.toFixed(n < 0.01 ? 5 : n < 1 ? 4 : 2)}`;
};
const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString());

/**
 * Videos are billed per second and images per picture, so their requests have no tokens (the
 * usage box showed 0 / 0 / 0). What to show instead: the backend logs a video's shape and length
 * as "16:9 4s" and an image's style ("photo") in `complexity`. Null for chat requests.
 */
function mediaCharge(taskType: string | undefined, style: string | undefined, cost: number | null | undefined) {
  if (taskType === 'video_generation') {
    const m = /^(\S+)\s+(\d+(?:\.\d+)?)s$/.exec(style?.trim() ?? '');
    const seconds = m ? Number(m[2]) : null;
    return {
      note: 'Videos are billed per second of video, not per token.',
      items: [
        { label: 'Length', value: seconds ? `${seconds}s` : '—' },
        { label: 'Shape', value: m?.[1] ?? '—' },
        { label: 'Price per second', value: seconds && cost ? `${usd(cost / seconds)}/s` : '—' },
      ],
    };
  }
  if (taskType === 'image_generation') {
    return {
      note: 'Images are billed per picture, not per token.',
      items: [
        { label: 'Style', value: style?.trim() || '—' },
        { label: 'Billed', value: 'Per image' },
      ],
    };
  }
  return null;
}
const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n));
const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const date = (iso: string) => new Date(iso).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
const shortModel = (id: string) => id.split('/').pop() ?? id;
const initials = (name: string | null, email: string) => (name || email).slice(0, 2).toUpperCase();

const isPro = (u: Pick<UserRow, 'plan' | 'planExpiresAt'>) =>
  u.plan === 'pro' && (!u.planExpiresAt || new Date(u.planExpiresAt) > new Date());

async function getJson<T>(url: string): Promise<{ data?: T; status: number; error?: string }> {
  const res = await fetch(url, { cache: 'no-store' });
  const body = (await res.json().catch(() => ({}))) as { error?: string } & T;
  return res.ok ? { data: body as T, status: res.status } : { status: res.status, error: body.error };
}

// ---------- UI Building Blocks ----------

const th = 'px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400 whitespace-nowrap';
const td = 'px-4 py-3 align-top whitespace-nowrap';
const tdNum = `${td} text-right tabular-nums`;
const rowHover = 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors';

function Panel({
  title,
  subtitle,
  right,
  children,
  flush = true,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18181b] shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
        </div>
        {right}
      </div>
      <div className={flush ? 'overflow-x-auto' : 'p-5'}>{children}</div>
    </section>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  badge,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ElementType;
  tone: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18181b] p-4 shadow-xs sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</div>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-4.5 w-4.5" />
        </span>
      </div>
      <div className="mt-2 text-lg font-semibold tabular-nums tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">{value}</div>
      <div className="mt-1 flex items-center justify-between gap-2">
        {hint && <span className="text-xs text-zinc-500 dark:text-zinc-400">{hint}</span>}
        {badge}
      </div>
    </div>
  );
}

function ModelChips({ models }: { models: ModelUse[] }) {
  if (!models.length) return <span className="text-zinc-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {models.slice(0, 3).map((m) => (
        <span
          key={m.model}
          title={`${m.model}: ${m.requests} answer(s)`}
          className="rounded-md bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-300"
        >
          {shortModel(m.model)} · {m.requests}
        </span>
      ))}
      {models.length > 3 && <span className="text-[11px] text-zinc-500">+{models.length - 3} more</span>}
    </div>
  );
}

function Avatar({ name, email, size = 'h-8 w-8 text-xs' }: { name: string | null; email: string; size?: string }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-orange-100 font-semibold text-orange-700 dark:bg-orange-950/70 dark:text-orange-300`}>
      {initials(name, email)}
    </span>
  );
}

function StatusBadge({ status, errorKind }: { status: string; errorKind: string | null }) {
  const tone =
    status === 'success' || status === 'completed' || status === 'paid'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
      : status === 'aborted'
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400';
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`} title={errorKind ?? undefined}>
      {status === 'aborted' ? 'stopped' : status}
    </span>
  );
}

/**
 * OpenRouter's API gives only the all-time total bought, never each top-up's date: admins copy each
 * recharge from OpenRouter's Credits page here, and this shows whether the records add up to that total.
 */
function RechargePanel({ openRouterTotal, recordedUsd, recordedCount, onSaved }: {
  openRouterTotal: number | null;
  recordedUsd: number;
  recordedCount: number;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [paidAt, setPaidAt] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const missing = openRouterTotal === null ? null : Number((openRouterTotal - recordedUsd).toFixed(2));
  const matches = missing !== null && Math.abs(missing) < 0.01;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountUsd = Number(amount);
    if (!paidAt || !(amountUsd > 0)) return setError('Enter the date & time and the amount from OpenRouter.');
    setSaving(true);
    setError(null);
    try {
      // The datetime input is in the admin's own time zone, the same one OpenRouter's page shows
      const res = await fetch('/api/admin/recharges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountUsd, paidAt: new Date(paidAt).toISOString(), reference: reference.trim() || undefined }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setError(body.error || 'Could not save the recharge.');
      setPaidAt('');
      setAmount('');
      setReference('');
      setOpen(false);
      onSaved();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const input = 'rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';
  return (
    <div className="mb-4 rounded-xl bg-sky-50 px-3 py-2.5 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-start gap-1.5">
          <Wallet className="mt-px h-3.5 w-3.5 shrink-0" />
          <span>
            {matches ? (
              <>
                <Check className="mr-0.5 inline h-3 w-3" /> Recharges match OpenRouter: {recordedCount} recorded, {usd(recordedUsd)} in total.
              </>
            ) : missing !== null && missing > 0 ? (
              <>
                {usd(missing)} of the {usd(openRouterTotal)} bought on OpenRouter isn&apos;t recorded here yet. Add each recharge from the{' '}
                <a href="https://openrouter.ai/credits" target="_blank" rel="noreferrer" className="font-semibold underline">OpenRouter Credits page</a>{' '}
                (OpenRouter&apos;s API doesn&apos;t give recharge dates).
              </>
            ) : missing !== null ? (
              <>Recorded recharges ({usd(recordedUsd)}) are more than OpenRouter&apos;s total bought ({usd(openRouterTotal)}): check for a duplicate.</>
            ) : (
              <>Recharges are copied from the OpenRouter Credits page (OpenRouter&apos;s API doesn&apos;t give their dates). {recordedCount} recorded, {usd(recordedUsd)} in total.</>
            )}
          </span>
        </p>
        {!open && (
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-3 w-3" /> Add recharge
          </button>
        )}
      </div>
      {open && (
        <form onSubmit={save} className="mt-2.5 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase text-sky-700 dark:text-sky-300">Date & time (as on OpenRouter)</span>
            <input type="datetime-local" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase text-sky-700 dark:text-sky-300">Amount (USD)</span>
            <input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${input} w-24`} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase text-sky-700 dark:text-sky-300">Invoice / receipt (optional)</span>
            <input value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} className={`${input} w-40`} />
          </label>
          <button type="submit" disabled={saving} className="rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => { setOpen(false); setError(null); }} className="rounded-lg px-2 py-1.5 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-300">
            Cancel
          </button>
          {error && <span className="w-full text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</span>}
        </form>
      )}
    </div>
  );
}

function Empty({ text, cols }: { text: string; cols: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-10 text-center text-sm text-zinc-500">
        <Inbox className="mx-auto mb-2 h-5 w-5 text-zinc-400" />
        {text}
      </td>
    </tr>
  );
}

function TableSkeletonRows({ cols, rows = 5 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="animate-pulse">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className={td}>
              <div className={`h-3.5 rounded bg-zinc-200/70 dark:bg-zinc-800 ${c === 0 ? 'w-28' : c === cols - 1 ? 'w-14' : 'w-20'}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

const formatBytes = (bytes: number) => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ---------- Media Lightbox Modal ----------

function MediaCard({
  item,
  onPreview,
  onCopyPrompt,
  onDownload,
  onUserClick,
  copied,
}: {
  item: MediaItem;
  onPreview: (item: MediaItem) => void;
  onCopyPrompt: (prompt: string | null, id: string) => void;
  onDownload: (item: MediaItem) => void;
  onUserClick: (user: { id: string; label: string }) => void;
  copied: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);

  const isVideo = item.kind === 'video';
  const isGif = item.kind === 'gif';

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs transition-all duration-200 hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-[#18181b] dark:hover:border-zinc-700">
      <div
        className="relative aspect-4/3 w-full cursor-pointer overflow-hidden bg-zinc-950"
        onClick={() => onPreview(item)}
        onMouseEnter={() => {
          if (isVideo && videoRef.current) {
            videoRef.current.play().catch(() => {});
            setIsPlaying(true);
          }
        }}
        onMouseLeave={() => {
          if (isVideo && videoRef.current) {
            videoRef.current.pause();
            setIsPlaying(false);
          }
        }}
      >
        {isVideo ? (
          <video
            ref={videoRef}
            src={`/api/admin/media/${item.id}/content`}
            muted
            loop
            playsInline
            preload="metadata"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={`/api/admin/media/${item.id}/content`}
            alt={item.prompt || item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        )}

        <span
          className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md shadow-xs ${
            isVideo ? 'bg-violet-600/90' : isGif ? 'bg-emerald-600/90' : 'bg-sky-600/90'
          }`}
        >
          {isVideo ? <Film className="h-2.5 w-2.5" /> : isGif ? <Sparkles className="h-2.5 w-2.5" /> : <ImageIcon className="h-2.5 w-2.5" />}
          {isVideo ? 'VIDEO' : isGif ? 'GIF' : 'IMAGE'}
        </span>

        {isVideo && (
          <div className="absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-xs transition-transform group-hover:scale-110">
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="ml-0.5 h-3 w-3 fill-current" />}
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-semibold text-zinc-900 shadow-lg transition-transform group-hover:scale-105 dark:bg-zinc-900/95 dark:text-zinc-50">
            <Eye className="h-3.5 w-3.5" /> Preview & Details
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          {item.user ? (
            <button
              onClick={() => onUserClick({ id: item.user!.id, label: item.user!.email })}
              className="flex min-w-0 items-center gap-2 text-left hover:opacity-80 transition-opacity"
              title={`Filter media by ${item.user.email}`}
            >
              <Avatar name={item.user.name} email={item.user.email} size="h-6 w-6 text-[10px]" />
              <div className="min-w-0">
                <span className="truncate block text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:text-orange-600 dark:hover:text-orange-400">
                  {item.user.name || item.user.email.split('@')[0]}
                </span>
              </div>
            </button>
          ) : (
            <span className="text-xs text-zinc-500">Deleted user</span>
          )}
          <span className="shrink-0 text-[10px] tabular-nums text-zinc-400">{date(item.createdAt)}</span>
        </div>

        <div className="relative rounded-xl bg-zinc-50 p-2.5 text-xs dark:bg-zinc-900/70 border border-zinc-100 dark:border-zinc-800">
          <p className="line-clamp-2 text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans" title={item.prompt || 'No prompt stored'}>
            {item.prompt ? `"${item.prompt}"` : <span className="italic text-zinc-400">No prompt recorded</span>}
          </p>
          {item.prompt && (
            <div className="mt-1.5 flex items-center justify-between border-t border-zinc-200/60 pt-1.5 dark:border-zinc-800">
              <span className="text-[10px] text-zinc-400">Original Prompt</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCopyPrompt(item.prompt, item.id);
                }}
                className="inline-flex items-center gap-1 text-[10px] font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400"
              >
                {copied ? <><Check className="h-3 w-3 text-emerald-500" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-zinc-800/80 text-[11px] text-zinc-500">
          <span className="truncate max-w-[130px]" title={item.conversationTitle || 'Chat conversation'}>
            {item.conversationTitle ? `💬 ${item.conversationTitle}` : 'Direct chat'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span className="tabular-nums font-mono text-[10px] text-zinc-400">{formatBytes(item.size)}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDownload(item);
              }}
              title="Download file"
              className="rounded-md p-1 hover:bg-zinc-100 text-zinc-500 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MediaLightboxModal({
  item,
  onClose,
  onCopyPrompt,
  onDownload,
  onUserClick,
  copied,
}: {
  item: MediaItem;
  onClose: () => void;
  onCopyPrompt: (prompt: string | null, id: string) => void;
  onDownload: (item: MediaItem) => void;
  onUserClick: (user: { id: string; label: string }) => void;
  copied: boolean;
}) {
  const isVideo = item.kind === 'video';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col lg:flex-row w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-1 items-center justify-center bg-zinc-950 p-2 sm:p-4 min-h-[300px] lg:min-h-[500px]">
          {isVideo ? (
            <video
              src={`/api/admin/media/${item.id}/content`}
              controls
              autoPlay
              playsInline
              className="max-h-[75vh] w-full rounded-xl object-contain shadow-md"
            />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={`/api/admin/media/${item.id}/content`}
              alt={item.prompt || item.name}
              className="max-h-[75vh] w-full rounded-xl object-contain shadow-md"
            />
          )}
        </div>

        <div className="flex w-full lg:w-96 flex-col justify-between border-t lg:border-t-0 lg:border-l border-zinc-200 p-5 dark:border-zinc-800 bg-white dark:bg-[#18181b] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                {item.kind.toUpperCase()}
              </span>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Created by</span>
              {item.user ? (
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Avatar name={item.user.name} email={item.user.email} size="h-7 w-7 text-xs" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{item.user.name || item.user.email}</div>
                      <div className="text-[11px] text-zinc-500">{item.user.email}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onUserClick({ id: item.user!.id, label: item.user!.email });
                      onClose();
                    }}
                    className="shrink-0 text-xs font-medium text-orange-600 hover:underline dark:text-orange-400"
                  >
                    All media →
                  </button>
                </div>
              ) : (
                <div className="text-xs text-zinc-500">Deleted user account</div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Generation Prompt</span>
                {item.prompt && (
                  <button
                    onClick={() => onCopyPrompt(item.prompt, item.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400"
                  >
                    {copied ? <><Check className="h-3 w-3 text-emerald-500" /> Copied</> : <><Copy className="h-3 w-3" /> Copy prompt</>}
                  </button>
                )}
              </div>
              <div className="max-h-48 overflow-y-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {item.prompt || <span className="italic text-zinc-400">No prompt recorded</span>}
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-zinc-100 bg-zinc-50/50 p-3 text-xs dark:border-zinc-800/80 dark:bg-zinc-900/30">
              <div className="flex justify-between">
                <span className="text-zinc-500">Created:</span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{dateTime(item.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">File size:</span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200">{formatBytes(item.size)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Format:</span>
                <span className="font-mono text-zinc-800 dark:text-zinc-200">{item.mimeType}</span>
              </div>
              {item.conversationTitle && (
                <div className="flex justify-between">
                  <span className="text-zinc-500">Chat:</span>
                  <span className="font-medium truncate max-w-[170px] text-zinc-800 dark:text-zinc-200">{item.conversationTitle}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex gap-2">
            <button
              onClick={() => onDownload(item)}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-orange-500 active:bg-orange-700 transition-colors"
            >
              <Download className="h-4 w-4" /> Download media
            </button>
            <button
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Usage Details Modal ----------

function UsageDetailsModal({
  requestId,
  initialRow,
  onClose,
  onUserClick,
}: {
  requestId: string;
  initialRow?: RequestRow | null;
  onClose: () => void;
  onUserClick?: (user: { id: string; label: string }) => void;
}) {
  const [details, setDetails] = useState<RequestRow | null>(initialRow || null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchFull() {
      try {
        const res = await getJson<RequestRow & Record<string, unknown>>(`/api/admin/requests/${requestId}`);
        if (active && res.data) {
          const d = res.data;
          const merged: RequestRow = {
            id: d.id || requestId,
            createdAt: d.createdAt,
            user: d.user || null,
            tier: d.tier || 'free',
            model: d.model || (d.finalModel as string) || (d.selectedModel as string) || '—',
            taskType: d.taskType || 'chat',
            complexity: (d.complexity as string) || 'normal',
            status: d.status || 'success',
            errorKind: d.errorKind || null,
            inputTokens: d.inputTokens ?? (d.actualInputTokens as number) ?? (d.estInputTokens as number) ?? null,
            outputTokens: d.outputTokens ?? (d.actualOutputTokens as number) ?? (d.estOutputTokens as number) ?? null,
            costUsd: (d.costUsd !== null && d.costUsd !== undefined) ? d.costUsd : ((d.actualCostUsd as number) ?? (d.estCostUsd as number) ?? null),
            estCostUsd: d.estCostUsd ?? 0,
            latencyMs: d.latencyMs ?? null,
            prompt: d.prompt ?? null,
          };
          setDetails(merged);
        }
      } catch {
        // use initial row
      }
    }
    void fetchFull();
    return () => {
      active = false;
    };
  }, [requestId]);

  const copy = (text: string, type: 'prompt' | 'id') => {
    void navigator.clipboard.writeText(text);
    if (type === 'prompt') {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } else {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const model = details?.model || '—';
  const prompt = details?.prompt || null;
  const user = details?.user;
  const status = details?.status || 'success';
  const errorKind = details?.errorKind || null;
  const latency = details?.latencyMs ? `${(details.latencyMs / 1000).toFixed(2)}s` : '—';
  const inputToks = details?.inputTokens;
  const outputToks = details?.outputTokens;
  const cost = details?.costUsd !== null && details?.costUsd !== undefined ? details.costUsd : details?.estCostUsd;
  const media = mediaCharge(details?.taskType, details?.complexity, cost);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
              <ScrollText className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Request Usage & Cost Breakdown</h2>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span>{dateTime(details?.createdAt || null)}</span>
                <span>•</span>
                <StatusBadge status={status} errorKind={errorKind} />
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">User Account</span>
              {user ? (
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={user.name} email={user.email} size="h-7 w-7 text-xs" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{user.name || user.email.split('@')[0]}</div>
                      <div className="text-[11px] text-zinc-500 truncate">{user.email}</div>
                    </div>
                  </div>
                  {onUserClick && (
                    <button
                      onClick={() => {
                        onUserClick({ id: user.id, label: user.email });
                        onClose();
                      }}
                      className="text-xs text-orange-600 hover:underline dark:text-orange-400 shrink-0"
                    >
                      Filter →
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-2 text-xs text-zinc-500">Guest (Unregistered visitor)</div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Model & Routing</span>
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 font-mono">{shortModel(model)}</div>
                  <div className="text-[11px] text-zinc-500">{model.split('/')[0]} provider</div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-zinc-400">Latency</span>
                  <div className="text-xs font-semibold font-mono text-zinc-800 dark:text-zinc-200">{latency}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between mb-3 border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{media ? 'Charge' : 'Charge & Token Consumption'}</span>
              <span className="text-base font-bold tabular-nums text-orange-600 dark:text-orange-400">{usd(cost)}</span>
            </div>
            {media ? (
              <>
                <div className={`grid gap-3 text-center ${media.items.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {media.items.map((item) => (
                    <div key={item.label} className="rounded-xl bg-zinc-50 p-2 dark:bg-zinc-800/60">
                      <span className="text-[10px] text-zinc-400">{item.label}</span>
                      <div className="mt-0.5 text-xs font-semibold font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{item.value}</div>
                    </div>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] text-zinc-500">{media.note}</p>
              </>
            ) : (
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-zinc-50 p-2 dark:bg-zinc-800/60">
                  <span className="text-[10px] text-zinc-400">Input Tokens</span>
                  <div className="mt-0.5 text-xs font-semibold font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{num(inputToks)}</div>
                </div>
                <div className="rounded-xl bg-zinc-50 p-2 dark:bg-zinc-800/60">
                  <span className="text-[10px] text-zinc-400">Output Tokens</span>
                  <div className="mt-0.5 text-xs font-semibold font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{num(outputToks)}</div>
                </div>
                <div className="rounded-xl bg-zinc-50 p-2 dark:bg-zinc-800/60">
                  <span className="text-[10px] text-zinc-400">Total Tokens</span>
                  <div className="mt-0.5 text-xs font-semibold font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                    {num((inputToks || 0) + (outputToks || 0))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Prompt Content</span>
              {prompt && (
                <button
                  onClick={() => copy(prompt, 'prompt')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400"
                >
                  {copiedPrompt ? <><Check className="h-3 w-3 text-emerald-500" /> Copied</> : <><Copy className="h-3 w-3" /> Copy prompt</>}
                </button>
              )}
            </div>
            <div className="max-h-56 overflow-y-auto rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs font-sans leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 whitespace-pre-wrap">
              {prompt || <span className="italic text-zinc-400">No prompt recorded (guest chats or file uploads only)</span>}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500 dark:bg-zinc-900/60 border border-zinc-100 dark:border-zinc-800">
            <span className="font-mono text-zinc-400 truncate max-w-xs">Request ID: {details?.id || requestId}</span>
            <button
              onClick={() => copy(details?.id || requestId, 'id')}
              className="text-xs font-medium text-orange-600 hover:underline dark:text-orange-400 shrink-0 ml-2"
            >
              {copiedId ? 'Copied' : 'Copy ID'}
            </button>
          </div>
        </div>

        <div className="border-t border-zinc-100 dark:border-zinc-800 px-6 py-3.5 bg-zinc-50/50 dark:bg-zinc-900/40 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl border border-zinc-200 px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Main Admin Dashboard ----------

export function AdminDashboard() {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  // URL state initialization
  const [section, setSection] = useState<Section>(() => {
    const tabParam = searchParams.get('tab') as Section;
    return NAV.some((n) => n.id === tabParam) ? tabParam : 'overview';
  });

  const [days, setDays] = useState<number>(() => {
    const d = Number(searchParams.get('days'));
    return RANGES.includes(d) ? d : 30;
  });

  const [scope, setScope] = useState<RequestScope>(() => {
    const uid = searchParams.get('userId');
    return uid ? { id: uid, label: uid === 'guest' ? 'Guests' : uid } : null;
  });

  // Modal states synchronized with URL
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(() => {
    return searchParams.get('modal') === 'usage' ? searchParams.get('requestId') : null;
  });

  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(() => {
    return searchParams.get('modal') === 'media' ? searchParams.get('mediaId') : null;
  });

  // Data states
  const [overview, setOverview] = useState<Overview | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [userFilter, setUserFilter] = useState('');

  // Media states
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [mediaStats, setMediaStats] = useState<MediaStats | null>(null);
  const [mediaNextBefore, setMediaNextBefore] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'all' | 'image' | 'video' | 'gif'>(() => {
    const k = searchParams.get('mediaKind');
    return k === 'image' || k === 'video' || k === 'gif' ? k : 'all';
  });
  const [mediaDays, setMediaDays] = useState<number>(() => Number(searchParams.get('mediaDays')) || 0);
  const [mediaSearch, setMediaSearch] = useState(() => searchParams.get('mediaSearch') || '');
  const [mediaUserScope, setMediaUserScope] = useState<RequestScope>(() => {
    const uid = searchParams.get('mediaUser');
    return uid ? { id: uid, label: uid === 'guest' ? 'Guests' : uid } : null;
  });
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaLoadingMore, setMediaLoadingMore] = useState(false);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);

  // Wallet & Transactions states
  const [walletData, setWalletData] = useState<WalletData | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [txSummary, setTxSummary] = useState<TransactionSummary | null>(null);
  const [txNextBefore, setTxNextBefore] = useState<string | null>(null);
  const [txType, setTxType] = useState<'all' | 'credit' | 'debit'>(() => {
    const t = searchParams.get('txType');
    return t === 'credit' || t === 'debit' ? t : 'all';
  });
  const [txSearch, setTxSearch] = useState(() => searchParams.get('txSearch') || '');
  const [txLoading, setTxLoading] = useState(false);
  const [txLoadingMore, setTxLoadingMore] = useState(false);

  // Session & global states
  const { user: me } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [denied, setDenied] = useState<'login' | 'forbidden' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);

  // Synchronize state with URL without full page reload
  const updateUrl = useCallback((updates: Record<string, string | null | undefined>, replace = false) => {
    if (typeof window === 'undefined') return;
    const currentParams = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === undefined || value === '') {
        currentParams.delete(key);
      } else {
        currentParams.set(key, value);
      }
    }
    const newQuery = currentParams.toString();
    const newUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
    if (replace) {
      window.history.replaceState(null, '', newUrl);
    } else {
      window.history.pushState(null, '', newUrl);
    }
  }, [pathname]);

  // Handle browser Back / Forward buttons
  useEffect(() => {
    const onPop = () => {
      const p = new URLSearchParams(window.location.search);
      const tab = p.get('tab') as Section;
      if (tab && NAV.some((n) => n.id === tab)) setSection(tab);
      else setSection('overview');

      const d = Number(p.get('days'));
      if (d && RANGES.includes(d)) setDays(d);

      const uid = p.get('userId');
      setScope(uid ? { id: uid, label: uid === 'guest' ? 'Guests' : uid } : null);

      const modal = p.get('modal');
      if (modal === 'usage') {
        setSelectedRequestId(p.get('requestId'));
      } else {
        setSelectedRequestId(null);
      }
      if (modal === 'media') {
        setPreviewMediaId(p.get('mediaId'));
      } else {
        setPreviewMediaId(null);
      }

      const tType = p.get('txType') as 'all' | 'credit' | 'debit';
      if (tType) setTxType(tType);
      const tSearch = p.get('txSearch');
      if (tSearch !== null) setTxSearch(tSearch);
    };

    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Keyboard navigation (ESC to close modals)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedRequestId) {
          setSelectedRequestId(null);
          updateUrl({ modal: null, requestId: null });
        }
        if (previewItem || previewMediaId) {
          setPreviewItem(null);
          setPreviewMediaId(null);
          updateUrl({ modal: null, mediaId: null });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedRequestId, previewItem, previewMediaId, updateUrl]);

  // API URL builders
  const requestsUrl = useCallback(
    (before?: string) => {
      const params = new URLSearchParams({ days: String(days), limit: String(PAGE_SIZE) });
      if (scope) params.set('userId', scope.id);
      if (before) params.set('before', before);
      return `/api/admin/requests?${params}`;
    },
    [days, scope],
  );

  const mediaUrl = useCallback(
    (before?: string) => {
      const params = new URLSearchParams({ limit: '24' });
      if (mediaDays && mediaDays > 0) params.set('days', String(mediaDays));
      if (mediaKind !== 'all') params.set('kind', mediaKind);
      if (mediaUserScope) params.set('userId', mediaUserScope.id);
      if (mediaSearch.trim()) params.set('search', mediaSearch.trim());
      if (before) params.set('before', before);
      return `/api/admin/media?${params}`;
    },
    [mediaDays, mediaKind, mediaUserScope, mediaSearch],
  );

  const txUrl = useCallback(
    (before?: string) => {
      const params = new URLSearchParams({ days: String(days), limit: '50' });
      if (txType !== 'all') params.set('type', txType);
      if (txSearch.trim()) params.set('search', txSearch.trim());
      if (before) params.set('before', before);
      return `/api/admin/transactions?${params}`;
    },
    [days, txType, txSearch],
  );

  const loadMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await getJson<{ items: MediaItem[]; stats: MediaStats; nextBefore: string | null }>(mediaUrl());
      if (res.data) {
        setMediaItems(res.data.items);
        setMediaStats(res.data.stats);
        setMediaNextBefore(res.data.nextBefore);
        // If media modal was open from URL on refresh, restore item
        if (previewMediaId && !previewItem) {
          const found = res.data.items.find((it) => it.id === previewMediaId);
          if (found) setPreviewItem(found);
        }
      }
    } catch {
      // quiet catch
    } finally {
      setMediaLoading(false);
    }
  }, [mediaUrl, previewMediaId, previewItem]);

  const loadWallet = useCallback(async () => {
    setWalletLoading(true);
    try {
      const res = await getJson<WalletData>('/api/admin/wallet');
      if (res.data) setWalletData(res.data);
    } catch {
      // quiet catch
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setTxLoading(true);
    try {
      const res = await getJson<{ transactions: TransactionItem[]; summary: TransactionSummary; nextBefore: string | null }>(txUrl());
      if (res.data) {
        setTransactions(res.data.transactions);
        setTxSummary(res.data.summary);
        setTxNextBefore(res.data.nextBefore);
      }
    } catch {
      // quiet catch
    } finally {
      setTxLoading(false);
    }
  }, [txUrl]);

  // Master load for initial render & days change
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, rq, md, wl, tx] = await Promise.all([
        getJson<Overview>(`/api/admin/overview?days=${days}`),
        getJson<{ requests: RequestRow[]; nextBefore: string | null }>(requestsUrl()),
        getJson<{ items: MediaItem[]; stats: MediaStats; nextBefore: string | null }>(mediaUrl()),
        getJson<WalletData>('/api/admin/wallet'),
        getJson<{ transactions: TransactionItem[]; summary: TransactionSummary; nextBefore: string | null }>(txUrl()),
      ]);
      if (ov.status === 401 || rq.status === 401 || md.status === 401) return setDenied('login');
      if (ov.status === 403 || rq.status === 403 || md.status === 403) return setDenied('forbidden');
      if (!ov.data || !rq.data) return setError(ov.error || rq.error || 'Could not load the dashboard.');
      setDenied(null);
      setOverview(ov.data);
      setRequests(rq.data.requests);
      setNextBefore(rq.data.nextBefore);
      if (md.data) {
        setMediaItems(md.data.items);
        setMediaStats(md.data.stats);
        setMediaNextBefore(md.data.nextBefore);
        if (previewMediaId) {
          const match = md.data.items.find((i) => i.id === previewMediaId);
          if (match) setPreviewItem(match);
        }
      }
      if (wl.data) setWalletData(wl.data);
      if (tx.data) {
        setTransactions(tx.data.transactions);
        setTxSummary(tx.data.summary);
        setTxNextBefore(tx.data.nextBefore);
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [days, requestsUrl, mediaUrl, txUrl, previewMediaId]);

  useEffect(() => {
    let ignore = false;
    const fetchInit = async () => {
      await Promise.resolve();
      if (!ignore) {
        void load();
      }
    };
    void fetchInit();
    return () => {
      ignore = true;
    };
  }, [load]);

  const loadMore = async () => {
    if (!nextBefore) return;
    setLoadingMore(true);
    try {
      const rq = await getJson<{ requests: RequestRow[]; nextBefore: string | null }>(requestsUrl(nextBefore));
      if (rq.data) {
        setRequests((prev) => [...prev, ...rq.data!.requests]);
        setNextBefore(rq.data.nextBefore);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const loadMoreMedia = async () => {
    if (!mediaNextBefore) return;
    setMediaLoadingMore(true);
    try {
      const res = await getJson<{ items: MediaItem[]; stats: MediaStats; nextBefore: string | null }>(mediaUrl(mediaNextBefore));
      if (res.data) {
        setMediaItems((prev) => [...prev, ...res.data!.items]);
        setMediaNextBefore(res.data.nextBefore);
      }
    } finally {
      setMediaLoadingMore(false);
    }
  };

  const deleteRecharge = async (tx: TransactionItem) => {
    if (!window.confirm(`Delete the ${usd(tx.amountUsd)} recharge of ${dateTime(tx.date)}?`)) return;
    const res = await fetch(`/api/admin/recharges/${encodeURIComponent(tx.id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      window.alert(body.error || 'Could not delete the recharge.');
      return;
    }
    void loadTransactions();
  };

  const loadMoreTransactions = async () => {
    if (!txNextBefore) return;
    setTxLoadingMore(true);
    try {
      const res = await getJson<{ transactions: TransactionItem[]; summary: TransactionSummary; nextBefore: string | null }>(txUrl(txNextBefore));
      if (res.data) {
        setTransactions((prev) => [...prev, ...res.data!.transactions]);
        setTxNextBefore(res.data.nextBefore);
      }
    } finally {
      setTxLoadingMore(false);
    }
  };

  // State change & URL synchronization handlers
  const go = (next: Section) => {
    setSection(next);
    setNavOpen(false);
    updateUrl({ tab: next });
    if (next === 'wallet') {
      void loadWallet();
      void loadTransactions();
    } else if (next === 'media') {
      void loadMedia();
    }
  };

  const changeDays = (d: number) => {
    setDays(d);
    updateUrl({ days: String(d) });
  };

  const showRequestsFor = (next: RequestScope) => {
    setScope(next);
    setSection('requests');
    setNavOpen(false);
    updateUrl({ tab: 'requests', userId: next?.id ?? null });
  };

  const showMediaFor = (next: RequestScope) => {
    setMediaUserScope(next);
    setSection('media');
    setNavOpen(false);
    updateUrl({ tab: 'media', mediaUser: next?.id ?? null });
  };

  const openUsageModal = (reqId: string) => {
    setSelectedRequestId(reqId);
    updateUrl({ modal: 'usage', requestId: reqId });
  };

  const closeUsageModal = () => {
    setSelectedRequestId(null);
    updateUrl({ modal: null, requestId: null });
  };

  const openMediaModal = (item: MediaItem) => {
    setPreviewItem(item);
    setPreviewMediaId(item.id);
    updateUrl({ modal: 'media', mediaId: item.id });
  };

  const closeMediaModal = () => {
    setPreviewItem(null);
    setPreviewMediaId(null);
    updateUrl({ modal: null, mediaId: null });
  };

  const handleTxTypeChange = (type: 'all' | 'credit' | 'debit') => {
    setTxType(type);
    updateUrl({ txType: type === 'all' ? null : type });
  };

  const handleTxSearchChange = (query: string) => {
    setTxSearch(query);
    updateUrl({ txSearch: query.trim() ? query.trim() : null }, true);
  };

  const copyPrompt = (text: string | null, id: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  const downloadMedia = (item: MediaItem) => {
    const link = document.createElement('a');
    link.href = `/api/admin/media/${item.id}/content`;
    link.download = item.name || `leo-media-${item.id}.${item.kind === 'video' ? 'mp4' : item.kind === 'gif' ? 'gif' : 'png'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (denied) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-y-auto bg-zinc-50 px-4 dark:bg-[#111113]">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-[#18181b]">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-50">
            {denied === 'login' ? 'Please log in' : 'Admin access required'}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500">
            {denied === 'login'
              ? 'Sign in with your team admin account to view usage and costs.'
              : 'This dashboard is restricted to administrator accounts.'}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {denied === 'login' ? (
              <Link
                href="/login"
                className="rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-500 transition-colors"
              >
                Log in
              </Link>
            ) : (
              <Link
                href="/"
                className="rounded-xl border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Return to chat
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const totals = overview?.totals;
  const modelSpend = overview?.byModel ?? [];
  const maxModelCost = modelSpend[0]?.costUsd ?? 0;
  // Users tab: most recently active first; accounts with no activity in the period go last,
  // newest sign-up first. The overview keeps the API's highest-spend order for topUsers below.
  const users = (overview?.users ?? [])
    .filter((u) => {
      if (!userFilter.trim()) return true;
      const term = userFilter.toLowerCase();
      return u.email.toLowerCase().includes(term) || (u.name && u.name.toLowerCase().includes(term));
    })
    .sort((a, b) => {
      const activeA = a.lastActiveAt ? Date.parse(a.lastActiveAt) : null;
      const activeB = b.lastActiveAt ? Date.parse(b.lastActiveAt) : null;
      if (activeA !== null && activeB !== null) return activeB - activeA;
      if (activeA !== null) return -1;
      if (activeB !== null) return 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  const topUsers = (overview?.users ?? []).filter((u) => u.costUsd > 0).slice(0, 5);
  const current = NAV.find((n) => n.id === section) ?? NAV[0];

  // ---------- Tables ----------

  const usersTable = (rows: UserRow[], withGuests = false) => (
    <table className="w-full text-sm">
      <thead className="bg-zinc-50/80 dark:bg-zinc-900/60">
        <tr>
          <th className={th}>User</th>
          <th className={th}>Plan</th>
          <th className={`${th} text-right`}>Answers</th>
          <th className={`${th} text-right`}>Spend</th>
          <th className={`${th} text-right`}>Tokens in / out</th>
          <th className={th}>Favorite models</th>
          <th className={th}>Last active</th>
          <th className={th}>Created</th>
          <th className={th}>Actions</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {rows.map((u) => (
          <tr key={u.id} className={rowHover}>
            <td className={td}>
              <div className="flex items-center gap-3">
                <Avatar name={u.name} email={u.email} />
                <div className="min-w-0">
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">{u.name || u.email.split('@')[0]}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">{u.email}</div>
                </div>
              </div>
            </td>
            <td className={td}>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isPro(u) ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {isPro(u) ? 'Pro' : 'Free'}
                </span>
                {u.role === 'admin' && (
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                    Admin
                  </span>
                )}
              </div>
            </td>
            <td className={tdNum}>{num(u.requests)}</td>
            <td className={`${tdNum} font-semibold text-zinc-900 dark:text-zinc-100`}>{usd(u.costUsd)}</td>
            <td className={tdNum}>
              {num(u.inputTokens)} / {num(u.outputTokens)}
            </td>
            <td className={`${td} min-w-72 whitespace-normal`}>
              <ModelChips models={u.models} />
            </td>
            <td className={td}>{dateTime(u.lastActiveAt)}</td>
            <td className={td}>{date(u.createdAt)}</td>
            <td className={td}>
              <div className="flex items-center gap-3">
                {u.requests > 0 && (
                  <button
                    onClick={() => showRequestsFor({ id: u.id, label: u.email })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline dark:text-orange-400"
                  >
                    Prompts <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
                <button
                  onClick={() => showMediaFor({ id: u.id, label: u.email })}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 hover:underline dark:text-violet-400"
                  title="View images & videos created by this user"
                >
                  Media <Sparkles className="h-3 w-3" />
                </button>
              </div>
            </td>
          </tr>
        ))}
        {withGuests && overview && overview.guests.requests > 0 && !userFilter && (
          <tr className={`${rowHover} bg-zinc-50/50 dark:bg-zinc-900/30`}>
            <td className={td}>
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <Globe className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">Guests</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Not logged in (prompts aren&apos;t saved)</div>
                </div>
              </div>
            </td>
            <td className={td}>—</td>
            <td className={tdNum}>{num(overview.guests.requests)}</td>
            <td className={`${tdNum} font-semibold text-zinc-900 dark:text-zinc-100`}>{usd(overview.guests.costUsd)}</td>
            <td className={tdNum}>
              {num(overview.guests.inputTokens)} / {num(overview.guests.outputTokens)}
            </td>
            <td className={`${td} min-w-72 whitespace-normal`}>
              <ModelChips models={overview.guests.models} />
            </td>
            <td className={td}>{dateTime(overview.guests.lastActiveAt)}</td>
            <td className={td}>—</td>
            <td className={td}>
              <button
                onClick={() => showRequestsFor({ id: 'guest', label: 'Guests' })}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline dark:text-orange-400"
              >
                View answers <ArrowUpRight className="h-3 w-3" />
              </button>
            </td>
          </tr>
        )}
        {loading && rows.length === 0 && <TableSkeletonRows cols={9} />}
        {!loading && rows.length === 0 && <Empty text="No users found." cols={9} />}
      </tbody>
    </table>
  );

  const modelsTable = (
    <table className="w-full text-sm">
      <thead className="bg-zinc-50/80 dark:bg-zinc-900/60">
        <tr>
          <th className={th}>Model</th>
          <th className={`${th} text-right`}>Answers</th>
          <th className={`${th} text-right`}>Spend</th>
          <th className={th}>Share of spend</th>
          <th className={`${th} text-right`}>Avg per answer</th>
          <th className={`${th} text-right`}>Tokens in / out</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {modelSpend.map((m) => (
          <tr key={m.model} className={rowHover}>
            <td className={td}>
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <Bot className="h-3.5 w-3.5" />
                </span>
                <div>
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">{shortModel(m.model)}</div>
                  <div className="text-[11px] text-zinc-500">{m.model.split('/')[0]}</div>
                </div>
              </div>
            </td>
            <td className={tdNum}>{num(m.requests)}</td>
            <td className={`${tdNum} font-semibold text-zinc-900 dark:text-zinc-100`}>{usd(m.costUsd)}</td>
            <td className={`${td} min-w-40`}>
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div className="h-full rounded-full bg-orange-500" style={{ width: `${maxModelCost ? (m.costUsd / maxModelCost) * 100 : 0}%` }} />
                </div>
                <span className="text-xs tabular-nums text-zinc-500">
                  {totals?.costUsd ? `${Math.round((m.costUsd / totals.costUsd) * 100)}%` : '—'}
                </span>
              </div>
            </td>
            <td className={tdNum}>{usd(m.requests ? m.costUsd / m.requests : 0)}</td>
            <td className={tdNum}>
              {num(m.inputTokens)} / {num(m.outputTokens)}
            </td>
          </tr>
        ))}
        {loading && modelSpend.length === 0 && <TableSkeletonRows cols={6} />}
        {overview && modelSpend.length === 0 && <Empty text="No AI answers in this period." cols={6} />}
      </tbody>
    </table>
  );

  const requestsTable = (rows: RequestRow[]) => (
    <table className="w-full text-sm">
      <thead className="bg-zinc-50/80 dark:bg-zinc-900/60">
        <tr>
          <th className={th}>Time</th>
          <th className={th}>User</th>
          <th className={th}>Prompt</th>
          <th className={th}>Model</th>
          <th className={th}>Task</th>
          <th className={`${th} text-right`}>Tokens in / out</th>
          <th className={`${th} text-right`}>Charge</th>
          <th className={`${th} text-right`}>Time taken</th>
          <th className={th}>Status</th>
          <th className={th}>Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {rows.map((r) => (
          <tr key={r.id} className={rowHover}>
            <td className={`${td} text-zinc-500 dark:text-zinc-400`}>{dateTime(r.createdAt)}</td>
            <td className={td}>
              {r.user ? (
                <span className="font-medium text-zinc-900 dark:text-zinc-100" title={r.user.email}>
                  {r.user.name || r.user.email}
                </span>
              ) : (
                <span className="text-zinc-500">Guest</span>
              )}
            </td>
            <td className={`${td} min-w-64 max-w-md whitespace-normal`}>
              {r.prompt ? (
                <span className="line-clamp-2 break-words text-zinc-700 dark:text-zinc-300" title={r.prompt}>
                  {r.prompt}
                </span>
              ) : (
                <span className="text-zinc-400">{r.user ? '(not found)' : '(guest chats aren’t saved)'}</span>
              )}
            </td>
            <td className={td} title={r.model}>
              <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{shortModel(r.model)}</span>
            </td>
            <td className={td}>
              {r.promptType ? (
                <span
                  title={
                    `pgvector prompt type, similarity ${r.promptTypeSimilarity != null ? r.promptTypeSimilarity.toFixed(2) : '?'}. ` +
                    (r.promptTypeRouted
                      ? r.taskType === 'image_generation'
                        ? 'Kind of picture: its best-scoring image model the plan allows made it.'
                        : 'One of its five models answered.'
                      : 'None of its models was allowed for this request (plan, budget or task quality), so the task rules chose.')
                  }
                >
                  {r.promptType}
                  {!r.promptTypeRouted && <span className="text-amber-600 dark:text-amber-400"> (rules)</span>}
                </span>
              ) : (
                <span title="No prompt type matched (or a video request): the task rules (for pictures, the planner) chose the model">{r.taskType}</span>
              )}
              <span className="block text-[11px] text-zinc-400">
                {r.promptType ? `${r.taskType} · ` : ''}
                {r.complexity}
              </span>
            </td>
            <td className={tdNum}>
              {num(r.inputTokens)} / {num(r.outputTokens)}
            </td>
            <td className={`${tdNum} font-semibold text-zinc-900 dark:text-zinc-100`}>
              {r.costUsd !== null ? (
                usd(r.costUsd)
              ) : (
                <span className="font-normal text-zinc-400" title="Actual charge unknown; this is the estimate">
                  ~{usd(r.estCostUsd)}
                </span>
              )}
            </td>
            <td className={tdNum}>{r.latencyMs !== null ? `${(r.latencyMs / 1000).toFixed(1)}s` : '—'}</td>
            <td className={td}>
              <StatusBadge status={r.status} errorKind={r.errorKind} />
            </td>
            <td className={td}>
              <button
                onClick={() => openUsageModal(r.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-950/50 dark:hover:text-orange-400 transition-colors"
              >
                Usage <Eye className="h-3 w-3" />
              </button>
            </td>
          </tr>
        ))}
        {loading && rows.length === 0 && <TableSkeletonRows cols={10} />}
        {!loading && rows.length === 0 && <Empty text="No AI answers in this period." cols={10} />}
      </tbody>
    </table>
  );

  // ---------- Sections ----------

  const statCards = totals && (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
      <StatCard
        label="Total spend"
        value={usd(totals.costUsd)}
        hint={`Last ${days === 365 ? 'year' : `${days} days`}`}
        icon={CircleDollarSign}
        tone="bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400"
      />
      <StatCard
        label="AI answers"
        value={num(totals.requests)}
        hint={totals.requests ? `${usd(totals.costUsd / totals.requests)} per answer` : undefined}
        icon={Activity}
        tone="bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
      />
      <StatCard
        label="Users"
        value={num(totals.users)}
        hint={`${num(totals.activeUsers)} active in range`}
        icon={Users}
        tone="bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
      />
      <StatCard
        label="Tokens in / out"
        value={`${compact(totals.inputTokens)} / ${compact(totals.outputTokens)}`}
        hint={`${num(totals.inputTokens + totals.outputTokens)} total`}
        icon={Coins}
        tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
      />
      <StatCard
        label="Guests (not logged in)"
        value={usd(overview?.guests.costUsd)}
        hint={`${num(overview?.guests.requests)} answers`}
        icon={Globe}
        tone="bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      />
    </div>
  );

  const viewAll = (target: Section) => (
    <button onClick={() => go(target)} className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline dark:text-orange-400">
      View all <ArrowUpRight className="h-3 w-3" />
    </button>
  );

  const overviewSection = (
    <div className="space-y-6">
      {statCards}

      {/* Wallet Quick Balance Card */}
      {walletData && (
        <div className="rounded-2xl border border-zinc-200 bg-gradient-to-r from-emerald-500/10 via-sky-500/5 to-transparent p-4 sm:p-5 dark:border-zinc-800 dark:from-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md shadow-emerald-500/20">
                <Wallet className="h-6 w-6" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">OpenRouter Wallet Balance</h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {walletData.keyLabel ? `Key: ${walletData.keyLabel} · ` : ''}
                  {walletData.limitRemaining !== null ? `Remaining limit: ${usd(walletData.limitRemaining)}` : 'Direct API key balance'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs font-medium text-zinc-400">Current Balance</div>
                <div className="text-xl sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {usd(walletData.balance)}
                </div>
              </div>
              <button
                onClick={() => go('wallet')}
                className="flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors shadow-xs"
              >
                Wallet Ledger <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Top spenders" subtitle="Users who cost the most in this period" right={viewAll('users')} flush={false}>
          {topUsers.length ? (
            <ul className="space-y-3">
              {topUsers.map((u) => (
                <li key={u.id} className="flex items-center gap-3">
                  <Avatar name={u.name} email={u.email} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{u.name || u.email}</div>
                    <div className="truncate text-xs text-zinc-500">
                      {num(u.requests)} answers · {u.models[0] ? shortModel(u.models[0].model) : '—'}
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{usd(u.costUsd)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-zinc-500">No activity in this period.</p>
          )}
        </Panel>

        <Panel title="Spend by model" subtitle="Where the money goes" right={viewAll('models')} flush={false}>
          {modelSpend.length ? (
            <ul className="space-y-3.5">
              {modelSpend.slice(0, 6).map((m) => (
                <li key={m.model}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200" title={m.model}>
                      {shortModel(m.model)}
                      <span className="ml-1.5 text-xs font-normal text-zinc-500">{num(m.requests)} answers</span>
                    </span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{usd(m.costUsd)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div className="h-full rounded-full bg-orange-500" style={{ width: `${maxModelCost ? (m.costUsd / maxModelCost) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-zinc-500">No AI answers in this period.</p>
          )}
        </Panel>
      </div>

      <Panel title="Latest prompts" subtitle="The most recent AI answers and what each one cost" right={viewAll('requests')}>
        {requestsTable(requests.slice(0, 8))}
      </Panel>

      {mediaItems.length > 0 && (
        <Panel
          title="Recent generated media"
          subtitle="Latest images and videos created by users"
          right={viewAll('media')}
          flush={false}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {mediaItems.slice(0, 6).map((item) => (
              <div
                key={item.id}
                onClick={() => openMediaModal(item)}
                className="group relative aspect-square rounded-xl overflow-hidden bg-zinc-950 cursor-pointer border border-zinc-200 dark:border-zinc-800"
              >
                {item.kind === 'video' ? (
                  <video
                    src={`/api/admin/media/${item.id}/content`}
                    muted
                    preload="metadata"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={`/api/admin/media/${item.id}/content`}
                    alt={item.prompt || item.name}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                )}
                <span className="absolute top-1.5 left-1.5 rounded px-1 py-0.5 text-[9px] font-bold text-white bg-black/60 backdrop-blur-xs">
                  {item.kind.toUpperCase()}
                </span>
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Eye className="h-4 w-4 text-white" />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );

  // ---------- Wallet & Transactions Section ----------

  const walletSection = (() => {
    // Live OpenRouter numbers only; null (shown as "—") when OpenRouter couldn't be reached
    const totalCredits = walletData?.totalCredits ?? txSummary?.openRouterTotalCredits ?? null;
    const totalUsage = walletData?.totalUsage ?? txSummary?.openRouterTotalUsage ?? null;
    const currentBalance =
      walletData?.balance ?? txSummary?.openRouterBalance ?? (totalCredits !== null && totalUsage !== null ? Math.max(0, totalCredits - totalUsage) : null);
    const usageMonthly = walletData?.usageMonthly ?? txSummary?.openRouterUsageMonthly ?? 0;
    const usageWeekly = walletData?.usageWeekly ?? txSummary?.openRouterUsageWeekly ?? 0;
    const usageDaily = walletData?.usageDaily ?? txSummary?.openRouterUsageDaily ?? 0;
    const usagePercent = totalCredits && totalUsage !== null ? Math.min(100, Math.round((totalUsage / totalCredits) * 100)) : 0;
    const balancePercent = Math.max(0, 100 - usagePercent);

    return (
      <div className="space-y-6">
        {/* Wallet Balance & Key Metric Cards */}
        {walletLoading && !walletData && !txSummary ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
            ))}
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            label="Current Wallet Balance"
            value={usd(currentBalance)}
            hint={totalCredits ? `Available from ${usd(totalCredits)} bought in total` : 'Live OpenRouter balance'}
            icon={Wallet}
            tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            badge={
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
              </span>
            }
          />

          <StatCard
            label="Total Recharged (Credits)"
            value={usd(totalCredits)}
            hint="All-time credits bought on OpenRouter"
            icon={CreditCard}
            tone="bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
          />

          <StatCard
            label="Total Deductions (Spent)"
            value={usd(totalUsage)}
            hint="All-time inference deduction on OpenRouter"
            icon={Receipt}
            tone="bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
          />

          <StatCard
            label="Monthly Deduction"
            value={usd(usageMonthly)}
            hint={`Week: ${usd(usageWeekly)} · Today: ${usd(usageDaily)}`}
            icon={Calendar}
            tone="bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />

          <StatCard
            label="Tracked Prompts (DB)"
            value={`${num(walletData?.dbTotalRequests ?? totals?.requests ?? 0)} prompts`}
            hint={`${usd(walletData?.dbTotalUsage ?? totals?.costUsd ?? null)} logged in local DB`}
            icon={Cpu}
            tone="bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
          />
        </div>
        )}

        {/* Dedicated Recharge & Deduction Summary Banner */}
        <div className="rounded-2xl border border-zinc-200 bg-linear-to-r from-zinc-50 via-white to-zinc-50/50 p-5 dark:border-zinc-800 dark:from-zinc-900/60 dark:via-zinc-900/30 dark:to-zinc-900/60 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  OpenRouter Wallet Balance & Deduction Breakdown
                </h3>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {balancePercent}% Remaining
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                {usd(totalCredits)} bought in total · All-time AI deduction details and real-time wallet tracking
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="https://openrouter.ai/credits"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 shadow-xs transition-colors"
              >
                OpenRouter Invoices & Credits <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Dual Progress Bar: Green (Balance) vs Rose (Deductions) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Remaining Balance: <span className="font-mono">{usd(currentBalance)}</span> ({balancePercent}%)
              </span>
              <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Total Deducted: <span className="font-mono">{usd(totalUsage)}</span> ({usagePercent}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 flex">
              <div
                style={{ width: `${balancePercent}%` }}
                className="bg-emerald-500 transition-all duration-500"
                title={`Remaining Balance: ${usd(currentBalance)}`}
              />
              <div
                style={{ width: `${usagePercent}%` }}
                className="bg-rose-500 transition-all duration-500"
                title={`Total Deductions: ${usd(totalUsage)}`}
              />
            </div>
          </div>

          {/* Granular Breakdown Pills */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs">
            <div className="rounded-xl bg-zinc-100/70 p-2.5 dark:bg-zinc-800/50">
              <span className="text-zinc-400 block text-[10px] font-semibold uppercase">Total Bought</span>
              <span className="font-bold text-zinc-900 dark:text-zinc-100 text-xs">{usd(totalCredits)}</span>
            </div>
            <div className="rounded-xl bg-zinc-100/70 p-2.5 dark:bg-zinc-800/50">
              <span className="text-zinc-400 block text-[10px] font-semibold uppercase">This Month Spend</span>
              <span className="font-bold text-amber-600 dark:text-amber-400 text-xs">{usd(usageMonthly)}</span>
            </div>
            <div className="rounded-xl bg-zinc-100/70 p-2.5 dark:bg-zinc-800/50">
              <span className="text-zinc-400 block text-[10px] font-semibold uppercase">This Week Spend</span>
              <span className="font-bold text-zinc-700 dark:text-zinc-300 text-xs">{usd(usageWeekly)}</span>
            </div>
            <div className="rounded-xl bg-zinc-100/70 p-2.5 dark:bg-zinc-800/50">
              <span className="text-zinc-400 block text-[10px] font-semibold uppercase">Today&apos;s Spend</span>
              <span className="font-bold text-zinc-700 dark:text-zinc-300 text-xs">{usd(usageDaily)}</span>
            </div>
          </div>
        </div>

        {/* Main Transaction Ledger Panel */}
        <Panel
          title={`Wallet Transaction History (${transactions.length})`}
          subtitle="Complete ledger of platform credits, subscription payments, and AI model usage debits"
          right={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  value={txSearch}
                  onChange={(e) => handleTxSearchChange(e.target.value)}
                  placeholder="Search user, model, prompt, or ref"
                  className="w-56 max-w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-500/15 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </div>

              <button
                onClick={() => {
                  void loadWallet();
                  void loadTransactions();
                }}
                title="Refresh wallet and transactions"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${walletLoading || txLoading ? 'animate-spin' : ''}`} />
              </button>

              <a
                href="https://openrouter.ai/credits"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                OpenRouter Console <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          }
          flush={false}
        >
          {/* Transaction Type Filter Tabs */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5 dark:border-zinc-800">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Transactions', count: (txSummary?.creditsCount ?? 0) + (txSummary?.debitsCount ?? 0) },
                  { id: 'credit', label: 'Credits & Recharges', count: txSummary?.creditsCount },
                  { id: 'debit', label: 'Debits (Usage)', count: txSummary?.debitsCount },
                ] as const
              ).map((tab) => {
                const active = txType === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleTxTypeChange(tab.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {tab.label}
                    {tab.count !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-px text-[10px] font-mono tabular-nums ${
                          active ? 'bg-white/20 text-white dark:bg-black/20 dark:text-zinc-900' : 'text-zinc-400'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-zinc-500">
                OpenRouter balance: <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{usd(currentBalance)}</span>
              </span>
            </div>
          </div>

          {txType !== 'debit' && (
            <RechargePanel
              openRouterTotal={totalCredits}
              recordedUsd={txSummary?.recordedRechargesUsd ?? 0}
              recordedCount={txSummary?.recordedRechargesCount ?? 0}
              onSaved={() => void loadTransactions()}
            />
          )}

          {/* Transactions Table */}
          <div className="overflow-x-auto -mx-5">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50/80 dark:bg-zinc-900/60">
                <tr>
                  <th className={th}>Type</th>
                  <th className={th}>Date & Time</th>
                  <th className={th}>Description</th>
                  <th className={th}>User / Account</th>
                  <th className={th}>Reference / ID</th>
                  <th className={`${th} text-right`}>Amount</th>
                  <th className={th}>Status</th>
                  <th className={th}>Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {transactions.map((tx) => {
                  const isCredit = tx.type === 'credit';
                  const isRecharge = tx.category === 'wallet_recharge';
                  return (
                    <tr key={tx.id} className={rowHover}>
                      <td className={td}>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isRecharge
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                              : isCredit
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {isRecharge ? (
                            <>
                              <CreditCard className="h-3 w-3" /> RECHARGE
                            </>
                          ) : isCredit ? (
                            <>
                              <ArrowDownLeft className="h-3 w-3" /> CREDIT
                            </>
                          ) : (
                            <>
                              <ArrowUpRight className="h-3 w-3" /> DEBIT
                            </>
                          )}
                        </span>
                      </td>
                      <td className={`${td} text-zinc-500 dark:text-zinc-400`}>{dateTime(tx.date)}</td>
                      <td className={`${td} font-medium text-zinc-900 dark:text-zinc-100 max-w-xs truncate`}>
                        {tx.description}
                      </td>
                      <td className={td}>
                        {tx.user ? (
                          <div className="flex items-center gap-2">
                            <Avatar name={tx.user.name} email={tx.user.email} size="h-5 w-5 text-[9px]" />
                            <span className="truncate max-w-[150px] text-zinc-800 dark:text-zinc-200" title={tx.user.email}>
                              {tx.user.name || tx.user.email}
                            </span>
                          </div>
                        ) : isRecharge ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400">
                            <Wallet className="h-3.5 w-3.5" /> OpenRouter Account
                          </span>
                        ) : (
                          <span className="text-zinc-400">Guest</span>
                        )}
                      </td>
                      <td className={`${td} font-mono text-[11px] text-zinc-400 truncate max-w-[120px]`} title={tx.referenceId}>
                        {tx.referenceId ? tx.referenceId.slice(0, 14) + '…' : '—'}
                      </td>
                      <td
                        className={`${tdNum} font-bold ${
                          isCredit
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {isCredit ? `+${usd(tx.amountUsd)}` : `-${usd(tx.amountUsd)}`}
                      </td>
                      <td className={td}>
                        <StatusBadge status={tx.status} errorKind={null} />
                      </td>
                      <td className={td}>
                        {!isCredit ? (
                          <button
                            onClick={() => openUsageModal(tx.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-orange-50 hover:text-orange-600 dark:hover:bg-orange-950/50 dark:hover:text-orange-400 transition-colors"
                          >
                            Usage <Eye className="h-3 w-3" />
                          </button>
                        ) : isRecharge ? (
                          <button
                            onClick={() => void deleteRecharge(tx)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-zinc-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 transition-colors"
                            title="Delete this recorded recharge"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-400">Razorpay #{tx.details?.orderId?.slice(-6) || 'paid'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {txLoading && transactions.length === 0 && <TableSkeletonRows cols={8} />}
                {!txLoading && transactions.length === 0 && <Empty text="No wallet transactions found for this period." cols={8} />}
              </tbody>
            </table>
          </div>

          {txNextBefore && (
            <div className="mt-5 text-center">
              <button
                onClick={() => void loadMoreTransactions()}
                disabled={txLoadingMore}
                className="rounded-xl border border-zinc-200 bg-white px-5 py-2 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 transition-colors shadow-xs"
              >
              {txLoadingMore ? 'Loading more transactions…' : 'Load more transactions'}
            </button>
          </div>
        )}
      </Panel>
    </div>
  );
})();

  const usersSection = (
    <Panel
      title={`All users (${users.length})`}
      subtitle="Most recently active first. Open a user's prompts to see what each answer cost."
      right={
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            placeholder="Search name or email"
            className="w-60 max-w-full rounded-lg border border-zinc-200 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-500/15 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
      }
    >
      {usersTable(users, true)}
    </Panel>
  );

  const modelsSection = (
    <Panel title={`Models (${modelSpend.length})`} subtitle="The model that actually wrote each answer, highest spend first">
      {modelsTable}
    </Panel>
  );

  const requestsSection = (
    <div className="space-y-4">
      <Panel
        title="Prompts & charges"
        subtitle="One row per AI answer, newest first"
        right={
          scope && (
            <button
              onClick={() => {
                setScope(null);
                updateUrl({ userId: null });
              }}
              className="flex items-center gap-1.5 rounded-full bg-orange-50 py-1 pl-3 pr-2 text-xs font-medium text-orange-700 hover:bg-orange-100 dark:bg-orange-950/50 dark:text-orange-300"
            >
              {scope.label}
              <X className="h-3.5 w-3.5" />
            </button>
          )
        }
      >
        {requestsTable(requests)}
      </Panel>
      {nextBefore && (
        <div className="text-center">
          <button
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );

  const mediaSection = (
    <div className="space-y-6">
      {mediaLoading && !mediaStats ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
          ))}
        </div>
      ) : mediaStats && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <StatCard
            label="Total generated"
            value={num(mediaStats.total)}
            hint={mediaDays === 0 ? 'All-time history' : `Last ${mediaDays} days`}
            icon={Sparkles}
            tone="bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400"
          />
          <StatCard
            label="Images"
            value={num(mediaStats.images)}
            hint="Generated pictures"
            icon={ImageIcon}
            tone="bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
          />
          <StatCard
            label="Videos"
            value={num(mediaStats.videos)}
            hint="AI video clips"
            icon={Film}
            tone="bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
          />
          <StatCard
            label="GIFs"
            value={num(mediaStats.gifs)}
            hint="Looping clips"
            icon={Activity}
            tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            label="Active creators"
            value={num(mediaStats.creators)}
            hint="Users creating media"
            icon={Users}
            tone="bg-pink-100 text-pink-600 dark:bg-pink-950/60 dark:text-pink-400"
          />
        </div>
      )}

      <Panel
        title={`All generated media (${mediaStats?.total ?? mediaItems.length})`}
        subtitle="Every image, video and GIF generated across users with original prompts and creator accounts"
        right={
          <div className="flex flex-wrap items-center gap-2.5">
            {mediaUserScope && (
              <button
                onClick={() => {
                  setMediaUserScope(null);
                  updateUrl({ mediaUser: null });
                }}
                className="flex items-center gap-1.5 rounded-full bg-orange-50 py-1 pl-3 pr-2 text-xs font-medium text-orange-700 hover:bg-orange-100 dark:bg-orange-950/50 dark:text-orange-300"
              >
                User: {mediaUserScope.label}
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                value={mediaSearch}
                onChange={(e) => {
                  setMediaSearch(e.target.value);
                  updateUrl({ mediaSearch: e.target.value.trim() ? e.target.value.trim() : null }, true);
                }}
                placeholder="Search prompt or user"
                className="w-52 max-w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-500/15 dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            <button
              onClick={() => void loadMedia()}
              title="Refresh media"
              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mediaLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
        flush={false}
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All media', count: mediaStats?.total },
                { id: 'image', label: 'Images', count: mediaStats?.images },
                { id: 'video', label: 'Videos', count: mediaStats?.videos },
                { id: 'gif', label: 'GIFs', count: mediaStats?.gifs },
              ] as const
            ).map((tab) => {
              const active = mediaKind === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setMediaKind(tab.id);
                    updateUrl({ mediaKind: tab.id === 'all' ? null : tab.id });
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-px text-[10px] font-mono tabular-nums ${
                        active ? 'bg-white/20 text-white dark:bg-black/20 dark:text-zinc-900' : 'text-zinc-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
            {[
              { label: 'All time', val: 0 },
              { label: '7D', val: 7 },
              { label: '30D', val: 30 },
              { label: '90D', val: 90 },
              { label: '1Y', val: 365 },
            ].map((d) => (
              <button
                key={d.val}
                onClick={() => {
                  setMediaDays(d.val);
                  updateUrl({ mediaDays: d.val === 0 ? null : String(d.val) });
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  mediaDays === d.val
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-700 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {mediaLoading && !mediaItems.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
            ))}
          </div>
        ) : mediaItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {mediaItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                onPreview={(it) => openMediaModal(it)}
                onCopyPrompt={(text, id) => copyPrompt(text, id)}
                onDownload={(it) => downloadMedia(it)}
                onUserClick={(u) => showMediaFor(u)}
                copied={copiedPromptId === item.id}
              />
            ))}
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-zinc-500">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-zinc-300 dark:text-zinc-600" />
            <p className="font-semibold text-zinc-700 dark:text-zinc-300">No generated media found</p>
            <p className="mt-1 text-xs text-zinc-400">
              {mediaUserScope || mediaSearch || mediaKind !== 'all'
                ? 'Try broadening your filters or clearing search.'
                : 'Generated images and videos will appear here once users request them in chat.'}
            </p>
            {(mediaUserScope || mediaSearch || mediaKind !== 'all') && (
              <button
                onClick={() => {
                  setMediaUserScope(null);
                  setMediaSearch('');
                  setMediaKind('all');
                  updateUrl({ mediaUser: null, mediaSearch: null, mediaKind: null });
                }}
                className="mt-4 rounded-lg bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}

        {mediaNextBefore && (
          <div className="mt-8 text-center">
            <button
              onClick={() => void loadMoreMedia()}
              disabled={mediaLoadingMore}
              className="rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800 transition-colors shadow-xs"
            >
              {mediaLoadingMore ? 'Loading more media…' : 'Load more generated media'}
            </button>
          </div>
        )}
      </Panel>
    </div>
  );

  // ---------- Layout Sidebar ----------

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-zinc-200 px-5 dark:border-zinc-800">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 shadow-xs dark:border-zinc-700 dark:bg-zinc-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-chart-transparent.png" alt="Ask Leo" className="h-full w-full object-contain" />
        </span>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Ask Leo</div>
          <div className="text-[11px] font-medium text-orange-600 dark:text-orange-400">Admin panel</div>
        </div>
        <button onClick={() => setNavOpen(false)} className="ml-auto rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 md:hidden dark:hover:bg-zinc-800" title="Close menu">
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        <div className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Tracking</div>
        {NAV.map((item) => {
          const active = item.id === section;
          return (
            <button
              key={item.id}
              onClick={() => go(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
              {item.id === 'wallet' && walletData && walletData.balance !== null && (
                <span className="ml-auto text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {usd(walletData.balance)}
                </span>
              )}
              {item.id === 'users' && totals && <span className="ml-auto text-xs tabular-nums text-zinc-400">{totals.users}</span>}
              {item.id === 'media' && mediaStats && <span className="ml-auto text-xs tabular-nums text-zinc-400">{mediaStats.total}</span>}
              {item.id === 'models' && overview && <span className="ml-auto text-xs tabular-nums text-zinc-400">{overview.byModel.length}</span>}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to chat
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-zinc-50 text-sm text-zinc-800 dark:bg-[#111113] dark:text-zinc-200">
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white md:block dark:border-zinc-800 dark:bg-[#18181b]">{sidebar}</aside>
      {navOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#18181b]">{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-200 bg-white px-4 sm:px-6 dark:border-zinc-800 dark:bg-[#18181b]">
          <button onClick={() => setNavOpen(true)} className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800" title="Menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-zinc-400">Admin / {current.label}</div>
            <h1 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-50">{current.label}</h1>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 sm:flex dark:border-zinc-700 dark:bg-zinc-900">
              {RANGES.map((d) => (
                <button
                  key={d}
                  onClick={() => changeDays(d)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    d === days
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-700 dark:text-zinc-50'
                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {d === 365 ? '1Y' : `${d}D`}
                </button>
              ))}
            </div>
            <select
              value={days}
              onChange={(e) => changeDays(Number(e.target.value))}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs sm:hidden dark:border-zinc-700 dark:bg-zinc-900"
              aria-label="Time range"
            >
              {RANGES.map((d) => (
                <option key={d} value={d}>
                  {d === 365 ? '1 year' : `${d} days`}
                </option>
              ))}
            </select>
            <button
              onClick={() => void load()}
              title="Refresh"
              className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {me && (
              <div className="flex items-center gap-2.5 border-l border-zinc-200 pl-3 dark:border-zinc-800">
                <Avatar name={me.name} email={me.email} />
                <div className="hidden leading-tight lg:block">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {me.name || me.email.split('@')[0]}
                    <span className="rounded bg-orange-100 px-1 py-px text-[10px] font-semibold text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">Admin</span>
                  </div>
                  <div className="text-[11px] text-zinc-500">{me.email}</div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <p className="mb-5 text-xs text-zinc-500 dark:text-zinc-400">
              {current.hint}. Costs are what OpenRouter charged, in USD{overview ? `, since ${date(overview.since)}` : ''}.
            </p>

            {error && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>
            )}

            {loading && !overview ? (
              <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <div className="h-64 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
                  <div className="h-64 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
                </div>
                <div className="h-72 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
              </div>
            ) : (
              <>
                {section === 'overview' && overviewSection}
                {section === 'wallet' && walletSection}
                {section === 'users' && usersSection}
                {section === 'media' && mediaSection}
                {section === 'models' && modelsSection}
                {section === 'requests' && requestsSection}
              </>
            )}

            <p className="mt-8 pb-4 text-[11px] text-zinc-400">
              Counts chat answers only. Small helper calls (chat titles, prompt enhancing, voice typing, memory) and web search fees aren&apos;t included.
            </p>
          </div>
        </main>
      </div>

      {/* Lightbox / Media Modal */}
      {previewItem && (
        <MediaLightboxModal
          item={previewItem}
          onClose={closeMediaModal}
          onCopyPrompt={(text, id) => copyPrompt(text, id)}
          onDownload={(it) => downloadMedia(it)}
          onUserClick={(u) => showMediaFor(u)}
          copied={copiedPromptId === previewItem.id}
        />
      )}

      {/* Request Usage Details Modal */}
      {selectedRequestId && (
        <UsageDetailsModal
          requestId={selectedRequestId}
          initialRow={
            requests.find((r) => r.id === selectedRequestId) ||
            (() => {
              const tx = transactions.find((t) => t.id === selectedRequestId);
              if (!tx) return null;
              return {
                id: tx.id,
                createdAt: tx.date,
                user: tx.user,
                tier: 'pro',
                model: tx.details?.model || '—',
                taskType: tx.details?.taskType || 'chat',
                complexity: 'moderate',
                status: tx.status,
                errorKind: tx.details?.errorKind || null,
                inputTokens: tx.details?.inputTokens ?? null,
                outputTokens: tx.details?.outputTokens ?? null,
                costUsd: tx.amountUsd,
                estCostUsd: tx.amountUsd,
                latencyMs: tx.details?.latencyMs ?? null,
                prompt: tx.details?.prompt ?? null,
              } as RequestRow;
            })()
          }
          onClose={closeUsageModal}
          onUserClick={(u) => showRequestsFor(u)}
        />
      )}
    </div>
  );
}
