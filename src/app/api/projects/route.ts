import { proxy } from '../_lib/backend';

// The logged-in user's projects (folders of chats with their own instructions and files)
export async function GET(req: Request) {
  return proxy(req, '/projects', { fallbackError: 'Could not load projects' });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/projects', { method: 'POST', body, fallbackError: 'Could not create the project' });
}
