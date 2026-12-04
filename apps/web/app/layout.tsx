import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "../components/providers";
import { Shell } from "../components/shell";
import { Pwa } from "../components/pwa";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import "./refresh.css";

export const metadata: Metadata = {
  title: "Shiksha Setu",
  description: "Learning handovers for children on the move.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#263a2d" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Pwa />
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
