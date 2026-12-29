'use client';

import React, { useRef, useState } from 'react';
import { Compass, House, LayoutGrid, Plus, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDismiss } from './home/ChipMenu';
import type { ComposerMode } from './home/homeContent';
import { AccountMenu, CREATE } from './Sidebar';

interface MobileNavProps {
  // null: a page that has no tab of its own (the image studio)
  active: 'home' | 'explore' | 'library' | null;
  onHome: () => void;
  onExplore: () => void;
  onCreate: (mode: ComposerMode) => void;
  onLibrary: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

/** Phones: the bar at the bottom of the home screen and the library. */
export const MobileNav: React.FC<MobileNavProps> = ({ active, onHome, onExplore, onCreate, onLibrary, theme, onToggleTheme, onOpenSettings }) => {
  const { user, openAuthModal } = useAuth();
  const ref = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<'create' | 'me' | null>(null);
  const close = () => setPanel(null);
  useDismiss(ref, panel !== null, close);

  const tab = (label: string, Icon: LucideIcon, current: boolean, onClick: () => void, opensMenu = false) => (
    <button
      type="button"
      onClick={() => {
        if (!opensMenu) close();
        onClick();
      }}
      aria-current={current && !opensMenu ? 'page' : undefined}
      aria-haspopup={opensMenu ? 'menu' : undefined}
      aria-expanded={opensMenu ? current : undefined}
      className={`flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium leading-[14px] transition-colors active:scale-95 ${
        current ? 'text-leo-text' : 'text-leo-muted'
      }`}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );

  return (
    <nav ref={ref} aria-label="Bottom" className="leo-nav relative z-30 shrink-0 select-none border-t border-leo-line bg-leo-side px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[3px] md:hidden">
      {panel === 'create' && (
        <>
          <div className="leo-fade fixed inset-0 -z-10 bg-black/60" onClick={close} aria-hidden="true" />
          <div role="menu" aria-label="Create" className="leo-pop absolute inset-x-4 bottom-full mb-4 grid grid-cols-2 gap-2 rounded-[24px] border border-leo-line bg-leo-side p-3 shadow-2xl shadow-black/40">
            {CREATE.map(({ mode, label, icon: Icon, color }) => (
              <button
                key={mode}
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  onCreate(mode);
                }}
                className="flex h-[60px] items-center gap-3 rounded-2xl border border-leo-line bg-leo-card px-3.5 text-[15px] font-medium text-leo-text transition active:scale-[0.97]"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${color}`}>
                  <Icon className="h-[17px] w-[17px]" />
                </span>
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      {panel === 'me' && user && (
        <AccountMenu theme={theme} onToggleTheme={onToggleTheme} onOpenSettings={onOpenSettings} onClose={close} className="right-4 mb-3" />
      )}
      <div className="mx-auto flex max-w-lg">
        {tab('Home', House, active === 'home', onHome)}
        {tab('Explore', Compass, active === 'explore', onExplore)}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={() => setPanel(panel === 'create' ? null : 'create')}
            aria-label="Create"
            aria-haspopup="menu"
            aria-expanded={panel === 'create'}
            className="flex h-14 w-full max-w-[75px] items-center justify-center rounded-[20px] bg-white text-[#17141f] shadow-[0_8px_24px_rgba(124,58,237,0.5)] transition active:scale-95"
          >
            <Plus className={`h-[22px] w-[22px] transition-transform ${panel === 'create' ? 'rotate-45' : ''}`} />
          </button>
        </div>
        {tab('Library', LayoutGrid, active === 'library', onLibrary)}
        {tab('Me', UserRound, panel === 'me', () => (user ? setPanel(panel === 'me' ? null : 'me') : openAuthModal('login')), true)}
      </div>
    </nav>
  );
};
