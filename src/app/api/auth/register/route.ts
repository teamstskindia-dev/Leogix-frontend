import { proxy } from '../../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/register', { method: 'POST', body, fallbackError: 'Could not create your account', session: true });
}
