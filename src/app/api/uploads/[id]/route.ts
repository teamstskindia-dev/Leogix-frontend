import { BACKEND_URL, backendHeaders, errorResponse, proxy, unreachable } from '../../_lib/backend';

type Ctx = { params: Promise<{ id: string }> };

// Headers the backend sets so a file is shown safely (or downloaded) and cached privately
const PASS_HEADERS = ['content-type', 'content-disposition', 'cache-control', 'x-content-type-options', 'content-security-policy'];

/** The bytes of one of the user's attachments, e.g. for <img src="/api/uploads/{id}"> */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const res = await fetch(`${BACKEND_URL}/uploads/${encodeURIComponent(id)}/content`, {
      headers: backendHeaders(req),
      cache: 'no-store',
    });
    if (!res.ok || !res.body) {
      return errorResponse(res.status, await res.json().catch(() => null), 'Could not load this file.');
    }
    const headers = new Headers();
    for (const h of PASS_HEADERS) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(res.body, { headers });
  } catch (error) {
    return unreachable(error);
  }
}

/** Removes a file that was attached but not sent. */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  return proxy(req, `/uploads/${encodeURIComponent(id)}`, { method: 'DELETE', fallbackError: 'Could not remove this file' });
}
