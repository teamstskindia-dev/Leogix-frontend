import { proxy } from '../../../_lib/backend';

export async function GET(
  req: Request,
  props: { params: Promise<{ id: string }> },
) {
  const { id } = await props.params;
  return proxy(req, `/admin/requests/${id}`, { fallbackError: 'Could not load request details' });
}
