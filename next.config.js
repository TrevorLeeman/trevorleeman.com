const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = phase => ({
  images: { unoptimized: true },
  swcMinify: true,
  reactStrictMode: true,
  /* Part of every file's name. Changing it renames them all, for when a cache is stuck on a bad copy. */
  webpack: config => {
    config.output.hashSalt = '2027-01-01';
    return config;
  },
  ...(phase === PHASE_DEVELOPMENT_SERVER
    ? // The contact form's server: `mise run inbox` in the leemansoftware.com repo.
      { rewrites: async () => [{ source: '/api/:path*', destination: 'http://localhost:4500/api/:path*' }] }
    : // Every page is static, so the build is plain files in out/ (see Dockerfile).
      { output: 'export' }),
});
