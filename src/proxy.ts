import { NextResponse, type NextRequest } from 'next/server';
import { buildCsp, cspHeaderName } from './utils/csp';

/**
 * A fresh nonce and Content-Security-Policy for every page. Next.js reads the policy from the
 * request header and puts the nonce on its own scripts; the root layout puts it on the theme
 * script. API routes, static files and the artifact preview (policy of its own) are not matched.
 */
export function proxy(request: NextRequest) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = btoa(String.fromCharCode(...bytes));
  const mediaOrigins = (process.env.CSP_MEDIA_ORIGINS ?? '').split(/[\s,]+/).filter(Boolean);
  const https = request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === 'development', https, mediaOrigins });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // Always the enforcing name here: it is how Next.js finds the nonce
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(cspHeaderName(), csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|artifact-preview|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|txt|xml|json)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
