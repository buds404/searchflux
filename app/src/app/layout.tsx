import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import "./globals.css";

const switzer = localFont({
  variable: "--font-switzer",
  display: "swap",
  src: [
    { path: "../fonts/switzer-400.woff2", weight: "400" },
    { path: "../fonts/switzer-500.woff2", weight: "500" },
    { path: "../fonts/switzer-600.woff2", weight: "600" },
  ],
});

const jbmono = localFont({
  variable: "--font-jbmono",
  display: "swap",
  src: [{ path: "../fonts/jbmono-latin.woff2", weight: "400 500" }],
});

export const metadata: Metadata = {
  title: { default: "SearchFlux", template: "%s | SearchFlux" },
  description: "Track how often AI search names your brand, who it names instead, and what to fix.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0B0C0E" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Render per request so every page gets a fresh CSP nonce (set in src/proxy.ts).
  await connection();
  return (
    <html lang="en" className={`${switzer.variable} ${jbmono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
