import { BACKEND_URL, backendHeaders, backendSignal, relay, unreachable } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

const conversationUrl = (id: string) =>
  `${BACKEND_URL}/chat/conversations/${encodeURIComponent(id)}`;

/** The chat with its latest messages; ?before={messageId}&limit=N pages back through older ones. */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const incoming = new URL(req.url).searchParams;
    const query = new URLSearchParams();
    for (const key of ['before', 'limit']) {
      const value = incoming.get(key);
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    const res = await fetch(`${conversationUrl(id)}${qs ? `?${qs}` : ''}`, {
      headers: backendHeaders(req),
      cache: 'no-store',
      signal: backendSignal(req),
    });
    return relay(res, 'Failed to load conversation');
  } catch (error) {
    return unreachable(error);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const res = await fetch(conversationUrl(id), {
      method: 'PATCH',
      headers: backendHeaders(req, true),
      body: JSON.stringify(body),
      signal: backendSignal(req),
    });
    return relay(res, 'Failed to update conversation');
  } catch (error) {
    return unreachable(error);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const res = await fetch(conversationUrl(id), {
      method: 'DELETE',
      headers: backendHeaders(req),
      signal: backendSignal(req),
    });
    return relay(res, 'Failed to delete conversation');
  } catch (error) {
    return unreachable(error);
  }
}
