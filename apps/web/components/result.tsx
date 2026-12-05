"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { api, message } from "./client";
export function Result({
  id,
  reviewPly,
  rematchId,
}: {
  id: string;
  reviewPly: number | null;
  rematchId?: string;
}) {
  const router = useRouter(),
    [note, say] = useState(""),
    [url, share] = useState("");
  return (
    <div className="panel">
      <h3>After the game</h3>
      {reviewPly !== null && (
        <button
          onClick={async () => {
            try {
              say("Analysing…");
              const r = await api("games/" + id + "/analysis", {
                ply: reviewPly,
              });
              say(
                r.actual +
                  " · " +
                  r.classification +
                  ". Stockfish preferred " +
                  r.best +
                  " at depth " +
                  r.depth +
                  ".",
              );
            } catch (e) {
              say(message(e));
            }
          }}
        >
          Analyse selected move
        </button>
      )}
      <div className="controls">
        <button
          onClick={async () => {
            try {
              const r = await api("games/" + id + "/rematch", {});
              if (r.id) router.push("/game/" + r.id);
              else
                say(
                  "Rematch offered. Your opponent can accept from this table.",
                );
            } catch (e) {
              say(message(e));
            }
          }}
        >
          {rematchId ? "Open rematch" : "Request or accept rematch"}
        </button>
        <button
          onClick={async () => {
            try {
              const r = await api("games/" + id + "/share", {});
              share(location.origin + "/share/" + r.token);
            } catch (e) {
              say(message(e));
            }
          }}
        >
          Share anonymous result
        </button>
        <button
          onClick={() =>
            api("games/" + id + "/share", undefined, "DELETE")
              .then(() => {
                share("");
                say("All your links for this result were revoked.");
              })
              .catch((e) => say(message(e)))
          }
        >
          Revoke shares
        </button>
      </div>
      {url && (
        <label>
          Result link
          <input value={url} readOnly onFocus={(e) => e.target.select()} />
        </label>
      )}
      <p role="status">{note}</p>
    </div>
  );
}
export function Shared({ token }: { token: string }) {
  const [data, set] = useState<any>(),
    [error, err] = useState("");
  useEffect(() => {
    api("shares/" + token)
      .then(set)
      .catch((e) => err(message(e)));
  }, [token]);
  return (
    <main className="narrow">
      <p className="kicker">CLUB SCORECARD</p>
      <h1>{data?.result || "Shared game"}</h1>
      <div className="panel">
        <h2>{data?.reason || error || "Opening result…"}</h2>
        {data && (
          <p>
            {data.mode} table · {data.plies} half-moves played.
          </p>
        )}
      </div>
    </main>
  );
}
