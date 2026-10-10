import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../_lib/backend';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BACKEND_URL}/auth/google`, {
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify({ credential: body?.credential }),
    });
    return relay(res, 'Google sign-in failed. Please try again.');
  } catch (error) {
    return unreachable(error);
  }
}
