const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: false, // enabled in all envs
  register: true,
  skipWaiting: true,
  fallbacks: { document: '/offline' },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['garmin-connect', 'sax'],
  },
};

module.exports = withPWA(nextConfig);
