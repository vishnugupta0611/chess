import Link from "next/link";
import type { Metadata } from "next";
import { Presence } from "../components/presence";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: { absolute: "Play Chess Online with Friends or Computer | BakchodChess" },
  description: "Play chess online with friends or computer opponents. Solve chess puzzles and learn the rules with a little desi banter.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return <main className={`${styles.container} landing-page`}>
    <div className={styles.brand}><span className={styles.logo}>♞</span><span>Bakchod<span className={styles.accent}>Chess</span></span></div>
    <section className={styles.hero}>
      <div className={styles.content}>
        <h1>Chess khelo.<br /><span className={styles.accent}>Izzat bachao.</span></h1>
        <p className={styles.heroDescription}>Play chess online with friends or the computer. Desi banter included.</p>
        <div className={styles.actions}>
          <Link className={styles.primaryButton} href="/play/random"><span>♟</span> Play Online</Link>
          <Link className={styles.secondaryButton} href="/play/friend"><span>♜</span> Play with a Friend</Link>
          <Link className={styles.secondaryButton} href="/play/bot"><span>♞</span> Play Computer</Link>
          <a className={styles.secondaryButton} href="/offline"><span>♟</span> Play Offline</a>
        </div>
        <Presence />
      </div>
      <div className={styles.art} aria-hidden="true">
        <div className={`${styles.tile} ${styles.tile1}`}><span>♚</span></div>
        <div className={`${styles.tile} ${styles.tile2}`}><span>♛</span></div>
        <div className={`${styles.tile} ${styles.tile3}`}><span>♞</span></div>
        <div className={`${styles.tile} ${styles.tile4}`}><span>♜</span></div>
        <span className={`${styles.piece} ${styles.knight}`}>♞</span>
        <span className={`${styles.piece} ${styles.rook}`}>♜</span>
        <span className={`${styles.piece} ${styles.pawn}`}>♟</span>
        <span className={`${styles.piece} ${styles.king}`}>♚</span>
        <span className={`${styles.spark} ${styles.spark1}`}>✦</span>
        <span className={`${styles.spark} ${styles.spark2}`}>✧</span>
      </div>
    </section>
    <section className={styles.features}>
      <Link className={styles.featureCard} href="/learn"><span className={styles.featureIcon}>♗</span><div><h2>Learn Chess</h2><p>Chaal chalna seekho.</p></div><span className={styles.arrow}>→</span></Link>
      <Link className={styles.featureCard} href="/puzzles"><span className={`${styles.featureIcon} ${styles.purple}`}>♕</span><div><h2>Chess Puzzles</h2><p>Thoda dimaag lagao.</p></div><span className={styles.arrow}>→</span></Link>
    </section>
    <section className={styles.showcase}>
      <div className={styles.botGallery} aria-hidden="true">
        <div>♟<small>THE ROOKIE</small></div><div>♞<small>THE TRICKSTER</small></div><div>♜<small>THE WALL</small></div><div>♝<small>THE THINKER</small></div><div>♛<small>THE BOSS</small></div><div>♚<small>THE KING</small></div>
      </div>
      <div className={styles.showcaseCopy}><p className={styles.sectionLabel}>PRACTICE MAKES PERFECT</p><h2>Play Chess Bots</h2><p>Apne level ka computer opponent chuno aur bina pressure ke apni game better karo.</p><Link href="/play/bot" className={styles.showcaseButton}>♞ &nbsp; Challenge a Bot <span>→</span></Link></div>
    </section>
    <section className={`${styles.showcase} ${styles.reverse}`}>
      <div className={styles.puzzleVisual} aria-hidden="true"><div className={styles.miniBoard}>{["♜","♞","♝","♛","♟","♟","♟","♟","","","♞","","","♙","","","","","♘","","♙","♙","","♙","♖","♘","♗","♕"].map((piece, i) => <span key={i}>{piece}</span>)}</div><div className={styles.puzzleBadge}>✦ &nbsp; YOUR MOVE</div></div>
      <div className={styles.showcaseCopy}><p className={styles.sectionLabel}>THODA DIMAAG LAGAO</p><h2>Chess puzzles, nayi chaal.</h2><p>Position dekho, best move dhundo aur apni tactical nazar tez karo.</p><Link href="/puzzles" className={styles.showcaseButton}>♕ &nbsp; Solve Puzzles <span>→</span></Link></div>
    </section>
    <section className={styles.showcase}>
      <div className={styles.learnVisual} aria-hidden="true"><span>♙</span><span>♘</span><span>♗</span><b>CHESS<br />101<span>.</span></b></div>
      <div className={styles.showcaseCopy}><p className={styles.sectionLabel}>START WITH THE BASICS</p><h2>Chess seekho, apne style mein.</h2><p>Pieces se lekar rules tak, sab kuch step by step samjho. Phir board pe apni chaal dikhao.</p><Link href="/learn" className={styles.showcaseButton}>♗ &nbsp; Learn Chess <span>→</span></Link></div>
    </section>
    <footer className={styles.footer}>BakchodChess · Apna desi chess club</footer>
  </main>;
}
