import { NextResponse } from 'next/server';
import { extractArtifacts } from '@/utils/artifacts';
import { BACKEND_URL, backendHeaders, readBackendError, unreachable } from '../_lib/backend';
import { buildChatPayload } from '../_lib/chat-payload';

// Non-streaming fallback used when the stream endpoint is unavailable
export async function POST(req: Request) {
  try {
    const payload = buildChatPayload(await req.json().catch(() => ({})));
    if (!payload) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const startTime = Date.now();
    const res = await fetch(`${BACKEND_URL}/ai/chat`, {
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      return NextResponse.json(
        { error: readBackendError(data, 'Something went wrong. Please try again.') },
        { status: res.status || 502 },
      );
    }

    const content: string = data.reply || '';
    return NextResponse.json({
      role: 'assistant',
      content,
      model: data.model,
      latencyMs: data.latencyMs ?? Date.now() - startTime,
      tokenCount: data.usage?.total_tokens,
      artifacts: extractArtifacts(content),
      title: data.title,
      conversationId: data.conversationId,
    });
  } catch (error) {
    return unreachable(error);
  }
}
