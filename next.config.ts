import type { NextConfig } from 'next';

const isCapacitorExport = process.env.CAPACITOR_BUILD === 'true';
const configuredApiOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch {
    return '';
  }
})();
const configuredUpdateOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_UPDATE_MANIFEST_URL?.trim();
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch {
    return '';
  }
})();

const MEDIA_SOURCES =
  "media-src 'self' data: blob: https://cdn.islamic.network https://download.quranicaudio.com https://everyayah.com https://raw.githubusercontent.com https://*.archive.org";
const CONNECT_SOURCES = [
  "connect-src 'self'",
  'https://api.quran.com',
  'https://api.alquran.cloud',
  'https://cdn.islamic.network',
  'https://download.quranicaudio.com',
  'https://everyayah.com',
  'https://raw.githubusercontent.com',
  'https://*.archive.org',
  'https://*.googleapis.com',
  'https://*.firebaseio.com',
  'https://*.firebaseapp.com',
  'https://accounts.google.com',
  'wss://*.googleapis.com',
  'https://api.bigdatacloud.net',
  'https://api.github.com',
  'https://github.com',
  'https://mishkah-six.vercel.app',
  ...(configuredApiOrigin ? [configuredApiOrigin] : []),
  ...(configuredUpdateOrigin ? [configuredUpdateOrigin] : []),
].join(' ');

const isProd = process.env.NODE_ENV === 'production';

const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), serial=(), hid=()',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      isProd
        ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com"
        : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com https://mishkah-six.vercel.app",
      MEDIA_SOURCES,
      "font-src 'self' data:",
      CONNECT_SOURCES,
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self' https://accounts.google.com",
      ...(isProd ? ['upgrade-insecure-requests'] : []),
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  ...(isCapacitorExport ? { output: 'export' } : {}),
  poweredByHeader: false,
  images: {
    unoptimized: isCapacitorExport,
  },
  reactStrictMode: true,
  outputFileTracingIncludes: {
    '/api/app-update': ['./public/update-manifest.json'],
    '/api/gemini': ['./public/data/quran-uthmani.json'],
    '/api/gemini/live-token': ['./public/data/quran-uthmani.json'],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion', 'adhan', 'dexie'],
  },
  ...(!isCapacitorExport
    ? {
        async headers() {
          return [
            {
              source: '/(.*)',
              headers: SECURITY_HEADERS,
            },
            {
              source: '/update-manifest.json',
              headers: [
                { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
              ],
            },
            {
              source: '/api/app-update',
              headers: [
                { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
              ],
            },
            {
              source: '/ota/:path*',
              headers: [
                { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
              ],
            },
            {
              source: '/backdrops/:path*',
              headers: [
                { key: 'Access-Control-Allow-Origin', value: '*' },
                { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
                { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' },
              ],
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
