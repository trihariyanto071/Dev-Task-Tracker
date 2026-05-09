import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    typedRoutes: true,
  },

  // Keep DB drivers out of the browser/edge bundle. They use Node-only APIs
  // (pg's optional pg-native binding, Prisma's node:crypto) — leaving them
  // external means webpack doesn't try to resolve those at bundle time.
  serverExternalPackages: [
    "pg",
    "pg-native",
    "@prisma/adapter-pg",
    "@prisma/client",
  ],
};

export default nextConfig;
