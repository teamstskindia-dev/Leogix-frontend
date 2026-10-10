import { proxy } from '../../_lib/backend';

// Prices and limits for the pricing screen (public)
export async function GET(req: Request) {
  return proxy(req, '/billing/plans', { fallbackError: 'Could not load plans' });
}
