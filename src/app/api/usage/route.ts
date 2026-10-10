import { proxy } from '../_lib/backend';

// Messages left today (and Pro monthly allowance) for the current guest / user
export async function GET(req: Request) {
  return proxy(req, '/ai/usage', { fallbackError: 'Could not load usage' });
}
