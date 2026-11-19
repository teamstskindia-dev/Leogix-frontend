import { proxy } from '../../_lib/backend';

// Admin: Wallet transaction history (credits & debits)
export async function GET(req: Request) {
  const url = new URL(req.url);
  const query = url.search ? url.search : '';
  return proxy(req, `/admin/transactions${query}`, { fallbackError: 'Could not load transactions' });
}
