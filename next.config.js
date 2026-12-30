/** @type {import('next').NextConfig} */
const nextConfig = {
  // Every page is static, so the build is plain files in out/ (see Dockerfile).
  output: 'export',
  images: { unoptimized: true },
  swcMinify: true,
  reactStrictMode: true,
};

module.exports = nextConfig;
