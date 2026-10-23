import { proxy } from '../../_lib/backend';

// Creates a Razorpay order for the signed-in user
export async function POST(req: Request) {
  return proxy(req, '/billing/checkout', { method: 'POST', body: {}, fallbackError: 'Could not start the payment' });
}
 