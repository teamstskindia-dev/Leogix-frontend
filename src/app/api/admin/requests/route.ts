import { proxy } from '../../_lib/backend';

const PARAMS = ['days', 'userId', 'limit', 'before'];

// Admin tracking: one row per AI answer with its model, tokens, cost and prompt
export async function GET(req: Request) {
  const incoming = new URL(req.url).searchParams;
  const params = new URLSearchParams();
  for (const key of PARAMS) {
    const value = incoming.get(key);
    if (value) params.set(key, value);
  }
  const query = params.size ? `?${params}` : '';
  return proxy(req, `/admin/requests${query}`, { fallbackError: 'Could not load requests' });
}
