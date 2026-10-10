import { proxy } from '../../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/login', { method: 'POST', body, fallbackError: 'Incorrect email or password', session: true });
}
