import { proxy } from '../_lib/backend';

// Everything Leo made for the logged-in user (pictures, GIFs, videos), newest first
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const params = new URLSearchParams();
  const before = searchParams.get('before');
  const kind = searchParams.get('kind');
  if (before) params.set('before', before);
  if (kind && ['image', 'gif', 'video'].includes(kind)) params.set('kind', kind);
  const query = params.toString();
  return proxy(req, `/uploads/library${query ? `?${query}` : ''}`, { fallbackError: 'Could not load your library' });
}
