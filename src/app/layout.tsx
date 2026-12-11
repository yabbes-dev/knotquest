import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";
import "./wedding-theme.css";
import { cn } from "@/lib/utils";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Aavarté",
  description: "Today we choose each other forever.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Aavarté", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#701c2a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("h-full", instrument.variable)}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
