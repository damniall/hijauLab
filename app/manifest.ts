import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HijauLab: Idea hijau, diuji bersama",
    short_name: "HijauLab",
    description: "Generate sustainable business ideas with AI and validate them with the community.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f7faf8",
    theme_color: "#1f6f4a",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
