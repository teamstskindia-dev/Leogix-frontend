'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Search, X } from 'lucide-react';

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

interface Overview {
  since: string;
  days: number;
  totals: { requests: number; costUsd: number; inputTokens: number; outputTokens: number; users: number; activeUsers: number };
  byModel: { model: string; requests: number; costUsd: number; inputTokens: number; outputTokens: number }[];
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
  status: string;
  errorKind: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costUsd: number | null;
  estCostUsd: number;
  latencyMs: number | null;
  prompt: string | null;
}

// Who the request list is narrowed to: a user, all guests, or everyone
type RequestScope = { id: string; label: string } | null;

const RANGES = [7, 30, 90, 365];
const PAGE_SIZE = 100;

// Per-request costs are fractions of a cent, so small amounts keep more decimals
const usd = (n: number | null | undefined) => {
  if (n === null || n === undefined) return '—';
  if (n === 0) return '$0';
  return `$${n.toFixed(n < 0.01 ? 5 : n < 1 ? 4 : 2)}`;
};
const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString());
const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const date = (iso: string) => new Date(iso).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
// "openai/gpt-5-mini" → "gpt-5-mini" (the provider is shown on hover)
const shortModel = (id: string) => id.split('/').pop() ?? id;

const isPro = (u: Pick<UserRow, 'plan' | 'planExpiresAt'>) =>
  u.plan === 'pro' && (!u.planExpiresAt || new Date(u.planExpiresAt) > new Date());

async function getJson<T>(url: string): Promise<{ data?: T; status: number; error?: string }> {
  const res = await fetch(url, { cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  return res.ok ? { data: body as T, status: res.status } : { status: res.status, error: body.error };
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60 px-4 py-3">
      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{hint}</div>}
    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
        {right}
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">{children}</div>
    </section>
  );
}

const th = 'px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400 whitespace-nowrap';
const td = 'px-3 py-2 align-top whitespace-nowrap';
const tdNum = `${td} text-right tabular-nums`;

function ModelChips({ models }: { models: ModelUse[] }) {
  if (!models.length) return <span className="text-zinc-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {models.slice(0, 3).map((m) => (
        <span
          key={m.model}
          title={`${m.model}: ${m.requests} request(s)`}
          className="rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-300"
        >
          {shortModel(m.model)} · {m.requests}
        </span>
      ))}
      {models.length > 3 && <span className="text-[11px] text-zinc-500">+{models.length - 3} more</span>}
    </div>
  );
}

