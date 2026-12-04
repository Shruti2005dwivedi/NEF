import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shiksha Setu",
    short_name: "Shiksha Setu",
    description: "Learning handovers for children on the move.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ed",
    theme_color: "#263a2d",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
