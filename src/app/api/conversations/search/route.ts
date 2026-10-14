import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../_lib/backend';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const params = new URLSearchParams();
    const q = searchParams.get('q');
    const days = searchParams.get('days');
    if (q) params.set('q', q);
    if (days) params.set('days', days);
    const res = await fetch(`${BACKEND_URL}/chat/search?${params}`, {
      headers: backendHeaders(req),
      cache: 'no-store',
    });
    return relay(res, 'Search failed');
  } catch (error) {
    return unreachable(error);
  }
}
