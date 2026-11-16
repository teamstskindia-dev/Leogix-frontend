import { proxy } from '../../../../_lib/backend';

type Ctx = { params: Promise<{ id: string; fileId: string }> };

export async function DELETE(req: Request, { params }: Ctx) {
  const { id, fileId } = await params;
  return proxy(req, `/projects/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    fallbackError: 'Could not remove the file',
  });
}
