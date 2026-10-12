import { proxy } from '../../../_lib/backend';

// Step 2: correct code -> account created, session cookie set
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/auth/register/verify', {
    method: 'POST',
    body: { email: body?.email, code: body?.code },
    fallbackError: 'Could not verify the code',
    session: true,
  });
}
