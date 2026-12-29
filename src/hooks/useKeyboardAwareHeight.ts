'use client';

import { useEffect } from 'react';

/**
 * Tablets and phones: keeps the app exactly as tall as the part of the screen above the on-screen
 * keyboard. iPad / iPhone Safari doesn't shrink the page (100dvh) when the keyboard opens, it just
 * covers the bottom of it, which hid the message box. The height is set as --app-height.
 */
export function useKeyboardAwareHeight() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    // The tallest the page has been at this width: Android shrinks the whole page for the keyboard
    let full = { width: 0, height: 0 };
    const update = () => {
      // Zoomed in with two fingers: the visible area is small on purpose, leave the layout alone
      if (Math.abs(viewport.scale - 1) > 0.01) return;
      root.style.setProperty('--app-height', `${Math.round(viewport.height)}px`);
      // Phones hide the bottom bar while typing (globals.css)
      full = { width: viewport.width, height: full.width === viewport.width ? Math.max(full.height, viewport.height) : viewport.height };
      root.toggleAttribute('data-keyboard', full.height - viewport.height > 150 && !!document.activeElement?.matches('input, textarea'));
      // Safari also scrolls the page up to show the focused box; the app already fits, so undo it
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.style.removeProperty('--app-height');
      root.removeAttribute('data-keyboard');
    };
  }, []);
}
