import React from 'react';
import Link from 'next/link';
import { LEGAL } from './legal-config';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="h-screen overflow-y-auto bg-white dark:bg-[#18181b] text-zinc-800 dark:text-zinc-200">
      <div className="max-w-2xl mx-auto px-5 py-12">
        <Link href="/" className="text-sm text-orange-600 dark:text-orange-400 hover:underline">
          ← Back to Ask Leo
        </Link>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{title}</h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Last updated: {LEGAL.lastUpdated}</p>
        <div className="mt-8 space-y-6 text-[15px] leading-7 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-900 dark:[&_h2]:text-zinc-50 [&_h2]:mt-8 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5">
          {children}
        </div>
      </div>
    </div>
  );
}
