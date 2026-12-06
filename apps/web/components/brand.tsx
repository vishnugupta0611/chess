"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
export function Mark() {
  return (
    <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
      <rect width="40" height="36" rx="9" fill="#b6f04c" />
      <path
        d="M6 32v8l10-8M10 29h21l-3-4c1-11-1-16-11-20l2 7-7 5-3 7 6 1 6-5-3 6z"
        fill="#141711"
      />
      <circle cx="19" cy="16" r="1.2" fill="#b6f04c" />
    </svg>
  );
}
export function Header() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [pathname]);
  return (
    <header>
      <Link className="brand" href="/">
        <Mark /> Bakchod<span>Chess</span>
      </Link>
      <nav className="desktop-nav" aria-label="Main navigation">
        <Link href="/play">Play</Link><Link href="/learn">Learn</Link><Link href="/puzzles">Puzzles</Link><Link href="/history">History</Link><Link href="/profile">Profile</Link>
      </nav>
      <details className="site-menu" ref={menu}>
        <summary aria-label="Open navigation"><span aria-hidden="true">☰</span></summary>
      <nav aria-label="Mobile navigation">
        <Link href="/play">Play</Link>
        <Link href="/learn">Learn</Link>
        <Link href="/puzzles">Puzzles</Link>
        <Link href="/history">History</Link>
        <Link href="/profile">Profile</Link>
        <Link href="/leaderboard">Leaderboard</Link>
        <Link href="/settings">Settings</Link>
      </nav>
      </details>
    </header>
  );
}
