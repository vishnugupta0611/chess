"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, guest, message } from "./client";
export function Play({ mode, invite = "" }: { mode: string; invite?: string }) {
  const router = useRouter(),
    [preset, time] = useState("5+0"),
    [difficulty, level] = useState("1"),
    [side, color] = useState("random"),
    [coaching, coach] = useState(false),
    [rated, rate] = useState(false),
    [code, setCode] = useState(invite),
    [waiting, queue] = useState(false),
    [busy, working] = useState(false),
    [error, err] = useState(""),
    [tone, setTone] = useState("clean"),
    [adult, confirm] = useState(false),
    [skill, setSkill] = useState("learning");
  useEffect(() => {
    if (new URLSearchParams(location.search).has("lesson")) level("0");
    api("auth/me")
      .then((p) => {
        const v = p.preferences;
        setTone(v.tone || "clean");
        confirm(v.adult || false);
        setSkill(v.skill || "learning");
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!waiting) return;
    let alive = true;
    const timer = setInterval(
      () =>
        api("games")
          .then((rows: any[]) => {
            const g = rows.find(
              (r) => r.mode === "random" && r.status === "active",
            );
            if (alive && g) router.push("/game/" + g.id);
          })
          .catch((e) => alive && err(message(e))),
      1500,
    );
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [waiting, router]);
  async function start(join = false) {
    working(true);
    err("");
    try {
      await guest();
      await api("preferences", { tone, adult, skill }, "PUT");
      const data = await api(
        join
          ? "rooms/join"
          : mode === "bot"
            ? "bot/games"
            : mode === "friend"
              ? "rooms"
              : "queue",
        join
          ? { code: code.trim() }
          : { preset, difficulty: Number(difficulty), side, rated, coaching },
      );
      if (data.code) sessionStorage.setItem("invite:" + data.id, data.code);
      if (data.id) router.push("/game/" + data.id);
      else queue(true);
    } catch (e) {
      err(message(e));
    } finally {
      working(false);
    }
  }
  if (!mode)
    return (
      <main>
        <p className="kicker">PLAY</p>
        <h1>Pick your table.</h1>
        <div className="cards">
          {[
            [
              "bot",
              "♞",
              "Play the computer",
              "Take on Stockfish at your own pace.",
            ],
            [
              "friend",
              "♜",
              "Invite a friend",
              "Create or join a private room.",
            ],
            ["random", "♟", "Random online", "Queue for a live opponent."],
          ].map(([slug, icon, title, body]) => (
            <Link className="card" key={slug} href={"/play/" + slug}>
              <span className="icon">{icon}</span>
              <h2>{title}</h2>
              <p>{body}</p>
            </Link>
          ))}
        </div>
      </main>
    );
  return (
    <main className="setup-page">
      <Link className="ghost" href="/play">
        ← All tables
      </Link>
      <p className="kicker">GAME SETUP</p>
      <h1>
        {mode === "bot"
          ? "Bot se bhido."
          : mode === "friend"
            ? "Dost ko bulao."
            : "Online match."}
      </h1>
      <div className="panel fields setup-card">
        <label>
          Time control
          <select
            disabled={waiting}
            value={preset}
            onChange={(e) => time(e.target.value)}
          >
            {["1+0", "3+2", "5+0", "10+0", "15+10", "untimed"].map((v) => (
              <option key={v} value={v}>{v === "untimed" ? "No clock · aaram se" : v.split("+")[0]+" min"+(v.endsWith("+0")?"": " + "+v.split("+")[1]+" sec per move")}</option>
            ))}
          </select>
        </label>
        {mode === "bot" && (
          <>
            <label>
              Bot strength
              <select
                value={difficulty}
                onChange={(e) => level(e.target.value)}
              >
                {["Beginner", "Learner", "Strong", "Boss"].map((v, i) => (
                  <option value={i} key={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline">
              <input
                type="checkbox"
                checked={coaching}
                onChange={(e) => coach(e.target.checked)}
              />
              Enable practice hints
            </label>
            <label>
              Your pieces
              <select value={side} onChange={(e) => color(e.target.value)}>
                <option value="random">Random</option>
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>
          </>
        )}
        {mode === "random" && (
          <label className="inline">
            <input
              type="checkbox"
              checked={rated}
              disabled={waiting}
              onChange={(e) => rate(e.target.checked)}
            />{" "}
            Rated match (account required)
          </label>
        )}
        <details>
          <summary>Kitni bakchodi chahiye? · Commentary and skill</summary>
          <div className="fields">
            <label>
              Commentary
              <select value={tone} onChange={(e) => setTone(e.target.value)}>
                <option value="clean">Seedhi chess</option>
                <option value="light">Thodi bakchodi</option>
                <option value="full">Poori bakchodi (18+)</option>
              </select>
            </label>
            {tone === "full" && (
              <label className="inline">
                <input
                  type="checkbox"
                  checked={adult}
                  onChange={(e) => confirm(e.target.checked)}
                />{" "}
                I am 18+ and choose explicit commentary.
              </label>
            )}
            <label>
              Experience
              <select
                value={skill}
                onChange={(e) => {
                  setSkill(e.target.value);
                  level(
                    String(
                      ["new", "learning", "casual", "pro"].indexOf(
                        e.target.value,
                      ),
                    ),
                  );
                }}
              >
                {["new", "learning", "casual", "pro"].map((v) => (
                  <option key={v} value={v}>{({new:"Naye ho", learning:"Seekh raha hoon", casual:"Casual player", pro:"Pro player"} as Record<string,string>)[v]}</option>
                ))}
              </select>
            </label>
          </div>
        </details>
        {waiting ? (
          <>
            <p role="status">Waiting for another player…</p>
            <button
              onClick={async () => {
                try {
                  await api("queue", undefined, "DELETE");
                  queue(false);
                  const games = await api("games");
                  const paired = games.find(
                    (g: any) => g.mode === "random" && g.status === "active",
                  );
                  if (paired) router.push("/game/" + paired.id);
                } catch (e) {
                  err(message(e));
                }
              }}
            >
              Cancel queue
            </button>
            <Link
              href="/play/bot"
              onClick={() => void api("queue", undefined, "DELETE")}
            >
              Play the computer instead →
            </Link>
          </>
        ) : (
          <button
            className="primary"
            disabled={busy || (tone === "full" && !adult)}
            onClick={() => start()}
          >
            {mode === "friend"
              ? "Create private room"
              : mode === "bot"
                ? "Start game"
                : "Join queue"}
          </button>
        )}
        {mode === "friend" && (
          <>
            <label>
              Friend’s invite code
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
              />
            </label>
            <button
              disabled={!code || busy || (tone === "full" && !adult)}
              onClick={() => start(true)}
            >
              Join friend
            </button>
          </>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
