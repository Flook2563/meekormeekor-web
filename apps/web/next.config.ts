import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@meekor/shared'],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
