import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-serif" });

export const metadata: Metadata = {
  title: "Aavarté",
  description: "Today we choose each other forever.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Aavarté", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F6F1E6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("h-full", geist.variable, fraunces.variable)}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
