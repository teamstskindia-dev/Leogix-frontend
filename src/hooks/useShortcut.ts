'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const isMacClient = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Keyboard shortcut text for the user's OS, e.g. useShortcut('Shift', 'O') →
 * "⇧⌘O" on a Mac, "Ctrl+Shift+O" elsewhere. Renders the Windows form on the server.
 */
export function useShortcut(...keys: string[]): string {
  const isMac = useSyncExternalStore(subscribe, isMacClient, () => false);
  if (isMac) {
    const symbols: Record<string, string> = { Shift: '⇧', Alt: '⌥' };
    const mods = keys.slice(0, -1).map((k) => symbols[k] ?? k).join('');
    return `${mods}⌘${keys[keys.length - 1]}`;
  }
  return ['Ctrl', ...keys].join('+');
}

/**
 * New chat: Ctrl/⌘+Shift+O, like ChatGPT. Ctrl+N can't be used: Chrome and Edge open a new
 * window for it and never let the page handle it.
 */
export function isNewChatShortcut(e: KeyboardEvent) {
  return (e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o';
}
