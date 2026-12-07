import type { NextConfig } from "next";

// Security headers on every response except the artifact preview (sandboxed, with a policy of its
// own: src/app/artifact-preview). The full Content-Security-Policy of pages, with a per-request
// script nonce, is set in src/proxy.ts; this one also covers API and file responses.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  // Older browsers that don't know frame-ancestors: no clickjacking through an iframe
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Voice typing needs the microphone and "Take a photo" the camera; nothing else is used
  { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=(), browsing-topics=()" },
  // HTTPS only from now on (production only, so http://localhost keeps working)
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/((?!artifact-preview).*)", headers: securityHeaders },
    ];
  },
};

export default nextConfig;
