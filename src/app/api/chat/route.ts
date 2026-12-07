import { NextResponse } from 'next/server';
import { extractArtifacts } from '@/utils/artifacts';
import { BACKEND_URL, backendHeaders, backendSignal, errorResponse, unreachable } from '../_lib/backend';
import { buildChatPayload } from '../_lib/chat-payload';

// Non-streaming fallback used when the stream endpoint is unavailable
export const maxDuration = 300;
export async function POST(req: Request) {
  try {
    const payload = buildChatPayload(await req.json().catch(() => ({})));
    if (!payload) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const startTime = Date.now();
    // Pictures and videos are made within this request: allow up to 5 minutes
    const res = await fetch(`${BACKEND_URL}/ai/chat`, {
      signal: backendSignal(req, 290_000),
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return errorResponse(res.status || 502, data, 'Something went wrong. Please try again.');
    }

    const content: string = data.reply || '';
    return NextResponse.json({
      role: 'assistant',
      content,
      latencyMs: data.latencyMs ?? Date.now() - startTime,
      artifacts: extractArtifacts(content),
      title: data.title,
      conversationId: data.conversationId,
    });
  } catch (error) {
    return unreachable(error);
  }
}
