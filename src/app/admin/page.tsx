import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminDashboard } from './AdminDashboard';

export const metadata: Metadata = { title: 'Admin · Usage & Costs | Ask Leo' };

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-zinc-50 dark:bg-[#111113]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
        </div>
      }
    >
      <AdminDashboard />
    </Suspense>
  );
}
