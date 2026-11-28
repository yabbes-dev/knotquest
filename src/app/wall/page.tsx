import type { Viewport } from "next";
import { WallShow } from "@/components/wall-show";

export const metadata = {
  title: "The wall",
};

export const viewport: Viewport = {
  themeColor: "#14241C",
};

export default function Page() {
  return <WallShow />;
}
