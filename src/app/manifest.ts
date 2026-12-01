import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aavarté",
    short_name: "Aavarté",
    description: "Today we choose each other forever.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F3EA",
    theme_color: "#F5F3EA",
  };
}
