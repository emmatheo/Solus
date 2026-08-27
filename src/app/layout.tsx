import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/layout/nav-bar";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { WalletProvider } from "@/components/wallet/wallet-context";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-plex-sans",
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Seal — Private token auctions",
  description:
    "Run token auctions where bid intent stays private until the market is ready to reveal the result.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfdfb" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0d10" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // Tells the browser to render form controls and scrollbars to match the
    // page, which the CSS palette now follows.
    <html lang="en" className="[color-scheme:light_dark]">
      <body
        className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable} antialiased`}
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-[var(--shadow-pop)]"
        >
          Skip to content
        </a>
        <WalletProvider>
          <div className="flex min-h-dvh flex-col">
            <NavBar />
            <main id="main" className="flex-1 pb-20 md:pb-0">
              {children}
            </main>
            <MobileTabBar />
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
