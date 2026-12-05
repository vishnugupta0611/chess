"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import { Board } from "./board";
import { api } from "./client";
export type Exercise = {
  title: string;
  text: string;
  task: string;
  fen?: string;
  move: string;
};
export function Lesson({
  cards,
  chapter,
  next,
}: {
  cards: Exercise[];
  chapter: number;
  next: string;
}) {
  const [i, step] = useState(0),
    [done, finish] = useState(false),
    [feedback, say] = useState("");
  useEffect(() => {
    const progress = Number(
      localStorage.getItem("chess:exercise:" + chapter) || 0,
    );
    step(Math.max(0, Math.min(cards.length - 1, progress)));
  }, [chapter, cards.length]);
  const c = cards[i],
    chess = new Chess(c.fen);
  if (done) chess.move(c.move);
  return (
    <div className="lesson panel">
      <div>
        <p className="meta">
          EXERCISE {i + 1} / {cards.length}
        </p>
        <h2>{c.title}</h2>
        <p>{c.text}</p>
        <p>
          <strong>Ab tu try kar.</strong> {c.task}
        </p>
        <p aria-live="polite">{feedback}</p>
        {done &&
          (i + 1 < cards.length ? (
            <button
              className="primary"
              onClick={() => {
                localStorage.setItem(
                  "chess:exercise:" + chapter,
                  String(i + 1),
                );
                step(i + 1);
                finish(false);
                say("");
              }}
            >
              Agla challenge →
            </button>
          ) : (
            <Link className="btn" href={next}>
              {chapter === 3 ? "Play a beginner bot" : "Next chapter"} →
            </Link>
          ))}
      </div>
      <Board
        key={i + ":" + done}
        fen={chess.fen()}
        disabled={done}
        onMove={(uci) => {
          if (uci !== c.move) {
            say("Chaal legal hai, lekin card wali chaal try karo.");
            return;
          }
          finish(true);
          say("Sahi pakde · " + chess.move(uci).san);
          if (i + 1 === cards.length) {
            localStorage.setItem("chess:chapter:" + chapter, "complete");
            api("preferences", { chapter }, "PUT").catch(() => {});
          }
        }}
      />
    </div>
  );
}
