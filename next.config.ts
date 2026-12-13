import type { NextConfig } from "next";

// cacheComponents is intentionally off: every signed-in page reads cookies,
// so classic dynamic rendering keeps the prototype simple.
const nextConfig: NextConfig = {
  experimental: {
    // Reuse a page the user just visited for 30 s (back/forward and revisits
    // are instant). Server actions that call revalidatePath still refresh it.
    staleTimes: { dynamic: 30 },
  },
  // The push service worker must never be served stale.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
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
