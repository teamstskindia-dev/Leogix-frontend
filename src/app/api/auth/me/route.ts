import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, relay, unreachable } from '../../_lib/backend';

export async function GET(req: Request) {
  if (!req.headers.get('authorization')) {
    return NextResponse.json({ error: 'Missing authorization token' }, { status: 401 });
  }
  try {
    const res = await fetch(`${BACKEND_URL}/auth/me`, {
      headers: backendHeaders(req),
      cache: 'no-store',
    });
    return relay(res, 'Session expired');
  } catch (error) {
    return unreachable(error);
  }
}
