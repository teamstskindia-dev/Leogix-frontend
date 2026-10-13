import { proxy } from '../../_lib/backend';

export async function GET(req: Request) {
  return proxy(req, '/auth/config', { fallbackError: 'Could not load sign-in options' });
}
