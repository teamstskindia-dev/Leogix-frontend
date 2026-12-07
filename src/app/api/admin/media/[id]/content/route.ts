import { BACKEND_URL, backendHeaders, errorResponse, fetchStreaming, unreachable } from '../../../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

const PASS_HEADERS = [
  'content-type',
  'content-disposition',
  'cache-control',
  'x-content-type-options',
  'content-security-policy',
  'accept-ranges',
  'content-range',
  'content-length',
];

/** The bytes of any generated attachment for admin view, e.g. <img src="/api/admin/media/{id}/content"> or <video> */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const range = req.headers.get('range');
    const res = await fetchStreaming(req, `${BACKEND_URL}/admin/media/${encodeURIComponent(id)}/content`, {
      headers: { ...backendHeaders(req), ...(range ? { Range: range } : {}) },
      cache: 'no-store',
    });
    if ((!res.ok && res.status !== 416) || !res.body) {
      return errorResponse(res.status, await res.json().catch(() => null), 'Could not load this media.');
    }
    const headers = new Headers();
    for (const h of PASS_HEADERS) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers });
  } catch (error) {
    return unreachable(error);
  }
}
