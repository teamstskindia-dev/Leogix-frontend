'use client';

import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { hasProPlan } from '../Sidebar';

interface MobileHeaderProps {
  onOpenMenu: () => void;
  // Missing while payments are off on the backend
  onUpgrade?: () => void;
}

const ACTION = 'h-11 rounded-2xl bg-white px-3.5 text-sm max-[359px]:px-2.5 font-bold text-[#2a1746] transition enabled:active:scale-95';

/** Phones: the top of the home screen, on the hero's gradient. */
export const MobileHeader: React.FC<MobileHeaderProps> = ({ onOpenMenu, onUpgrade }) => {
  const { user, isLoading, openAuthModal } = useAuth();
  return (
    <header className="relative flex h-[46px] items-center justify-between md:hidden">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="flex h-[46px] w-[46px] items-center justify-center rounded-2xl border border-white/30 bg-white/20 text-white transition active:scale-95"
      >
        <svg viewBox="0 0 16 12" className="h-3 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M1 1.5h14M1 6h14M1 10.5h9" />
        </svg>
      </button>
      <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2">
        <span className="h-[34px] w-[34px] rounded-[10px] bg-white p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-chart-transparent.png" alt="" className="h-full w-full object-contain" />
        </span>
        <span className="whitespace-nowrap text-[19px] font-semibold text-white">Ask Leo</span>
      </div>
      {isLoading ? null : !user ? (
        <button type="button" onClick={() => openAuthModal('login')} className={ACTION}>
          Log in
        </button>
      ) : (
        !hasProPlan(user) && (
          <button type="button" onClick={onUpgrade} disabled={!onUpgrade} title={onUpgrade ? undefined : 'Upgrades are not available yet'} className={ACTION}>
            Upgrade
          </button>
        )
      )}
    </header>
  );
};
