'use client';

import React from 'react';

export const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-leo-link';

/** Arrow keys move between the choices of a radiogroup. */
export const moveChoice = (e: React.KeyboardEvent<HTMLElement>) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const all = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]'));
  const next = all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length];
  next.focus();
  next.click();
};

interface ChoiceProps {
  checked: boolean;
  // Reached with Tab: the checked one, unless that one isn't shown
  tabStop?: boolean;
  onSelect: () => void;
  className: string;
  children: React.ReactNode;
}

export const Choice: React.FC<ChoiceProps> = ({ checked, tabStop = checked, onSelect, className, children }) => (
  <button
    type="button"
    role="radio"
    aria-checked={checked}
    tabIndex={tabStop ? 0 : -1}
    onClick={onSelect}
    className={`flex items-center justify-center font-medium transition active:scale-[0.97] ${FOCUS} ${className}`}
  >
    {children}
  </button>
);
