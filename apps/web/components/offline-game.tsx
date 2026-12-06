"use client";
import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Board } from "./board";
const storageKey = "chess:offline-game-v1";

export function OfflineGame() {
  const chess = useRef(new Chess());
  const [fen, setFen] = useState(chess.current.fen());
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState("White se khelo. Computer black hai.");
  const [last, setLast] = useState("");
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(chess.current.history({ verbose: true }).map(move => move.lan))); } catch { /* Storage can be unavailable in private mode. */ }
  }
  function finish() {
    const game = chess.current;
    if (game.isCheckmate()) { setMessage(game.turn() === "w" ? "Checkmate. Computer jeet gaya." : "Checkmate! Tum jeet gaye."); return true; }
    if (game.isDraw()) { setMessage("Game draw ho gaya."); return true; }
    return false;
  }
  function move(uci: string) {
    if (thinking || chess.current.isGameOver() || chess.current.turn() !== "w") return;
    try { const played = chess.current.move(uci); persist(); setFen(chess.current.fen()); setLast(played.lan); if (!finish()) { setThinking(true); setMessage("Computer soch raha hai…"); } } catch { setMessage("Yeh chaal valid nahi hai."); }
  }
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (!Array.isArray(saved) || saved.length === 0 || saved.length > 1000 || saved.some(move => typeof move !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))) return;
      const restored = new Chess();
      for (const move of saved) restored.move(move);
      chess.current = restored; setFen(restored.fen()); setLast(saved[saved.length - 1]);
      if (!finish()) { if (restored.turn() === "b") { setThinking(true); setMessage("Computer soch raha hai…"); } else setMessage("Game restored. Tumhari chaal."); }
    } catch { /* Ignore an invalid or unavailable saved game. */ }
  }, []);
  useEffect(() => {
    if (!thinking) return;
    const timer = setTimeout(() => {
      const game = chess.current;
      const moves = game.moves({ verbose: true });
      if (!moves.length) { setThinking(false); finish(); return; }
      const captures = moves.filter(m => m.captured);
      const choices = captures.length ? captures : moves;
      const chosen = choices[Math.floor(Math.random() * choices.length)];
      const played = game.move(chosen.lan);
      persist(); setFen(game.fen()); setLast(played.lan); setThinking(false);
      if (!finish()) setMessage(game.isCheck() ? "Check! Apne raja ko bachao." : "Tumhari chaal.");
    }, 350);
    return () => clearTimeout(timer);
  }, [thinking]);
  function reset() { chess.current = new Chess(); persist(); setFen(chess.current.fen()); setLast(""); setThinking(false); setMessage("White se khelo. Computer black hai."); }
  return <main className="offline-game"><div className="offline-game-heading"><div><p className="kicker">OFFLINE PRACTICE</p><h1>Computer se khelo.</h1><p>Basic computer opponent · no internet needed</p></div><button onClick={reset}>New game</button></div><p className="offline-game-status" role="status">{message}</p><div className="offline-game-board"><Board fen={fen} last={last} disabled={thinking || chess.current.isGameOver()} onMove={move}/></div><p className="offline-game-note">Offline games device par hi rehte hain; online rating ya history mein save nahi hote.</p><a href="/">← Back to club</a></main>;
}
