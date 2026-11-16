import { proxy } from '../../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

// Adds a file uploaded through /api/uploads to the project's knowledge
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return proxy(req, `/projects/${encodeURIComponent(id)}/files`, { method: 'POST', body, fallbackError: 'Could not add the file' });
}
