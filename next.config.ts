import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  logging: {
    // Dev-only call logging prints each Server Action's arguments, which
    // would put passwords (login, registration) in the terminal.
    serverFunctions: false,
  },
  experimental: {
    serverActions: {
      // Shelter registration uploads 5–10 photos (downscaled in the browser,
      // at most 1 MB each). Note: Vercel functions cap request bodies at 4.5 MB.
      bodySizeLimit: "11mb",
    },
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
