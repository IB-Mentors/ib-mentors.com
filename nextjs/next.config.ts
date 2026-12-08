import type { NextConfig } from "next";

/* Baseline security headers. The CSP is report-only, so nothing is blocked. */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy-Report-Only", value: "default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS },];
  },
  // URLs are kept exactly as Framer and the static mirror serve them: no trailing slash.
  trailingSlash: false,
  // Lets a production build run beside the dev server (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: { unoptimized: true },
  async redirects() {
    return [
      // www.ib-mentors.com 308s to the apex, as the static mirror's vercel.json did.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.ib-mentors.com" }],
        destination: "https://ib-mentors.com/:path*",
        permanent: true,
      },
      // The static mirror served /<route>/index.html files.
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:path*/index.html", destination: "/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
