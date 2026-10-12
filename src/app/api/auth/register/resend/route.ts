import { proxy } from '../../../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/register/resend', { method: 'POST', body: { email: body?.email }, fallbackError: 'Could not resend the code' });
}
