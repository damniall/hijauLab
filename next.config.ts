import type { NextConfig } from "next";

// cacheComponents is intentionally off: every signed-in page reads cookies,
// so classic dynamic rendering keeps the prototype simple.
const nextConfig: NextConfig = {
  experimental: {
    // Reuse a page the user just visited for 30 s (back/forward and revisits
    // are instant). Server actions that call revalidatePath still refresh it.
    staleTimes: { dynamic: 30 },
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
