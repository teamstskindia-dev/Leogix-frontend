import { proxy } from '../../_lib/backend';

const PARAMS = ['days', 'userId', 'kind', 'search', 'limit', 'before'];

// Admin media gallery: all images, videos and GIFs generated across users
export async function GET(req: Request) {
  const incoming = new URL(req.url).searchParams;
  const params = new URLSearchParams();
  for (const key of PARAMS) {
    const value = incoming.get(key);
    if (value) params.set(key, value);
  }
  const query = params.size ? `?${params}` : '';
  return proxy(req, `/admin/media${query}`, { fallbackError: 'Could not load generated media' });
}
