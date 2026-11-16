import { proxy } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, projectPath(id), { fallbackError: 'Could not load this project' });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return proxy(req, projectPath(id), { method: 'PATCH', body, fallbackError: 'Could not save the project' });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, projectPath(id), { method: 'DELETE', fallbackError: 'Could not delete the project' });
}
