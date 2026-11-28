import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aavarté",
    short_name: "Aavarté",
    description: "Today we choose each other forever.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F1E6",
    theme_color: "#F6F1E6",
  };
}
