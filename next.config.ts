import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "pub-3f965ab8868147e488de46f75dadcc22.r2.dev", // es. pub-xxxxxxxx.r2.dev o cdn.tuodominio.it
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;