'use client';

import { useEffect, useState } from 'react';

export type MadeKind = 'image' | 'video';

/**
 * What Leo made in the user's recent chats, by chat id, from the newest page of the library (the
 * chat list itself doesn't say). `refreshKey`: a new value asks again, e.g. when another chat opens.
 */
export function useChatKinds(userId: string | undefined, refreshKey: string): Map<string, MadeKind> {
  const [kinds, setKinds] = useState<Map<string, MadeKind>>(() => new Map());

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    fetch('/api/library', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: { conversationId: string | null; mimeType: string }[] } | null) => {
        if (!Array.isArray(data?.items)) return;
        const next = new Map<string, MadeKind>();
        for (const item of data.items) {
          // Newest first: the last thing made in a chat decides its icon
          if (item.conversationId && !next.has(item.conversationId)) {
            next.set(item.conversationId, item.mimeType.startsWith('video/') ? 'video' : 'image');
          }
        }
        setKinds(next);
      })
      // Only icons depend on it: the chats keep the plain one
      .catch(() => undefined);
    return () => controller.abort();
  }, [userId, refreshKey]);

  return kinds;
}
