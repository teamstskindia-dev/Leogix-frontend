import { proxy } from '../../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/google', {
    method: 'POST',
    body: { credential: body?.credential },
    fallbackError: 'Google sign-in failed. Please try again.',
    session: true,
  });
}
