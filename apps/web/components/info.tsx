import Link from "next/link";
export const articles: Record<string, [string, string, string]> = {
  about: [
    "About the club",
    "BakchodChess pairs standard chess with Hinglish commentary. Play the computer, invite a friend or find an opponent online.",
    "Start as a guest. Create a username to keep your identity and enter rated matchmaking.",
  ],
  faq: [
    "Club questions",
    "Can I browse without signing up? Yes. All three lessons and their practice boards are open to everyone.",
    "How do clocks work? The server counts time until it receives a legal move. Disconnecting does not pause your clock. Untimed tables have no deadline.",
  ],
  "how-to-play-chess-in-hindi": [
    "Chess kaise khelein?",
    "White pehle chalti hai. Har turn par ek legal chaal chalo. Raja check mein hai toh pehle usse bachao. Checkmate tab hota hai jab raja check mein ho aur koi legal bachav na ho.",
    "Pehle pieces samjho, phir board aur special moves. Guide ke har chapter mein ek board hai jis par tum khud try kar sakte ho.",
  ],
  privacy: [
    "Privacy",
    "A session cookie identifies your account. The club stores your moves, match results, game chat messages, settings, and an optional verified recovery address. Game chat is visible to both participants and is stored with the game. Registered players appear on the leaderboard after a rated game.",
    "Shared results use anonymous links. You can revoke your links from the finished game. A private invite gives its recipient access to the remaining seat.",
  ],
  terms: [
    "Playing at the club",
    "Play your own moves in human matches. External engines and outside advice are for practice and completed games. Rated games use the recorded server result.",
    "Clocks continue when you disconnect. You may resign or agree a draw with your opponent.",
  ],
  "community-guidelines": [
    "Community guidelines",
    "Choose a respectful username. Keep commentary about the position. Threats, harassment, slurs and impersonation have no place at the table.",
    "Use the report and block controls on a match to flag a problem or avoid future pairings.",
  ],
};
export function Info({ slug }: { slug: string }) {
  const [title, a, b] = articles[slug];
  return (
    <main className="narrow">
      <p className="kicker">CLUB HANDBOOK</p>
      <h1>{title}</h1>
      <p>{a}</p>
      <p>{b}</p>
      {slug === "about" && <p>Reference chess pieces by Colin M. L. Burnett (Cburnett), adapted for the board under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. <a href="/pieces/cburnett/ATTRIBUTION.txt">Artwork credits</a>.</p>}
      <Link className="btn" href="/learn">
        Explore the guide →
      </Link>
    </main>
  );
}
