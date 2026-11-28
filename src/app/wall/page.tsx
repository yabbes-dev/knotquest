import { Suspense } from "react";
import type { Viewport } from "next";
import { WallShow } from "@/components/wall-show";

export const metadata = {
  title: "The wall",
};

export const viewport: Viewport = {
  themeColor: "#1C1916",
};

export default function Page() {
  return (
    <Suspense fallback={<main className="gallery" />}>
      <WallShow />
    </Suspense>
  );
}
