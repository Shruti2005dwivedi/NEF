import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "../components/providers";
import { Shell } from "../components/shell";
import "./globals.css";

export const metadata: Metadata = { title: "Shiksha Setu", description: "Learning handovers for children on the move." };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Providers><Shell>{children}</Shell></Providers></body></html>;
}
