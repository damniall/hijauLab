import type { NextConfig } from "next";

// cacheComponents is intentionally off: every signed-in page reads cookies,
// so classic dynamic rendering keeps the prototype simple.
const nextConfig: NextConfig = {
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
