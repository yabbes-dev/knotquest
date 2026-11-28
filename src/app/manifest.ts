import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The wedding",
    short_name: "The wedding",
    description: "Welcome to the wedding.",
    start_url: "/",
    display: "standalone",
    background_color: "#F3EEE6",
    theme_color: "#F3EEE6",
  };
}
