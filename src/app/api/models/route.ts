import { proxy } from '../_lib/backend';

// Models the backend can actually route to right now (free mode returns only free models)
export async function GET(req: Request) {
  return proxy(req, '/ai/models', { fallbackError: 'Could not load models' });
}
