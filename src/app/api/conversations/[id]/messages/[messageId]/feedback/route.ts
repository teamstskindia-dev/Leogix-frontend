import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../../../../_lib/backend';

type Ctx = { params: Promise<{ id: string; messageId: string }> };

// Thumbs up / down on one of Leo's replies
export async function PUT(req: Request, { params }: Ctx) {
  try {
    const { id, messageId } = await params;
    const body = await req.json().catch(() => ({}));
    const res = await fetch(
      `${BACKEND_URL}/chat/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/feedback`,
      { method: 'PUT', headers: backendHeaders(req, true), body: JSON.stringify(body) },
    );
    return relay(res, 'Failed to save feedback');
  } catch (error) {
    return unreachable(error);
  }
}
