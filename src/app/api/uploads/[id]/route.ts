import { BACKEND_URL, backendHeaders, errorResponse, proxy, unreachable } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

// Headers the backend sets so a file is shown safely (or downloaded) and cached privately; the
// range ones let a <video> play and seek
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

/** The bytes of one of the user's attachments, e.g. for <img src="/api/uploads/{id}"> or <video> */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const range = req.headers.get('range');
    const res = await fetch(`${BACKEND_URL}/uploads/${encodeURIComponent(id)}/content`, {
      headers: { ...backendHeaders(req), ...(range ? { Range: range } : {}) },
      cache: 'no-store',
    });
    if ((!res.ok && res.status !== 416) || !res.body) {
      return errorResponse(res.status, await res.json().catch(() => null), 'Could not load this file.');
    }
    const headers = new Headers();
    for (const h of PASS_HEADERS) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    // 206 (a part of a video) or 416 pass through as they are
    return new Response(res.body, { status: res.status, headers });
  } catch (error) {
    return unreachable(error);
  }
}

/** Removes a file that was attached but not sent. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, `/uploads/${encodeURIComponent(id)}`, { method: 'DELETE', fallbackError: 'Could not remove this file' });
}
