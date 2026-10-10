import { proxy } from '../../_lib/backend';

// Success logs the user in on this device (new session cookie); all other devices are signed out
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/reset-password', { method: 'POST', body, fallbackError: 'Could not reset your password', session: true });
}
