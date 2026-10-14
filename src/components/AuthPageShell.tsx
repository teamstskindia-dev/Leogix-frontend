import React from 'react';

// Centered card used by standalone auth pages (reset password, verify email)
export function AuthPageShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-full h-screen overflow-y-auto flex items-center justify-center p-4 bg-zinc-50 dark:bg-[#18181b]">
      <div className="w-full max-w-sm bg-white dark:bg-[#1c1c20] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl px-6 pt-8 pb-6 text-zinc-900 dark:text-zinc-100">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-2 flex items-center justify-center shadow-xs mb-4">
            <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
