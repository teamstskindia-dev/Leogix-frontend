import { proxy } from '../../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

// Admin: delete a recorded OpenRouter credit purchase
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, `/admin/recharges/${encodeURIComponent(id)}`, { method: 'DELETE', fallbackError: 'Could not delete the recharge' });
}
