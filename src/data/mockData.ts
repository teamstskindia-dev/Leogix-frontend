import { AIModel, ChatMessage, CodeArtifact, Session, Workspace } from '@/types';

export const WORKSPACES: Workspace[] = [
  {
    id: 'ws-1',
    name: 'Ask Leo Systems Core',
    slug: 'leogix-systems',
    initials: 'LX',
    tier: 'Enterprise',
    active: true,
  },
  {
    id: 'ws-2',
    name: 'Autonomous Agent Fleet',
    slug: 'agent-fleet',
    initials: 'AF',
    tier: 'Enterprise',
    active: false,
  },
  {
    id: 'ws-3',
    name: 'Infrastructure & Ops',
    slug: 'infra-ops',
    initials: 'IO',
    tier: 'Team',
    active: false,
  },
];

// "auto" lets the backend's 4-layer router pick the cheapest capable model per message.
// The other ids pin a model (must exist in the backend catalog: leogix-backend/src/llm/config/model-catalog.ts).
export const AI_MODELS: AIModel[] = [
  {
    id: 'auto',
    name: 'Ask Leo Auto',
    shortName: 'Auto',
    provider: 'Smart routing',
    contextWindow: 'Up to 1M',
    latencyAvg: 'Varies',
    badge: 'Best value',
    category: 'text',
  },
  {
    id: 'openai/gpt-oss-120b',
    name: 'GPT-OSS 120B',
    shortName: 'GPT-OSS 120B',
    provider: 'OpenAI (open weights)',
    contextWindow: '128k',
    latencyAvg: 'Fast',
    category: 'text',
  },
  {
    id: 'deepseek/deepseek-v3.2',
    name: 'DeepSeek V3.2',
    shortName: 'DeepSeek V3.2',
    provider: 'DeepSeek',
    contextWindow: '160k',
    latencyAvg: 'Medium',
    category: 'text',
  },
  {
    id: 'anthropic/claude-haiku-5.5',
    name: 'Claude Haiku 5.5',
    shortName: 'Haiku 5.5',
    provider: 'Anthropic',
    contextWindow: '1M',
    latencyAvg: 'Fast',
    category: 'multimodal',
  },
  {
    id: 'moonshotai/kimi-k2.6',
    name: 'Kimi K2.6',
    shortName: 'Kimi K2.6',
    provider: 'Moonshot AI',
    contextWindow: '256k',
    latencyAvg: 'Medium',
    badge: 'Signed in',
    category: 'multimodal',
  },
  {
    id: 'openai/gpt-5-mini',
    name: 'GPT-5 Mini',
    shortName: 'GPT-5 Mini',
    provider: 'OpenAI',
    contextWindow: '400k',
    latencyAvg: 'Medium',
    badge: 'Signed in',
    category: 'multimodal',
  },
  {
    id: 'anthropic/claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    shortName: 'Sonnet 5.5',
    provider: 'Anthropic',
    contextWindow: '1M',
    latencyAvg: 'Medium',
    badge: 'Pro',
    category: 'multimodal',
  },
  {
    id: 'openai/gpt-6-sol',
    name: 'GPT-6 Sol',
    shortName: 'GPT-6 Sol',
    provider: 'OpenAI',
    contextWindow: '1M',
    latencyAvg: 'Medium',
    badge: 'Pro',
    category: 'text',
  },
];

// Human-readable name for a model id coming back from the API / database
export function modelLabel(id?: string | null): string | undefined {
  if (!id) return undefined;
  return AI_MODELS.find((m) => m.id === id)?.name ?? id.split('/').pop();
}

