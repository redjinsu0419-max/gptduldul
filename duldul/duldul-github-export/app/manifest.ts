import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "둘둘",
    short_name: "둘둘",
    description: "두 가족의 지금과 다음 만남을 가볍게 잇는 가족 약속 앱",
    start_url: "/",
    display: "standalone",
    background_color: "#080d21",
    theme_color: "#0b1026",
    orientation: "portrait",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  };
}
