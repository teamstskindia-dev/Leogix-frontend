'use client';

import { useEffect } from 'react';

/**
 * Only one video (or audio) plays at a time, like ChatGPT: when one starts, every other one on the
 * page pauses. The "play" event doesn't bubble, so it is caught on the way down instead.
 */
export function useSinglePlayingMedia() {
  useEffect(() => {
    const onPlay = (e: Event) => {
      const started = e.target;
      if (!(started instanceof HTMLMediaElement)) return;
      document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((media) => {
        if (media !== started && !media.paused) media.pause();
      });
    };
    document.addEventListener('play', onPlay, true);
    return () => document.removeEventListener('play', onPlay, true);
  }, []);
}
