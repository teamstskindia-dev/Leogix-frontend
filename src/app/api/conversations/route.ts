import { BACKEND_URL, backendHeaders, backendSignal, relay, unreachable } from '../_lib/backend';

export async function GET(req: Request) {
  try {
    const res = await fetch(`${BACKEND_URL}/chat/conversations`, {
      headers: backendHeaders(req),
      cache: 'no-store',
      signal: backendSignal(req),
    });
    return relay(res, 'Failed to load conversations');
  } catch (error) {
    return unreachable(error);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BACKEND_URL}/chat/conversations`, {
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify(body),
      signal: backendSignal(req),
    });
    return relay(res, 'Failed to create conversation');
  } catch (error) {
    return unreachable(error);
  }
}
