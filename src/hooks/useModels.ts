'use client';

import { useEffect, useState } from 'react';
import { AIModel } from '@/types';
import { AI_MODELS } from '@/data/mockData';

interface ApiModel {
  id: string;
  name: string;
  family?: string;
  tier: 'auto' | 'economy' | 'standard' | 'premium';
  contextWindow?: number;
}

function formatContext(tokens?: number) {
  if (!tokens) return '';
  return tokens >= 1_000_000 ? `${Math.round(tokens / 100_000) / 10}M` : `${Math.round(tokens / 1000)}k`;
}

const BADGE: Record<string, string | undefined> = { standard: 'Signed in', premium: 'Pro' };

function toAIModel(m: ApiModel): AIModel {
  if (m.tier === 'auto') return AI_MODELS[0];
  return {
    id: m.id,
    name: m.name,
    shortName: m.name,
    provider: m.family ? m.family.charAt(0).toUpperCase() + m.family.slice(1) : 'Model',
    contextWindow: formatContext(m.contextWindow),
    latencyAvg: '',
    badge: BADGE[m.tier],
    category: 'text',
  };
}

/**
 * Models the backend can route to right now (e.g. only free models in free mode), so the
 * picker never offers something that will fail. Falls back to the bundled list offline.
 */
export function useModels(): AIModel[] {
  const [models, setModels] = useState<AIModel[]>(AI_MODELS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/models', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const list: ApiModel[] = Array.isArray(data?.models) ? data.models : [];
        if (!cancelled && list.length > 0) setModels(list.map(toAIModel));
      } catch {
        // keep the bundled list
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return models;
}
