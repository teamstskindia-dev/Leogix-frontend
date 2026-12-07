import { PREVIEW_CSP } from '@/utils/csp';

/**
 * The page the artifact preview runs in. The chat page sends it the HTML Leo wrote (postMessage)
 * and it shows that page. It is framed sandboxed without allow-same-origin, so the code runs in an
 * opaque origin: no access to this site's cookies, storage, API or the chat. Its own loose policy
 * (PREVIEW_CSP) lets the generated page use its inline scripts, CDN styles and fonts, which the
 * chat page's strict policy would block (an srcdoc frame inherits the parent's policy).
 */
const SHELL = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body><script>
window.addEventListener('message', function (event) {
  if (event.source !== window.parent || !event.data || event.data.type !== 'leo-preview') return;
  document.open();
  document.write(String(event.data.html));
  document.close();
});
window.parent.postMessage({ type: 'leo-preview-ready' }, '*');
</script></body></html>`;

export function GET() {
  return new Response(SHELL, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': PREVIEW_CSP,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
