import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.PUBLIC_SITE_URL || "http://localhost:3100";
  return [
    "",
    "play",
    "play/bot",
    "play/friend",
    "play/random",
    "puzzles",
    "learn",
    "learn/pieces",
    "learn/board",
    "learn/rules",
    "how-to-play-chess-in-hindi",
    "about",
    "faq",
    "leaderboard",
    "privacy",
    "terms",
    "community-guidelines",
  ].map((s) => ({ url: new URL("/" + s, base).href }));
}
