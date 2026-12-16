import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "HARC-AI",
    short_name: "HARC-AI",
    description:
      "Portal akademik Mahatma Academy untuk materi, kelas, dan ujian berbasis komputer (CBT).",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#F4F2EC",
    theme_color: "#15171C",
    lang: "id",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icon.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "CBT — Ujian Berbasis Komputer",
        short_name: "CBT",
        description: "Masuk atau daftar sebagai peserta CBT HARC-AI",
        url: "/cbt",
        icons: [
          {
            src: "/icon.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
