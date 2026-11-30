import type { NextConfig } from 'next';

// Basic security headers on every response. No CSP yet (decided 2026-11-29).
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
];

const nextConfig: NextConfig = {
  // D-024: a 2 MB file (checked in code) plus the multipart overhead; Vercel refuses above 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
