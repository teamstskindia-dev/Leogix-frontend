import { proxy } from '../_lib/backend';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/ai/enhance', { method: 'POST', body, fallbackError: "Couldn't enhance the prompt right now. Please try again." });
}
