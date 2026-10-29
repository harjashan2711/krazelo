import type { MetadataRoute } from "next";
import { PRODUCT_NAME } from "@/lib/site";

// The installable-app icons. Browser tab icons come from app/favicon.ico, app/icon.svg and
// app/apple-icon.png by file convention.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: "Turn one video into a week of posts, each tied to the second it was said.",
    start_url: "/studio",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#f7f6f2",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
