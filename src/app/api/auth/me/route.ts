import { NextResponse } from 'next/server';
import {
  BACKEND_URL,
  backendHeaders,
  backendSignal,
  clearSessionCookie,
  errorResponse,
  sessionToken,
  setSessionCookie,
  unreachable,
} from '../../_lib/backend';

export async function GET(req: Request) {
  const legacyHeader = req.headers.get('authorization');
  if (!legacyHeader && !sessionToken(req)) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }
  try {
    const res = await fetch(`${BACKEND_URL}/auth/me`, { headers: backendHeaders(req), cache: 'no-store', signal: backendSignal(req) });
    const data = await res.json().catch(() => null);
    if (!res.ok) return errorResponse(res.status, data, 'Session expired');
    const out = NextResponse.json(data);
    // One-time migration: a token from the old localStorage-based login moves into the cookie
    const legacyToken = legacyHeader?.replace(/^Bearer\s+/i, '');
    return legacyToken ? setSessionCookie(out, legacyToken) : out;
  } catch (error) {
    return unreachable(error);
  }
}

// Permanently delete the account, then sign this browser out
export async function DELETE(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const res = await fetch(`${BACKEND_URL}/auth/me`, {
      method: 'DELETE',
      headers: backendHeaders(req, true),
      body: JSON.stringify({ confirmation: body?.confirmation }),
      signal: backendSignal(req),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return errorResponse(res.status, data, 'Could not delete your account');
    return clearSessionCookie(NextResponse.json({ ok: true }));
  } catch (error) {
    return unreachable(error);
  }
}
