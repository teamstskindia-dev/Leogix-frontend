import { NextResponse } from 'next/server';

export const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';

// The login token lives in an httpOnly cookie: page JavaScript (and any injected script)
// can't read it. This proxy turns it into the Authorization header the backend expects.
export const SESSION_COOKIE = 'leogix_session';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // matches the backend JWT lifetime (7d)

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

export function sessionToken(req: Request): string | undefined {
  return readCookie(req, SESSION_COOKIE);
}

export function backendHeaders(req: Request, json = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  const auth = req.headers.get('authorization');
  const token = sessionToken(req);
  if (auth) headers['Authorization'] = auth;
  else if (token) headers['Authorization'] = `Bearer ${token}`;

  // Every request reaches the backend from this server, so pass on the real client IP
  // for per-user rate limiting and guest quotas (backend must run with TRUST_PROXY set).
  const forwarded = req.headers.get('x-forwarded-for');
  const clientIp =
    req.headers.get('x-real-ip') || forwarded?.split(',').pop()?.trim();
  if (clientIp) headers['X-Forwarded-For'] = clientIp;
  // Proxies between here and the backend (Traefik) replace X-Forwarded-For, so the visitor's IP
  // also goes in a header of our own, which the backend trusts only with the shared secret
  const secret = process.env.PROXY_SECRET;
  if (clientIp && secret) {
    headers['X-Leo-Client-IP'] = clientIp;
    headers['X-Leo-Proxy-Secret'] = secret;
  }
  return headers;
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}

// Nest errors look like { message: string | string[] }; normalise to a single readable string
export function readBackendError(data: unknown, fallback: string): string {
  const message = (data as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join('. ');
  if (typeof message === 'string' && message) return message;
  return fallback;
}

/** Error body for the browser. Quota errors keep their code/scope so the UI can react (e.g. ask a guest to log in). */
export function errorResponse(status: number, data: unknown, fallbackError: string) {
  const d = (data ?? {}) as { code?: string; scope?: string; resetsAt?: string };
  // quota_exceeded, image_/video_/voice_/enhance_quota_exceeded: the backend's own message
  if (status === 429 && typeof d.code === 'string' && /^(?:\w+_)?quota_exceeded$/.test(d.code)) {
    return NextResponse.json(
      { error: readBackendError(data, fallbackError), code: d.code, scope: d.scope, resetsAt: d.resetsAt },
      { status },
    );
  }
  if (status === 429) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a moment and try again.' }, { status });
  }
  const res = NextResponse.json({ error: readBackendError(data, fallbackError) }, { status });
  // A rejected session (expired / signed out everywhere) is cleared so the UI falls back to guest mode
  if (status === 401) clearSessionCookie(res);
  return res;
}

// Proxy a backend response, passing through the status code and a readable { error } on failure
export async function relay(res: Response, fallbackError: string) {
  const data = await res.json().catch(() => null);
  if (!res.ok) return errorResponse(res.status, data, fallbackError);
  return NextResponse.json(data);
}

/**
 * For login / register / Google / password reset: store the JWT in the httpOnly cookie and
 * return only the user to the browser (the token itself never reaches page JavaScript).
 */
export async function relaySession(res: Response, fallbackError: string) {
  const data = await res.json().catch(() => null);
  if (!res.ok) return errorResponse(res.status, data, fallbackError);
  const token: string | undefined = data?.accessToken ?? data?.token;
  if (!token) return NextResponse.json({ error: 'Unexpected response from server' }, { status: 502 });
  return setSessionCookie(NextResponse.json({ user: data.user }), token);
}

export function unreachable(error: unknown) {
  console.error('Backend request failed:', error);
  return NextResponse.json(
    { error: 'Ask Leo servers are unreachable right now. Please try again.' },
    { status: 502 },
  );
}

/** Small helper for simple pass-through routes. */
export async function proxy(
  req: Request,
  path: string,
  init: { method?: string; body?: unknown; fallbackError: string; session?: boolean },
) {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: backendHeaders(req, init.body !== undefined),
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
    });
    return init.session ? relaySession(res, init.fallbackError) : relay(res, init.fallbackError);
  } catch (error) {
    return unreachable(error);
  }
}
