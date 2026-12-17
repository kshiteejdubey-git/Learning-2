import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: ['@lms/types', '@lms/shared', '@lms/config'],
  poweredByHeader: false,
};

export default nextConfig;

