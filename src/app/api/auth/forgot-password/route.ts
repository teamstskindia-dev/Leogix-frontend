import { proxy } from '../../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/forgot-password', { method: 'POST', body, fallbackError: 'Could not send the reset email' });
}
