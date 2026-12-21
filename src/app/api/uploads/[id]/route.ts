import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, backendSignal, errorResponse, fetchStreaming, proxy, unreachable } from '../../_lib/backend';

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

/**
 * One of the user's attachments, e.g. <img src="/api/uploads/{id}"> or <video>; ?download=1 saves
 * it under its name. Pictures, videos and PDFs redirect to a short-lived signed storage link
 * (the backend checked it is the user's), so the bytes never pass through this server or the
 * backend's memory; other files, or when signing fails, are streamed through as before.
 * ?raw=1 always streams them: a page script that reads the bytes (a photo going into a PowerPoint
 * file) can't follow a link to another domain unless that domain allows it.
 */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const download = searchParams.get('download') === '1';
  const raw = searchParams.get('raw') === '1';
  if (!raw) try {
    const link = await fetch(`${BACKEND_URL}/uploads/${encodeURIComponent(id)}/link${download ? '?download=1' : ''}`, {
      headers: backendHeaders(req),
      cache: 'no-store',
      signal: backendSignal(req),
    });
    const data = (await link.json().catch(() => null)) as { url?: string | null } | null;
    if (!link.ok) return errorResponse(link.status, data, 'Could not load this file.');
    if (data?.url) {
      const res = NextResponse.redirect(data.url, 302);
      // The browser may reuse the redirect for a few minutes (links stay valid 10+ minutes)
      res.headers.set('Cache-Control', 'private, max-age=300');
      return res;
    }
  } catch (error) {
    // An old backend without /link, or a slow moment: fall through to streaming
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.warn('Signed link unavailable, streaming the file instead:', (error as Error)?.message);
  }

  try {
    const range = req.headers.get('range');
    const res = await fetchStreaming(req, `${BACKEND_URL}/uploads/${encodeURIComponent(id)}/content`, {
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
    // "Download": saved under its name instead of shown
    const disposition = headers.get('content-disposition');
    if (download && disposition) headers.set('content-disposition', disposition.replace(/^inline/, 'attachment'));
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
