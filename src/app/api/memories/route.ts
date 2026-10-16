import { proxy } from '../_lib/backend';

// What Leo remembers about the logged-in user across chats
export async function GET(req: Request) {
  return proxy(req, '/ai/memories', { fallbackError: 'Could not load memory' });
}

export async function DELETE(req: Request) {
  return proxy(req, '/ai/memories', { method: 'DELETE', fallbackError: 'Could not clear memory' });
}
