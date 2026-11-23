import { proxy } from '../../_lib/backend';

// Admin: record an OpenRouter credit purchase (date and amount from OpenRouter's Credits page)
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ error: 'Invalid request' }, { status: 400 });
  const { amountUsd, paidAt, reference, note } = body as Record<string, unknown>;
  return proxy(req, '/admin/recharges', {
    method: 'POST',
    body: { amountUsd, paidAt, reference, note },
    fallbackError: 'Could not save the recharge',
  });
}