export const MOCK_SESSIONS: Session[] = [
  {
    id: 'sess-1',
    title: 'Distributed Sliding Window Rate Limiter',
    mode: 'code',
    timestamp: '10m ago',
    dateGroup: 'Today',
    pinned: true,
    modelId: 'claude-3-7-sonnet',
    previewSnippet: 'Implemented Lua atomic token bucket with Redis cluster clustering.',
  },
  {
    id: 'sess-2',
    title: 'Cluster Telemetry Visualizer v2',
    mode: 'chat',
    timestamp: '42m ago',
    dateGroup: 'Today',
    pinned: false,
    modelId: 'claude-3-7-sonnet',
    previewSnippet: 'Real-time p99 latency sparklines and health nodes.',
  },
  {
    id: 'sess-3',
    title: 'Next.js 16 App Router Migration',
    mode: 'chat',
    timestamp: '2h ago',
    dateGroup: 'Today',
    pinned: false,
    modelId: 'gpt-4o',
    previewSnippet: 'Migrated server actions and cache invalidation strategies.',
  },
  {
    id: 'sess-4',
    title: 'Python Async Worker Architecture',
    mode: 'chat',
    timestamp: 'Yesterday',
    dateGroup: 'Yesterday',
    pinned: false,
    modelId: 'deepseek-r1',
    previewSnippet: 'Designed event loop queue with backpressure handling.',
  },
  {
    id: 'sess-5',
    title: 'Multi-tenant RBAC Postgres Schema',
    mode: 'code',
    timestamp: 'Oct 01',
    dateGroup: 'Yesterday',
    pinned: false,
    modelId: 'gpt-4o',
    previewSnippet: 'Row Level Security policy with tenant isolation keys.',
  },
  {
    id: 'sess-6',
    title: 'Kafka Consumer Lag Monitor Worker',
    mode: 'chat',
    timestamp: 'Sep 28',
    dateGroup: 'Previous 7 Days',
    pinned: false,
    modelId: 'deepseek-r1',
    previewSnippet: 'Backpressure backoff strategy with dead-letter queue.',
  },
];

export const SAMPLE_ARTIFACT_1: CodeArtifact = {
  id: 'art-1',
  title: 'Redis Sliding-Window Rate Limiter',
  filename: 'DistributedRateLimiter.ts',
  language: 'typescript',
  version: 2,
  description: 'Production Lua script with sliding logs, atomic window eviction, and microsecond precision.',
  code: `import Redis from 'ioredis';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetMs: number;
  retryAfterMs?: number;
}

export class DistributedRateLimiter {
  private redis: Redis;
  private readonly windowMs: number;
  private readonly maxRequests: number;

  // Lua script ensures atomic execution across distributed Redis nodes
  private readonly luaScript = \`
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local window = tonumber(ARGV[2])
    local limit = tonumber(ARGV[3])
    local clearBefore = now - window

    -- Remove elements older than sliding window
    redis.call('ZREMRANGEBYSCORE', key, 0, clearBefore)

    -- Count active entries in current window
    local currentRequests = redis.call('ZCARD', key)

    if currentRequests < limit then
      redis.call('ZADD', key, now, now)
      redis.call('PEXPIRE', key, window)
      return { 1, limit - currentRequests - 1, 0 }
    else
      local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
      local resetTime = oldest[2] + window - now
      return { 0, 0, math.max(0, resetTime) }
    end
  \`;

  constructor(redisClient: Redis, windowMs = 60000, maxRequests = 1200) {
    this.redis = redisClient;
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
  }

  async consume(tenantKey: string, cost = 1): Promise<RateLimitResult> {
    const key = \`ratelimit:\${tenantKey}\`;
    const now = Date.now();

    const [allowed, remaining, retryAfter] = (await this.redis.eval(
      this.luaScript,
      1,
      key,
      now,
      this.windowMs,
      this.maxRequests
    )) as [number, number, number];

    return {
      allowed: allowed === 1,
      limit: this.maxRequests,
      remaining: Math.max(0, remaining),
      resetMs: this.windowMs,
      retryAfterMs: retryAfter > 0 ? retryAfter : undefined,
    };
  }
}`,
  previewType: 'terminal',
  terminalLogs: [
    '[TEST] Initializing Redis cluster connection on 10.0.4.12:6379...',
    '[TEST] Registered Lua SHA: 9b2d8f1e56a7392c1094ea8e7b3',
    '[BENCHMARK] Executing 10,000 concurrent requests across 16 worker threads...',
    '[METRICS] p50: 0.42ms | p95: 1.18ms | p99: 2.05ms',
    '[VERIFIED] 0 race conditions detected. Atomic window eviction validated.',
    '[STATUS] RateLimiter instance ready for production traffic.',
  ],
};

