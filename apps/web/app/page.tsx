import Link from "next/link";
import { Presence } from "../components/presence";

export default function Home() {
  return <main className="lobby">
    <div className="lobby-intro">
      <p className="kicker">APNA DESI CHESS CLUB</p>
      <h1>Bakchod board mein <em>aapka swagat hai.</em></h1>
      <p className="lede">Chaal soch samajh ke chalna. Izzat bhi board pe hai.</p>
      <Presence />
    </div>
    <section className="lobby-modes" aria-label="Choose how to play">
      <h2>Kisse bhidna hai?</h2>
      <div className="mode-list">
        <Link className="mode-card" href="/play/bot"><span className="mode-icon">♞</span><span><strong>Computer se khelo</strong><small>Apne level ka bot choose karo</small></span><span aria-hidden="true">→</span></Link>
        <Link className="mode-card" href="/play/friend"><span className="mode-icon violet">♜</span><span><strong>Dost ko bulao</strong><small>Private room banao aur link bhejo</small></span><span aria-hidden="true">→</span></Link>
        <Link className="mode-card" href="/play/random"><span className="mode-icon peach">♟</span><span><strong>Online match</strong><small>Kisi naye player se bhido</small></span><span aria-hidden="true">→</span></Link>
      </div>
      <Link className="learn-link" href="/learn">Naye ho? Pehle chess seekho <span aria-hidden="true">→</span></Link>
    </section>
  </main>;
}
