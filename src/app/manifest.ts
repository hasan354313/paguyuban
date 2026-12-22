import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Paguyuban Perumahan Bukit Tentrem",
    short_name: "PATREM",
    description: "Sistem Manajemen Paguyuban Perumahan Bukit Tentrem - Kas, Jimpitan & Inventaris",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    orientation: "portrait-primary",
    icons: [
      { src: "/icon.png", sizes: "256x256", type: "image/png" },
      { src: "/logo-patrem.jpg", sizes: "512x512", type: "image/jpeg" },
      { src: "/logo-patrem.jpg", sizes: "512x512", type: "image/jpeg", purpose: "maskable" },
    ],
    categories: ["finance", "utilities"],
  };
}
