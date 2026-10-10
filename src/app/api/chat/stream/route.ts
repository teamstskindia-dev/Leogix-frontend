import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, readBackendError, unreachable } from '../../_lib/backend';
import { buildChatPayload } from '../../_lib/chat-payload';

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

    if (backendRes.status === 429) {
      return NextResponse.json(
        { error: "You're sending messages too quickly. Please wait a moment." },
        { status: 429 },
      );
    }
    if (!backendRes.ok || !backendRes.body) {
      const data = await backendRes.json().catch(() => null);
      return NextResponse.json(
        { error: readBackendError(data, 'Something went wrong. Please try again.') },
        { status: backendRes.status || 502 },
      );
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
