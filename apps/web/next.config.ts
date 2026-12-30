import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@farmer-pooling/api-client',
    '@farmer-pooling/contracts',
  ],
};

export default nextConfig;
