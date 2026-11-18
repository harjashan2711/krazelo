import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No on-screen route badge in development; build and runtime errors still show.
  devIndicators: false,
  cacheComponents: false,
  partialPrefetching: false,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
