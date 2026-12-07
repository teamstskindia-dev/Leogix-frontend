import { NextResponse } from 'next/server';
import { BACKEND_URL, unreachable } from '../../_lib/backend';

// Razorpay webhook (Dashboard → Webhooks → https://<your-domain>/api/billing/webhook).
// Forwards the body byte-for-byte, because the signature is computed over the raw payload.
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    const res = await fetch(`${BACKEND_URL}/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Razorpay-Signature': req.headers.get('x-razorpay-signature') ?? '',
      },
      body: raw,
      signal: AbortSignal.timeout(20_000),
    });
    return NextResponse.json(await res.json().catch(() => ({})), { status: res.status });
  } catch (error) {
    return unreachable(error);
  }
}
