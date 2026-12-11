import type { Metadata, Viewport } from "next";
import { Allura, Cormorant_Garamond, Instrument_Sans } from "next/font/google";
import "./globals.css";
import "./wedding-theme.css";
import { cn } from "@/lib/utils";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], variable: "--font-serif" });
const allura = Allura({ subsets: ["latin"], weight: "400", variable: "--font-wedding-script" });

export const metadata: Metadata = {
  title: "Aavarté",
  description: "Today we choose each other forever.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Aavarté", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#421c40",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("h-full", instrument.variable, cormorant.variable, allura.variable)}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
