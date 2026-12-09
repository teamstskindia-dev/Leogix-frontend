import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminDashboard } from './AdminDashboard';

export const metadata: Metadata = { title: 'Admin · Usage & Costs | Ask Leo' };

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh overflow-hidden bg-zinc-50 dark:bg-[#111113]">
          <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white md:block dark:border-zinc-800 dark:bg-[#18181b] p-4 space-y-3 animate-pulse">
            <div className="h-8 w-32 rounded-lg bg-zinc-200/70 dark:bg-zinc-800" />
            <div className="space-y-2 pt-4">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/80" />
              ))}
            </div>
          </aside>
          <div className="flex-1 p-6 space-y-6 animate-pulse">
            <div className="h-8 w-48 rounded-lg bg-zinc-200/70 dark:bg-zinc-800" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-28 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="h-64 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
              <div className="h-64 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#18181b]" />
            </div>
          </div>
        </div>
      }
    >
      <AdminDashboard />
    </Suspense>
  );
}
