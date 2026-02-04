/**
 * Root Layout
 *
 * Main application layout with providers.
 */

import type { Metadata } from "next";
import "./globals.css";
import "@/lib/localStorage-polyfill";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Trade Bot",
  description: "Automated Trading Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
