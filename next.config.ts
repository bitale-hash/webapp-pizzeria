import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "pub-3f965ab8868147e488de46f75dadcc22.r2.dev",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;