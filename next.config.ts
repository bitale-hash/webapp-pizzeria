import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  allowedDevOrigins: ["http://127.0.0.1:3000", "127.0.0.1", "localhost"],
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