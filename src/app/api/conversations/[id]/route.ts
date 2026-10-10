import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

const conversationUrl = (id: string) =>
  `${BACKEND_URL}/chat/conversations/${encodeURIComponent(id)}`;

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const res = await fetch(conversationUrl(id), {
      headers: backendHeaders(req),
      cache: 'no-store',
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
    });
    return relay(res, 'Failed to delete conversation');
  } catch (error) {
    return unreachable(error);
  }
}
