import type { Metadata, Viewport } from "next";
import "@fontsource-variable/outfit";
import "./globals.css";
import { Background } from "@/components/ui/Background";

export const metadata: Metadata = {
  title: "Letter Clash — Think Fast. Find the Word.",
  description: "A real-time two-player word battle. Pick a secret letter, race to find the word, beat your opponent.",
  applicationName: "Letter Clash",
  openGraph: {
    title: "Letter Clash ⚔️ — Think Fast. Find the Word.",
    description: "I challenge you to a word duel! Tap to join my room.",
    type: "website",
  },
  appleWebApp: { capable: true, title: "Letter Clash", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0a24",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh overflow-x-hidden">
        <Background />
        <div className="relative z-10 min-h-dvh">{children}</div>
      </body>
    </html>
  );
}
