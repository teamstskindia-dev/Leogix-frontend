import { proxy } from '../../_lib/backend';

// Step 1 of sign-up: the backend emails a 6-digit code. No account (and no session) yet.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/register', { method: 'POST', body, fallbackError: 'Could not start sign-up' });
}
