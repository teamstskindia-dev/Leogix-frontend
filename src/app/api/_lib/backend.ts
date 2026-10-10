import { NextResponse } from 'next/server';

export const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';

export function backendHeaders(req: Request, json = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  const auth = req.headers.get('authorization');
  if (auth) headers['Authorization'] = auth;

  // Every request reaches the backend from this server, so pass on the real client IP
  // for per-user rate limiting (backend must run with TRUST_PROXY set).
  const forwarded = req.headers.get('x-forwarded-for');
  const clientIp =
    req.headers.get('x-real-ip') || forwarded?.split(',').pop()?.trim();
  if (clientIp) headers['X-Forwarded-For'] = clientIp;
  return headers;
}

// Nest errors look like { message: string | string[] }; normalise to a single readable string
export function readBackendError(data: unknown, fallback: string): string {
  const message = (data as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join('. ');
  if (typeof message === 'string' && message) return message;
  return fallback;
}

// Proxy a backend response, passing through the status code and a readable { error } on failure
export async function relay(res: Response, fallbackError: string) {
  const data = await res.json().catch(() => null);
  if (res.status === 429) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait a moment and try again.' },
      { status: 429 },
    );
  }
  if (!res.ok) {
    return NextResponse.json({ error: readBackendError(data, fallbackError) }, { status: res.status });
  }
  return NextResponse.json(data);
}

export function unreachable(error: unknown) {
  console.error('Backend request failed:', error);
  return NextResponse.json(
    { error: 'Leogix servers are unreachable right now. Please try again.' },
    { status: 502 },
  );
}
