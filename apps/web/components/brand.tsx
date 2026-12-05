import Link from "next/link";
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
  return (
    <header>
      <Link className="brand" href="/">
        <Mark /> Bakchod<span>Chess</span>
      </Link>
      <nav className="desktop-nav" aria-label="Main navigation">
        <Link href="/play">Play</Link><Link href="/learn">Learn</Link><Link href="/puzzles">Puzzles</Link><Link href="/history">History</Link><Link href="/profile">Profile</Link>
      </nav>
      <details className="site-menu">
        <summary aria-label="Open navigation"><span aria-hidden="true">☰</span></summary>
      <nav aria-label="Mobile navigation">
        <Link href="/play">Play</Link>
        <Link href="/learn">Learn</Link>
        <Link href="/puzzles">Puzzles</Link>
        <Link href="/history">History</Link>
        <Link href="/profile">Profile</Link>
      </nav>
      </details>
    </header>
  );
}
