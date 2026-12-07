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

/**
 * The visitor's IP, read only from headers a trusted proxy wrote. A browser can send its own
 * X-Forwarded-For / X-Real-IP, and Next.js keeps them, so taking the first entry would let a guest
 * pick a new IP (and a fresh free allowance) on every request.
 *  - On Vercel (or TRUST_X_REAL_IP=true): X-Real-IP, which the platform always overwrites.
 *  - Otherwise: X-Forwarded-For counted from the right, skipping TRUSTED_PROXY_HOPS - 1 entries
 *    (default 1: the address added by the proxy right in front of this app, e.g. Nginx / Traefik,
 *    which append the real peer address). Without any proxy, Next.js sets it from the socket.
 */
export function clientIpOf(req: Request): string | undefined {
  if (process.env.VERCEL || process.env.TRUST_X_REAL_IP === 'true') {
    const real = req.headers.get('x-real-ip')?.trim();
    if (real) return real;
  }
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  const chain = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  return chain.length ? chain[Math.max(0, chain.length - hops)] : undefined;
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
  const clientIp = clientIpOf(req);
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

// How long a backend call may take before the browser gets an error (a hung backend must not
// keep every request, and the serverless function, waiting until the platform's limit)
export const BACKEND_TIMEOUT_MS = 20_000;
// Prompt rewrites, voice clips, uploads: a model or a file transfer is involved
export const SLOW_BACKEND_TIMEOUT_MS = 60_000;

/** Aborts when the backend is too slow, or when the browser goes away (no work for nobody). */
export function backendSignal(req: Request, timeoutMs = BACKEND_TIMEOUT_MS): AbortSignal {
  return AbortSignal.any([req.signal, AbortSignal.timeout(timeoutMs)]);
}

/**
 * For responses streamed to the browser (videos, files): the backend must START answering within
 * the timeout, but the body may then take as long as it needs (a long video isn't cut off).
 */
export async function fetchStreaming(req: Request, url: string, init: RequestInit, timeoutMs = BACKEND_TIMEOUT_MS) {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(new DOMException('Backend did not answer in time', 'TimeoutError')), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: AbortSignal.any([req.signal, timeout.signal]) });
  } finally {
    clearTimeout(timer);
  }
}

export function unreachable(error: unknown) {
  if ((error as { name?: string } | null)?.name === 'TimeoutError') {
    console.error('Backend request timed out');
    return NextResponse.json({ error: 'Ask Leo is taking too long to answer. Please try again.' }, { status: 504 });
  }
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
  init: { method?: string; body?: unknown; fallbackError: string; session?: boolean; timeoutMs?: number },
) {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: backendHeaders(req, init.body !== undefined),
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: backendSignal(req, init.timeoutMs),
    });
    return init.session ? relaySession(res, init.fallbackError) : relay(res, init.fallbackError);
  } catch (error) {
    return unreachable(error);
  }
}