export const SAMPLE_ARTIFACT_2: CodeArtifact = {
  id: 'art-2',
  title: 'Real-time Cluster Node Telemetry Visualizer',
  filename: 'ClusterTelemetry.tsx',
  language: 'tsx',
  version: 3,
  description: 'Interactive low-latency React canvas component for monitoring multi-region Kubernetes pods.',
  code: `import React, { useState, useEffect } from 'react';

interface NodeHealth {
  id: string;
  zone: string;
  load: number;
  memoryMb: number;
  status: 'healthy' | 'degraded' | 'syncing';
  p99Ms: number;
}

export default function ClusterTelemetry() {
  const [nodes, setNodes] = useState<NodeHealth[]>([
    { id: 'us-east-core-01', zone: 'us-east-1a', load: 42, memoryMb: 12480, status: 'healthy', p99Ms: 14.2 },
    { id: 'us-east-core-02', zone: 'us-east-1b', load: 88, memoryMb: 28400, status: 'degraded', p99Ms: 48.9 },
    { id: 'eu-west-edge-01', zone: 'eu-west-1a', load: 26, memoryMb: 8940, status: 'healthy', p99Ms: 9.8 },
    { id: 'ap-northeast-01', zone: 'ap-northeast-1', load: 51, memoryMb: 14200, status: 'syncing', p99Ms: 22.4 },
  ]);

  return (
    <div className="p-4 bg-[#1B1B1B] text-[#E6E8F1] border border-[#313131] rounded-lg font-mono text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-[#313131] mb-3">
        <span className="font-bold text-[#F75831]">CLUSTER TOPOLOGY (PROD-US-WEST)</span>
        <span className="text-[#878992]">POLL: 250ms | 4 ACTIVE PODS</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {nodes.map(n => (
          <div key={n.id} className="p-3 bg-[#313131] border border-[#878992]/30 rounded">
            <div className="flex justify-between font-semibold">
              <span>{n.id}</span>
              <span className={n.status === 'healthy' ? 'text-amber-400' : 'text-[#F75831]'}>
                {n.status.toUpperCase()}
              </span>
            </div>
            <div className="mt-2 text-[#C6C6C8]">
              Load: <span className="text-[#E6E8F1]">{n.load}%</span> | p99: <span className="text-[#E6E8F1]">{n.p99Ms}ms</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}`,
  previewType: 'component',
  previewHtml: `
    <div style="padding: 18px; font-family: ui-monospace, monospace; background: #1B1B1B; color: #E6E8F1; border-radius: 8px; border: 1px solid #313131;">
      <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #313131; padding-bottom: 10px; margin-bottom: 14px;">
        <span style="color: #F75831; font-weight: 700; font-size: 13px;">● CLUSTER TOPOLOGY (PROD-HYPER-01)</span>
        <span style="color: #878992; font-size: 12px;">INGEST: 142.8k req/sec</span>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <div style="background: #313131; border: 1px solid rgba(135,137,146,0.3); border-radius: 6px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 12px;">
            <span>us-east-core-01</span>
            <span style="color: #34d399;">HEALTHY</span>
          </div>
          <div style="margin-top: 8px; color: #C6C6C8; font-size: 11px;">
            CPU: 38% | Mem: 12.4GB | p99: 12.4ms
          </div>
          <div style="height: 4px; background: #1B1B1B; border-radius: 2px; margin-top: 8px; overflow: hidden;">
            <div style="width: 38%; height: 100%; background: #34d399;"></div>
          </div>
        </div>
        <div style="background: #313131; border: 1px solid rgba(135,137,146,0.3); border-radius: 6px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 12px;">
            <span>us-east-core-02</span>
            <span style="color: #F75831;">ELEVATED P99</span>
          </div>
          <div style="margin-top: 8px; color: #C6C6C8; font-size: 11px;">
            CPU: 84% | Mem: 28.1GB | p99: 46.2ms
          </div>
          <div style="height: 4px; background: #1B1B1B; border-radius: 2px; margin-top: 8px; overflow: hidden;">
            <div style="width: 84%; height: 100%; background: #F75831;"></div>
          </div>
        </div>
        <div style="background: #313131; border: 1px solid rgba(135,137,146,0.3); border-radius: 6px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 12px;">
            <span>eu-central-edge-01</span>
            <span style="color: #34d399;">HEALTHY</span>
          </div>
          <div style="margin-top: 8px; color: #C6C6C8; font-size: 11px;">
            CPU: 22% | Mem: 7.9GB | p99: 8.9ms
          </div>
          <div style="height: 4px; background: #1B1B1B; border-radius: 2px; margin-top: 8px; overflow: hidden;">
            <div style="width: 22%; height: 100%; background: #34d399;"></div>
          </div>
        </div>
        <div style="background: #313131; border: 1px solid rgba(135,137,146,0.3); border-radius: 6px; padding: 12px;">
          <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 12px;">
            <span>ap-southeast-01</span>
            <span style="color: #38bdf8;">SYNCING</span>
          </div>
          <div style="margin-top: 8px; color: #C6C6C8; font-size: 11px;">
            CPU: 49% | Mem: 16.2GB | p99: 18.5ms
          </div>
          <div style="height: 4px; background: #1B1B1B; border-radius: 2px; margin-top: 8px; overflow: hidden;">
            <div style="width: 49%; height: 100%; background: #38bdf8;"></div>
          </div>
        </div>
      </div>
    </div>
  `,
};

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    content:
      'We are seeing p99 latency spikes on our public API gateway during bursts. We need an enterprise-grade distributed sliding window rate limiter backed by Redis. It must use an atomic Lua script to avoid race conditions and return accurate reset headers.',
    timestamp: '10:42 AM',
  },
  {
    id: 'msg-2',
    role: 'assistant',
    model: 'Claude 3.7 Sonnet (Extended Thinking)',
    tokenCount: 1420,
    latencyMs: 312,
    timestamp: '10:43 AM',
    content: `I've analyzed the problem. Standard fixed-window or leaky-bucket approaches exhibit stampede effects at window boundaries. 

To eliminate boundary burst amplification and race conditions across distributed nodes, I designed an **atomic Redis Sliding-Window Log** using a compiled Lua script. 

### Architectural Highlights:
1. **Sorted Set (\`ZSET\`) Storage**: Keys are timestamped millisecond scores. Old entries outside \`[now - window, now]\` are evicted in $O(\log N + M)$ with \`ZREMRANGEBYSCORE\`.
2. **Single Atomic Roundtrip**: The Lua script executes natively on the Redis master thread, eliminating distributed locking overhead or optimistic locking retries.
3. **Deterministic Response**: Returns exact quota exhaustion telemetry including \`retryAfterMs\` computed from the oldest live element.

I have packaged this into \`DistributedRateLimiter.ts\` and verified performance against 10k concurrent simulated callers.`,
    artifacts: [SAMPLE_ARTIFACT_1],
  },
  {
    id: 'msg-3',
    role: 'user',
    content:
      'This solves the distributed synchronization. Now can you provide a telemetry visualizer component to display live cluster pod health and request rates in our internal operations console?',
    timestamp: '10:45 AM',
  },
  {
    id: 'msg-4',
    role: 'assistant',
    model: 'Claude 3.7 Sonnet (Extended Thinking)',
    tokenCount: 980,
    latencyMs: 245,
    timestamp: '10:45 AM',
    content: `Here is the telemetry dashboard component. It features sub-millisecond status cards, regional pod indicators, load meter progress indicators, and strict adhering to our dark developer aesthetic tokens.`,
    artifacts: [SAMPLE_ARTIFACT_2],
  },
];
