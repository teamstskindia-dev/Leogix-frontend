import { proxy } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, `/ai/memories/${encodeURIComponent(id)}`, { method: 'DELETE', fallbackError: 'Could not delete this memory' });
}
