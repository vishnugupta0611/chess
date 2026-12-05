"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Preferences } from "./preferences";
import { Recovery } from "./recovery";
import { api, guest, message } from "./client";
export function Library({ page }: { page: string }) {
  const [rows, set] = useState<any[]>([]),
    [p, player] = useState<any>(),
    [error, err] = useState(""),
    [name, setName] = useState(""),
    [password, pass] = useState(""),
    [mode, form] = useState(page === "login" ? "login" : "register"),
    [loaded, ready] = useState(false);
  useEffect(() => {
    (page === "leaderboard"
      ? api("leaderboard").then(set)
      : api("auth/me").then(async (me) => {
          player(me);
          if (page === "history") set(await api("games"));
        })
    )
      .catch((e) => {
        if (page !== "profile" && page !== "register" && page !== "login")
          err(message(e));
      })
      .finally(() => ready(true));
  }, [page]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    err("");
    try {
      await api("auth/" + mode, { username: name, password });
      player(await api("auth/me"));
      pass("");
    } catch (e) {
      err(message(e));
    }
  }
  const profile = ["profile", "register", "login", "settings"].includes(page);
  return (
    <main className="narrow">
      <p className="kicker">CHESS CLUB</p>
      <h1>
        {profile
          ? "Your profile."
          : page === "history"
            ? "Game history."
            : "Leaderboard."}
      </h1>
      {!loaded ? (
        <p>Loading…</p>
      ) : profile ? (
        <>
          <div className="panel">
            <h2>{p?.name || "Join the club"}</h2>
            <p>
              {p?.handle
                ? "Rated games played: " + p.played + " · Elo " + p.rating
                : p
                  ? "Guest player · register to keep this identity."
                  : "Play as a guest or sign in with a username."}
            </p>
            {p ? (
              <button
                onClick={() =>
                  api("auth/logout", {})
                    .then(() => player(null))
                    .catch((e) => err(message(e)))
                }
              >
                Log out
              </button>
            ) : (
              <button
                onClick={() =>
                  guest()
                    .then(player)
                    .catch((e) => err(message(e)))
                }
              >
                Play as a guest
              </button>
            )}
          </div>
          {!p?.handle && (
            <form className="panel fields" onSubmit={submit}>
              <div className="controls">
                <button type="button" onClick={() => form("register")}>
                  Create account
                </button>
                <button type="button" onClick={() => form("login")}>
                  Log in
                </button>
              </div>
              <label>
                Username
                <input
                  required
                  pattern="[A-Za-z0-9_]{3,24}"
                  autoComplete="username"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Password (15–256 characters)
                <input
                  required
                  type="password"
                  minLength={15}
                  maxLength={256}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => pass(e.target.value)}
                />
              </label>
              <button className="primary">
                {mode === "login"
                  ? "Log in"
                  : p
                    ? "Upgrade guest account"
                    : "Create account"}
              </button>
            </form>
          )}
          {p && (
            <>
              <Preferences />
              <details className="panel">
                <summary>Delete account</summary>
                <p>
                  This removes your login, preferences, recovery address and
                  share links. Completed games retain an anonymous player label.
                </p>
                <button
                  onClick={async () => {
                    if (window.confirm("Permanently delete this account?"))
                      try {
                        await api("account", undefined, "DELETE");
                        player(null);
                      } catch (e) {
                        err(message(e));
                      }
                  }}
                >
                  Delete permanently
                </button>
              </details>
            </>
          )}
          {p?.handle && <Recovery mode="add" />}
          <Link href="/forgot-password">Forgot password? →</Link> ·{" "}
          <Link href="/leaderboard">View leaderboard →</Link>
        </>
      ) : (
        <div className="panel">
          {rows.length ? (
            rows.map((r, i) => (
              <div className="strip" key={r.id || r.name}>
                {page === "history" ? (
                  <Link href={"/game/" + r.id}>
                    {r.mode} · {r.status} ↗
                  </Link>
                ) : (
                  <span>
                    {i + 1}. {r.name}
                  </span>
                )}
                <span>{r.rating || r.result}</span>
              </div>
            ))
          ) : (
            <p>
              {page === "history"
                ? "Your games appear here once you play."
                : "The first completed rated games will appear here."}
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}
    </main>
  );
}
