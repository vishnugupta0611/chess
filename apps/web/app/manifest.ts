import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BakchodChess",
    short_name: "BakchodChess",
    description: "A desi chess club with Hinglish commentary.",
    start_url: "/",
    display: "standalone",
    background_color: "#101114",
    theme_color: "#101114",
    icons: [
      { src: "/mark-192.png", sizes: "192x192", type: "image/png" },
      {
        src: "/mark-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
