import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* M1: keep visual-check screenshots free of the dev overlay badge. */
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  /* M8: same-origin proxy to FastAPI; browser never needs the backend URL or keys. */
  async rewrites() {
    const backend = process.env.BACKEND_API_URL ?? "http://localhost:8000";
    return [
      {
        source: "/api/backend/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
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
