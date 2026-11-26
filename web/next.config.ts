import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* M1: keep visual-check screenshots free of the dev overlay badge. */
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  /* M8: same-origin proxy to FastAPI; browser never needs the backend URL or keys.
   * The localhost target is a development-only fallback. On Vercel the HTTPS
   * Render URL must be provided at build time; a missing value fails the build
   * rather than silently proxying to a developer machine. */
  async rewrites() {
    const backend = process.env.BACKEND_API_URL;
    if (process.env.VERCEL === "1" && (!backend || !backend.startsWith("https://"))) {
      throw new Error(
        "BACKEND_API_URL must be the HTTPS Render service URL when deploying to Vercel.",
      );
    }
    const target = backend?.replace(/\/$/, "") ?? "http://localhost:8000";
    return [
      {
        source: "/api/backend/:path*",
        destination: `${target}/api/:path*`,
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