export function AdminDashboard() {
  const [days, setDays] = useState(30);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [scope, setScope] = useState<RequestScope>(null);
  const [userFilter, setUserFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [denied, setDenied] = useState<'login' | 'forbidden' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestsUrl = useCallback(
    (before?: string) => {
      const params = new URLSearchParams({ days: String(days), limit: String(PAGE_SIZE) });
      if (scope) params.set('userId', scope.id);
      if (before) params.set('before', before);
      return `/api/admin/requests?${params}`;
    },
    [days, scope],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, rq] = await Promise.all([
        getJson<Overview>(`/api/admin/overview?days=${days}`),
        getJson<{ requests: RequestRow[]; nextBefore: string | null }>(requestsUrl()),
      ]);
      if (ov.status === 401 || rq.status === 401) return setDenied('login');
      if (ov.status === 403 || rq.status === 403) return setDenied('forbidden');
      if (!ov.data || !rq.data) return setError(ov.error || rq.error || 'Could not load the dashboard.');
      setDenied(null);
      setOverview(ov.data);
      setRequests(rq.data.requests);
      setNextBefore(rq.data.nextBefore);
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [days, requestsUrl]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading data for the selected range / user
    void load();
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

  const showRequestsFor = (next: RequestScope) => {
    setScope(next);
    document.getElementById('requests')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (denied) {
    return (
      <div className="h-dvh overflow-y-auto bg-white dark:bg-[#18181b]">
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
            {denied === 'login' ? 'Please log in' : 'Admins only'}
          </h1>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {denied === 'login'
              ? 'Log in with an admin account to see usage and costs.'
              : "This account doesn't have access to the admin dashboard."}
          </p>
          <Link href="/" className="mt-6 inline-block text-sm font-medium text-orange-600 dark:text-orange-400 hover:underline">
            ← Back to Ask Leo
          </Link>
        </div>
      </div>
    );
  }

  const filter = userFilter.trim().toLowerCase();
  const users = (overview?.users ?? []).filter(
    (u) => !filter || u.email.toLowerCase().includes(filter) || (u.name ?? '').toLowerCase().includes(filter),
  );
  const totals = overview?.totals;

  return (
    <div className="h-dvh overflow-y-auto bg-white dark:bg-[#18181b] text-sm text-zinc-800 dark:text-zinc-200">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Link href="/" className="text-sm text-orange-600 dark:text-orange-400 hover:underline">
          ← Back to Ask Leo
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Usage &amp; costs</h1>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Every chat answer: who asked, which model answered and what it cost (OpenRouter charges, in USD).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-800 p-0.5">
              {RANGES.map((d) => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    d === days
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {d === 365 ? '1 year' : `${d} days`}
                </button>
              ))}
            </div>
            <button
              onClick={() => void load()}
              title="Refresh"
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-1.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {totals && (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="Total spend" value={usd(totals.costUsd)} hint={`last ${days} days`} />
            <Stat label="AI answers" value={num(totals.requests)} />
            <Stat label="Users" value={num(totals.users)} hint={`${num(totals.activeUsers)} active in range`} />
            <Stat label="Tokens in / out" value={`${num(totals.inputTokens)} / ${num(totals.outputTokens)}`} />
            <Stat
              label="Guests (not logged in)"
              value={usd(overview?.guests.costUsd)}
              hint={`${num(overview?.guests.requests)} answers`}
            />
          </div>
        )}

        <Section
          title={`Users (${users.length})`}
          right={
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                placeholder="Search name or email"
                className="w-56 max-w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent py-1.5 pl-8 pr-3 text-xs outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
              />
            </div>
          }
        >
          <table className="w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th className={th}>User</th>
                <th className={th}>Plan</th>
                <th className={`${th} text-right`}>Answers</th>
                <th className={`${th} text-right`}>Spend</th>
                <th className={`${th} text-right`}>Tokens in / out</th>
                <th className={th}>Models used</th>
                <th className={th}>Last active</th>
                <th className={th}>Joined</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50">
                  <td className={td}>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">{u.name || u.email.split('@')[0]}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{u.email}</div>
                  </td>
                  <td className={td}>
                    <span className={isPro(u) ? 'font-semibold text-orange-600 dark:text-orange-400' : ''}>
                      {isPro(u) ? 'Pro' : 'Free'}
                    </span>
                    {u.role === 'admin' && <span className="ml-1.5 text-[11px] text-zinc-500">admin</span>}
                  </td>
                  <td className={tdNum}>{num(u.requests)}</td>
                  <td className={`${tdNum} font-medium text-zinc-900 dark:text-zinc-100`}>{usd(u.costUsd)}</td>
                  <td className={tdNum}>
                    {num(u.inputTokens)} / {num(u.outputTokens)}
                  </td>
                  <td className={`${td} whitespace-normal min-w-48`}>
                    <ModelChips models={u.models} />
                  </td>
                  <td className={td}>{dateTime(u.lastActiveAt)}</td>
                  <td className={td}>{date(u.createdAt)}</td>
                  <td className={td}>
                    {u.requests > 0 && (
                      <button
                        onClick={() => showRequestsFor({ id: u.id, label: u.email })}
                        className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline"
                      >
                        View prompts
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {overview && overview.guests.requests > 0 && !filter && (
                <tr className="bg-zinc-50/40 dark:bg-zinc-900/30">
                  <td className={td}>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">Guests</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Not logged in (prompts aren&apos;t saved)</div>
                  </td>
                  <td className={td}>—</td>
                  <td className={tdNum}>{num(overview.guests.requests)}</td>
                  <td className={`${tdNum} font-medium text-zinc-900 dark:text-zinc-100`}>{usd(overview.guests.costUsd)}</td>
                  <td className={tdNum}>
                    {num(overview.guests.inputTokens)} / {num(overview.guests.outputTokens)}
                  </td>
                  <td className={`${td} whitespace-normal min-w-48`}>
                    <ModelChips models={overview.guests.models} />
                  </td>
                  <td className={td}>{dateTime(overview.guests.lastActiveAt)}</td>
                  <td className={td}>—</td>
                  <td className={td}>
                    <button
                      onClick={() => showRequestsFor({ id: 'guest', label: 'Guests' })}
                      className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline"
                    >
                      View answers
                    </button>
                  </td>
                </tr>
              )}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-zinc-500">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Section>

        <Section title="By model">
          <table className="w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th className={th}>Model</th>
                <th className={`${th} text-right`}>Answers</th>
                <th className={`${th} text-right`}>Spend</th>
                <th className={`${th} text-right`}>Avg per answer</th>
                <th className={`${th} text-right`}>Tokens in / out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {(overview?.byModel ?? []).map((m) => (
                <tr key={m.model}>
                  <td className={`${td} font-medium text-zinc-900 dark:text-zinc-100`}>{m.model}</td>
                  <td className={tdNum}>{num(m.requests)}</td>
                  <td className={tdNum}>{usd(m.costUsd)}</td>
                  <td className={tdNum}>{usd(m.requests ? m.costUsd / m.requests : 0)}</td>
                  <td className={tdNum}>
                    {num(m.inputTokens)} / {num(m.outputTokens)}
                  </td>
                </tr>
              ))}
              {overview && overview.byModel.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                    No AI answers in this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Section>

        <div id="requests" className="scroll-mt-4" />
        <Section
          title="Prompts & charges"
          right={
            scope && (
              <button
                onClick={() => setScope(null)}
                className="flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800 py-1 pl-2.5 pr-1.5 text-xs text-zinc-700 dark:text-zinc-300"
              >
                {scope.label}
                <X className="h-3.5 w-3.5" />
              </button>
            )
          }
        >
          <table className="w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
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
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50">
                  <td className={td}>{dateTime(r.createdAt)}</td>
                  <td className={td}>
                    {r.user ? (
                      <span title={r.user.email}>{r.user.name || r.user.email}</span>
                    ) : (
                      <span className="text-zinc-500">Guest</span>
                    )}
                  </td>
                  <td className={`${td} whitespace-normal min-w-64 max-w-md`}>
                    {r.prompt ? (
                      <span className="line-clamp-3 break-words" title={r.prompt}>
                        {r.prompt}
                      </span>
                    ) : (
                      <span className="text-zinc-400">{r.user ? '(not found)' : '(guest chats aren’t saved)'}</span>
                    )}
                  </td>
                  <td className={td} title={r.model}>
                    {shortModel(r.model)}
                  </td>
                  <td className={td}>
                    {r.taskType}
                    <span className="text-zinc-400"> · {r.complexity}</span>
                  </td>
                  <td className={tdNum}>
                    {num(r.inputTokens)} / {num(r.outputTokens)}
                  </td>
                  <td className={`${tdNum} font-medium text-zinc-900 dark:text-zinc-100`}>
                    {r.costUsd !== null ? (
                      usd(r.costUsd)
                    ) : (
                      <span className="text-zinc-400" title="Actual charge unknown; this is the estimate">
                        ~{usd(r.estCostUsd)}
                      </span>
                    )}
                  </td>
                  <td className={tdNum}>{r.latencyMs !== null ? `${(r.latencyMs / 1000).toFixed(1)}s` : '—'}</td>
                  <td className={td}>
                    <span
                      className={
                        r.status === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : r.status === 'aborted'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }
                      title={r.errorKind ?? undefined}
                    >
                      {r.status === 'aborted' ? 'stopped' : r.status}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && requests.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-zinc-500">
                    No AI answers in this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Section>
        {nextBefore && (
          <div className="mt-3 text-center">
            <button
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="rounded-lg border border-zinc-200 dark:border-zinc-800 px-4 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900 disabled:opacity-50"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}

        <p className="mt-8 pb-6 text-[11px] text-zinc-500 dark:text-zinc-400">
          Counts chat answers only. Small helper calls (chat titles, prompt enhancing, voice typing, memory) aren&apos;t
          included yet. Since {overview ? date(overview.since) : '…'}.
        </p>
      </div>
    </div>
  );
}
