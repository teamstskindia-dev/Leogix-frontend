import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, errorResponse, unreachable } from '../../_lib/backend';
import { buildChatPayload } from '../../_lib/chat-payload';

// Long answers from thinking models can stream for minutes. Platforms like Vercel cut route
// handlers off at their default duration, so allow up to 5 minutes here.
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const payload = buildChatPayload(await req.json().catch(() => ({})));
    if (!payload) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    const backendRes = await fetch(`${BACKEND_URL}/ai/chat/stream`, {
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify(payload),
      // If the user closes the tab / hits stop, abort the backend stream too
      signal: req.signal,
    });

    if (!backendRes.ok || !backendRes.body) {
      const data = await backendRes.json().catch(() => null);
      return errorResponse(backendRes.status || 502, data, 'Something went wrong. Please try again.');
    }

    return new Response(backendRes.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    return unreachable(error);
  }
}
