import type { Metadata } from "next";
import { Header } from "../components/brand";
import { Pwa } from "../components/pwa";
import "./globals.css";
export const metadata: Metadata = {
  referrer: "same-origin",
  metadataBase: new URL(process.env.PUBLIC_SITE_URL || "http://localhost:3100"),
  icons: { apple: "/mark-180.png" },
  openGraph: {
    type: "website",
    siteName: "BakchodChess",
    images: [{ url: "/club-card.png", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["/club-card.png"] },
  title: {
    default: "BakchodChess · Desi chess club",
    template: "%s · BakchodChess",
  },
  description: "Play chess. Roast your moves. Challenge your friends.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Pwa />
        <Header />
        {children}
        <footer>
          <span>BakchodChess</span>
          <nav>
            <a href="/about">About</a>
            <a href="/faq">FAQ</a>
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href="/community-guidelines">Community</a>
          </nav>
        </footer>
      </body>
    </html>
  );
}
