import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const sentient = localFont({
  src: [
    { path: "../../public/fonts/sentient-400.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/sentient-400i.woff2", weight: "400", style: "italic" },
    { path: "../../public/fonts/sentient-500.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/sentient-500i.woff2", weight: "500", style: "italic" },
  ],
  variable: "--font-sentient",
  display: "swap",
});

const general = localFont({
  src: [
    { path: "../../public/fonts/general-sans-400.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/general-sans-500.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/general-sans-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-general",
  display: "swap",
});

export const metadata: Metadata = {
  title: "The wedding",
  description: "Welcome to the wedding.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "The wedding", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#F3EEE6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sentient.variable} ${general.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
