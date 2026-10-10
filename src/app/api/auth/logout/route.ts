import { NextResponse } from 'next/server';
import { clearSessionCookie } from '../../_lib/backend';

// Signs out this browser only
export async function POST() {
  return clearSessionCookie(NextResponse.json({ ok: true }));
}
