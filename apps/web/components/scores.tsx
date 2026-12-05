"use client";
import { useState } from "react";
import { api, message } from "./client";
export function Coaching({ id, version }: { id: string; version: number }) {
  const [note, say] = useState(""),
    [busy, lock] = useState(false);
  return (
    <div className="panel">
      <h3>Practice coach</h3>
      <button
        disabled={busy}
        onClick={async () => {
          lock(true);
          try {
            const r = await api("games/" + id + "/hint", { version });
            say("Stockfish suggests " + r.san + ".");
          } catch (e) {
            say(message(e));
          } finally {
            lock(false);
          }
        }}
      >
        {busy ? "Analysing…" : "Ask for a hint"}
      </button>
      <p aria-live="polite">{note}</p>
    </div>
  );
}
