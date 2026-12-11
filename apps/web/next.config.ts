import type { NextConfig } from 'next';

const isProduction = process.env.NODE_ENV === 'production';
const configuredSupabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : null;
  } catch {
    return null;
  }
})();
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: https://*.supabase.co${configuredSupabaseOrigin ? ` ${configuredSupabaseOrigin}` : ''}`,
  `media-src 'self' blob: https://*.supabase.co${configuredSupabaseOrigin ? ` ${configuredSupabaseOrigin}` : ''}`,
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${
    configuredSupabaseOrigin ? ` ${configuredSupabaseOrigin}` : ''
  }`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  compress: true,
  output: 'standalone',
  images: {
    // Local production checks use Storage on loopback; keep private-IP image optimization blocked.
    unoptimized:
      !isProduction ||
      Boolean(
        configuredSupabaseOrigin &&
        /^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(configuredSupabaseOrigin),
      ),
    remotePatterns: [
      ...(configuredSupabaseOrigin
        ? [new URL(`${configuredSupabaseOrigin}/storage/v1/object/public/spa-media/**`)]
        : []),
      {
        protocol: 'https',
        hostname: 'ywpafptrcvgoyaoqgzkz.supabase.co',
        pathname: '/storage/v1/object/public/spa-media/**',
      },
    ],
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), geolocation=(), microphone=(self), payment=()',
          },
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
