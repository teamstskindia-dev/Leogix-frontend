import { proxy } from '../../_lib/backend';

// Admin: OpenRouter wallet balance & key status
export async function GET(req: Request) {
  return proxy(req, '/admin/wallet', { fallbackError: 'Could not load wallet data' });
}
