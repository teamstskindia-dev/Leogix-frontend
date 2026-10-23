import { proxy } from '../../_lib/backend';

// Admin tracking: every user with their spend and models (the backend checks the admin role)
export async function GET(req: Request) {
  const days = new URL(req.url).searchParams.get('days');
  const query = days ? `?${new URLSearchParams({ days })}` : '';
  return proxy(req, `/admin/overview${query}`, { fallbackError: 'Could not load usage overview' });
}
