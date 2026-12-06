"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, guest, message } from "./client";
import { botCharacters } from "./bot-characters";
export function Play({ mode, invite = "" }: { mode: string; invite?: string }) {
  const router = useRouter(),
    [preset, time] = useState(mode === "random" ? "10+0" : "5+0"),
    [difficulty, level] = useState("1"),
    [side, color] = useState(mode === "bot" ? "w" : "random"),
    [coaching, coach] = useState(false),
    [rated, rate] = useState(false),
    [code, setCode] = useState(invite),
    [waiting, queue] = useState(false),
    [busy, working] = useState(false),
    [error, err] = useState(""),
    [tone, setTone] = useState(mode === "random" ? "light" : "clean"),
    [adult, confirm] = useState(false),
    [skill, setSkill] = useState("learning");
  useEffect(() => {
    if (new URLSearchParams(location.search).has("lesson")) level("0");
    api("auth/me")
      .then((p) => {
        const v = p.preferences;
        setTone(mode === "random" && v.tone === "full" ? "light" : v.tone || (mode === "random" ? "light" : "clean"));
        confirm(v.adult || false);
        setSkill(v.skill || "learning");
      })
      .catch(() => {});
  }, [mode]);
  useEffect(() => {
    if (mode !== "random") return;
    let alive = true;
    api("queue").then((state) => {
      if (!alive) return;
      if (state.waiting) { time(state.preset); rate(state.rated); queue(true); }
      else if (state.id) router.push("/game/" + state.id);
    }).catch(() => {});
    return () => { alive = false; };
  }, [mode, router]);
  useEffect(() => {
    if (!waiting) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const state = await api("queue");
        if (!alive) return;
        if (state.id) { router.push("/game/" + state.id); return; }
        if (!state.waiting) { queue(false); err("Search ended. Please try finding an opponent again."); return; }
        err("");
      } catch {
        if (alive) err("Connection lost. Reconnecting to your search…");
      }
      if (alive) timer = setTimeout(check, 2000);
    };
    void check();
    return () => {
      alive = false;
      clearTimeout(timer);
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
      if (mode === "random" && !join) {
        try {
          const state = await api("queue");
          if (state.id) { router.push("/game/" + state.id); return; }
          if (state.waiting) { queue(true); return; }
        } catch { /* Preserve the original error if the server is unreachable. */ }
      }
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
              "Play against the computer at your own pace.",
            ],
            [
              "friend",
              "♜",
              "Invite a friend",
              "Create or join a private room.",
            ],
            ["random", "♟", "Play online", "Find another player for a live game."],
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
  if (mode === "random" && waiting) return <main className="search-screen">
    <div className="search-card"><div className="match-portraits is-searching" aria-hidden="true"><div>👩🏽</div><div>🧔🏻</div><div>👨🏾</div><div>👩🏻</div><div>👨🏽</div><div>👩🏿</div><div>🧑🏻</div><div>👨🏻</div><div>👩🏾</div></div>
      <h1>Finding your opponent</h1><p>{rated ? "Looking for a rated match…" : "Looking for a player. A computer opponent will join if no one is available."}</p>
      {error && <p className="err" role="alert">{error}</p>}
      <button disabled={busy} onClick={async()=>{working(true);try{const result=await api("queue",undefined,"DELETE");queue(false);if(result.id)router.push("/game/"+result.id)}catch(e){err(message(e))}finally{working(false)}}}>Cancel search</button>
    </div>
  </main>;
  return (
    <main className={`setup-page${mode === "bot" ? " bot-setup" : ""}`}>
      {mode === "friend" && <><Link className="ghost" href="/play">
        ← Choose a game
      </Link>
      <p className="kicker">GAME SETUP</p></>}
      <h1>
        {mode === "bot"
          ? "Bot se bhido."
          : mode === "friend"
            ? "Dost ko bulao."
            : "Online match."}
      </h1>
      {mode === "bot" && <p className="bot-intro">Apna opponent chuno aur game shuru karo.</p>}
      {mode === "random" && <p className="setup-intro">Choose your game settings and we’ll find you an opponent.</p>}
      <div className={mode === "random" ? "setup-layout" : undefined}>
      <div className="panel fields setup-card">
        {mode === "random" ? <fieldset className="quick-options" disabled={waiting}>
          <legend>Game time</legend>
          <div className="quick-grid">{[["1+0", "1 min"], ["3+2", "3 + 2"], ["5+0", "5 min"], ["10+0", "10 min"], ["15+10", "15 + 10"], ["untimed", "No clock"]].map(([value, label]) => <button type="button" key={value} aria-pressed={preset === value} onClick={() => { time(value); if (value === "untimed") rate(false); }}>{label}</button>)}</div>
        </fieldset> : <label className={mode === "bot" ? "bot-time" : undefined}>
          {mode === "random" ? "Time per player" : "Time control"}
          <select
            disabled={waiting}
            value={preset}
            onChange={(e) => time(e.target.value)}
          >
            {["1+0", "3+2", "5+0", "10+0", "15+10", "untimed"].map((v) => (
              <option key={v} value={v}>{v === "untimed" ? "No clock · aaram se" : v.split("+")[0]+" min"+(v.endsWith("+0")?"": " + "+v.split("+")[1]+" sec per move")}</option>
            ))}
          </select>
        </label>}
        {mode === "bot" && (
          <>
            <fieldset className="bot-picker"><legend>Choose your opponent</legend>
              <div className="bot-grid">{botCharacters.map((bot, i) => <button type="button" className="bot-card" key={bot.name} aria-pressed={Number(difficulty) === i} onClick={() => level(String(i))}>
                <span className="bot-avatar" style={{background:bot.color}} aria-hidden="true">{bot.icon}</span><span className="bot-copy"><strong>{bot.name}</strong><small>{bot.level}</small><span>{bot.description}</span></span>
              </button>)}</div>
            </fieldset>
            <label className="inline">
              <input
                type="checkbox"
                checked={coaching}
                onChange={(e) => coach(e.target.checked)}
              />
              Enable practice hints
            </label>
            <fieldset className="bot-side"><legend>Play as</legend><div className="bot-side-toggle" role="group" aria-label="Choose your pieces">
              <button type="button" aria-label="Play as Black" aria-pressed={side === "b"} onClick={() => color("b")}><span className="side-piece" aria-hidden="true"><img src="/pieces/cburnett/bp.svg" alt="" /></span> Black</button>
              <button type="button" aria-label="Play as White" aria-pressed={side === "w"} onClick={() => color("w")}><span className="side-piece" aria-hidden="true"><img src="/pieces/cburnett/wp.svg" alt="" /></span> White</button>
            </div></fieldset>
          </>
        )}
        {mode === "random" && (
          <label className="inline">
            <input
              type="checkbox"
              checked={rated}
              disabled={waiting || preset === "untimed"}
              onChange={(e) => rate(e.target.checked)}
            />{" "}
            Rated game (sign in required)
          </label>
        )}
        {mode === "random" && <fieldset className="quick-options" disabled={waiting}>
          <legend>Commentary</legend>
          <div className="quick-grid commentary-options">{[["clean", "Seedhi chess"], ["light", "Thodi bakchodi"]].map(([value, label]) => <button type="button" key={value} aria-pressed={tone === value} onClick={() => setTone(value)}>{label}</button>)}</div>
        </fieldset>}
        {mode !== "random" && <details>
          <summary>Commentary and experience settings</summary>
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
                  if (mode !== "bot") level(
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
        </details>}
        {waiting ? (
          <>
            <p role="status">Looking for an opponent… Your game will start automatically when a player is found.</p>
            <button
              onClick={async () => {
                try {
                  working(true);
                  const result = await api("queue", undefined, "DELETE");
                  queue(false);
                  if (result.id) router.push("/game/" + result.id);
                } catch (e) {
                  err(message(e));
                } finally {
                  working(false);
                }
              }}
              disabled={busy}
            >
              Stop searching
            </button>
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
                : "Find an opponent"}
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
      {mode === "random" && <aside className={`match-portraits${waiting ? " is-searching" : ""}`} aria-hidden="true">
        <div>👩🏽</div><div>🧔🏻</div><div>👨🏾</div><div>👩🏻</div><div>👨🏽</div><div>👩🏿</div><div>🧑🏻</div><div>👨🏻</div><div>👩🏾</div>
      </aside>}
      </div>
    </main>
  );
}
