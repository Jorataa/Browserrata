/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@browserrata/shared'],
  async rewrites() {
    const isDev = process.env.NODE_ENV === 'development';
    const apiTarget = process.env.NEXT_PUBLIC_API_URL;

    // Only apply server-side rewrites if an external API URL is explicitly configured or in local development
    if (apiTarget && !apiTarget.includes('localhost') && !apiTarget.includes('127.0.0.1')) {
      return [
        {
          source: '/api/:path*',
          destination: `${apiTarget.replace(/\/+$/, '')}/api/:path*`,
        },
      ];
    }

    if (isDev) {
      return [
        {
          source: '/api/:path*',
          destination: 'http://127.0.0.1:3001/api/:path*',
        },
      ];
    }

    return [];
  },
};

export default nextConfig;
