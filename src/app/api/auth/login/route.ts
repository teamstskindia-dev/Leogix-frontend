import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../_lib/backend';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: backendHeaders(req, true),
      body: JSON.stringify(body),
    });
    return relay(res, 'Incorrect email or password');
  } catch (error) {
    return unreachable(error);
  }
}
