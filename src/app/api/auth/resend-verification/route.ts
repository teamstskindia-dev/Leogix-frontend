import { proxy } from '../../_lib/backend';

export async function POST(req: Request) {
  return proxy(req, '/auth/resend-verification', { method: 'POST', body: {}, fallbackError: 'Could not send the email' });
}
