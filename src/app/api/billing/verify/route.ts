import { proxy } from '../../_lib/backend';

// Confirms a completed Razorpay checkout (signature is checked by the backend)
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/billing/verify', {
    method: 'POST',
    body: { orderId: body?.orderId, paymentId: body?.paymentId, signature: body?.signature },
    fallbackError: 'Payment could not be verified',
  });
}
