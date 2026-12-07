import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, backendSignal, clearSessionCookie, errorResponse, unreachable } from '../../_lib/backend';

// Signs out every device: the backend invalidates all tokens, then this browser's cookie is cleared
export async function POST(req: Request) {
  try {
    const res = await fetch(`${BACKEND_URL}/auth/logout-all`, { method: 'POST', headers: backendHeaders(req), signal: backendSignal(req) });
    const data = await res.json().catch(() => null);
    if (!res.ok) return errorResponse(res.status, data, 'Could not sign out other devices');
    return clearSessionCookie(NextResponse.json({ ok: true }));
  } catch (error) {
    return unreachable(error);
  }
}
