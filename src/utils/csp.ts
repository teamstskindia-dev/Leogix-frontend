/**
 * The Content-Security-Policy of every page (set per request in src/proxy.ts).
 *
 * Scripts: only those carrying this request's nonce ('strict-dynamic' lets them load others, e.g.
 * Google Sign-In and Razorpay Checkout, which the app adds itself). An injected <script> or an
 * inline event handler never runs. 'unsafe-inline' and https: are ignored by every browser that
 * understands nonces; they only keep very old browsers working.
 *
 * Origins outside this site:
 *  - Supabase Storage: pictures, videos and files are served from short-lived signed links there
 *    (CSP_MEDIA_ORIGINS overrides it, e.g. a custom storage domain)
 *  - Google Sign-In: https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid#content_security_policy
 *  - Razorpay Checkout: its script, payment frame and API
 *  - Google profile pictures (googleusercontent.com)
 */
export function buildCsp(nonce: string, opts: { dev?: boolean; https?: boolean; mediaOrigins?: string[] } = {}): string {
  const dev = !!opts.dev;
  const media = opts.mediaOrigins?.length ? opts.mediaOrigins : ['https://*.supabase.co'];
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // React needs eval in development only (error overlays, stack traces)
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", 'https:', "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    // Inline style attributes (React style props, KaTeX maths, Google's button) need 'unsafe-inline'
    // for styles; that can't run code
    'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
    'img-src': ["'self'", 'data:', 'blob:', ...media, 'https://*.googleusercontent.com', 'https://cdn.razorpay.com'],
    'media-src': ["'self'", 'blob:', ...media],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      ...media,
      'https://accounts.google.com/gsi/',
      'https://api.razorpay.com',
      'https://lumberjack.razorpay.com',
      // Hot reload in development
      ...(dev ? ['ws:', 'wss:'] : []),
    ],
    // 'self': the artifact preview (/artifact-preview), sandboxed with a policy of its own
    'frame-src': ["'self'", 'https://accounts.google.com/gsi/', 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'", 'https://api.razorpay.com'],
    'frame-ancestors': ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`);
  // Served over HTTPS: any http:// link in a page is loaded over https (never on plain-http hosts)
  if (!dev && opts.https) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}

/**
 * The artifact preview runs code Leo wrote (an HTML page with its own scripts, CDN styles and
 * fonts), so it gets a loose policy of its own. It is safe because it is shown in a sandboxed
 * frame without allow-same-origin: an opaque origin with no access to this site's cookies,
 * storage, API or page. Only this site may frame it.
 */
export const PREVIEW_CSP =
  "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'; base-uri 'none'";

/** The header name: CSP_REPORT_ONLY=true reports violations to the console without blocking (for a trial run). */
export const cspHeaderName = () =>
  process.env.CSP_REPORT_ONLY === 'true' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
