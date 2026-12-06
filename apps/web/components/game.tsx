"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { Coaching } from "./scores";
import { Result } from "./result";
import { io } from "socket.io-client";
import Link from "next/link";
import { Board } from "./board";
import { Chat } from "./chat";
import { playGameSound } from "./game-sounds";
import { api, message, sessionToken, newId } from "./client";
import { botCharacters } from "./bot-characters";
type Move = {
  uci: string;
  san: string;
  fen: string;
  scenario: string | null;
  side: string;
};
type Game = {
  coaching?: boolean;
  difficulty: number;
  botName?: string;
  rating?: { rating: number | null; delta: number } | null;
  rematchId?: string;
  id: string;
  side: "w" | "b";
  white: string;
  black: string;
  mode: string;
  status: string;
  version: number;
  moves: Move[];
  result: string;
  reason: string;
  offer: string | null;
  remaining: { w: number; b: number };
  since: number;
  preset: string;
  serverTime: number;
  engineError: boolean;
};
function Clock({
  time,
  running,
  since,
  offset,
  onLowTime,
}: {
  time: number;
  running: boolean;
  since: number;
  offset: number;
  onLowTime?: () => void;
}) {
  const [now, tick] = useState(Date.now());
  const warned=useRef(false);
  useEffect(() => {
    if (!running) return;
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 200);
    return () => clearInterval(id);
  }, [running]);
  const sec = Math.ceil(
    Math.max(0, time - (running ? Math.max(0, now + offset - since) : 0)) /
      1000,
  );
  useEffect(()=>{
    if(sec>10)warned.current=false;
    if(running&&sec>0&&sec<=10&&!warned.current){warned.current=true;onLowTime?.()}
  },[sec,running,onLowTime]);
  return (
    <span className="clock">
      {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
    </span>
  );
}
export function GameView({
  id,
  review = false,
}: {
  id: string;
  review?: boolean;
}) {
  const [g, set] = useState<Game | null>(null),
    [error, err] = useState(""),
    [connected, connect] = useState(false),
    [busy, lock] = useState(false),
    [reversed, flip] = useState(false),
    [ply, step] = useState<number | null>(review ? 0 : null),
    [caption, line] = useState(""),
    [invite, code] = useState(""),
    [offset, sync] = useState(0),
    [captions, show] = useState(true),
    [sound, audio] = useState(true),
    [voice, setVoice] = useState(false),
    [commentaryTone, setCommentaryTone] = useState("clean"),
    [dismissedResult, dismissResult] = useState(false),
    [boardTheme, setBoardTheme] = useState("walnut"),
    [pieceSet, setPieceSet] = useState("reference"),
    [volume, gain] = useState(0.5);
  const recording = useRef<HTMLAudioElement | null>(null),
    interacted = useRef(false),
    lastSpoken = useRef(0);
  useEffect(() => {
    const stop = () => {
      if (document.hidden) recording.current?.pause();
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      recording.current?.pause();
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);
  const context = useRef<AudioContext | null>(null),
    previousPly = useRef<number | null>(null),
    previousStatus = useRef<string | null>(null);
  const startSoundPlayed = useRef(false);
  const unlockAudio = () => {
    interacted.current = true;
    if (!sound) return;
    if (!context.current) context.current = new AudioContext();
    void context.current.resume().then(() => {
      if (!startSoundPlayed.current && g?.status === "active" && g.moves.length === 0) {
        startSoundPlayed.current = true;
        playGameSound(context.current!, "start", volume);
      }
    }).catch(() => {});
  };
  useEffect(() => {
    if (!g || g.status !== "active" || g.moves.length !== 0 || !sound || startSoundPlayed.current || document.hidden) return;
    if (!context.current) context.current = new AudioContext();
    const ctx = context.current;
    void ctx.resume().then(() => {
      if (!startSoundPlayed.current && ctx.state === "running") {
        startSoundPlayed.current = true;
        playGameSound(ctx, "start", volume);
      }
    }).catch(() => {});
  }, [g, sound, volume]);
  useEffect(() => {
    if (!g) return;
    const n = g.moves.length;
    const ctx = context.current;
    if (previousPly.current !== null && n > previousPly.current && !document.hidden && interacted.current && g.moves.slice(previousPly.current).some(move => move.san.includes("x"))) {
      if (typeof navigator.vibrate === "function") navigator.vibrate(35);
    }
    if (
      sound &&
      ctx?.state === "running" &&
      !document.hidden &&
      previousPly.current !== null &&
      (n > previousPly.current || (previousStatus.current === "active" && g.status === "finished"))
    ) {
      const san=g.moves.at(-1)?.san || "";
      const event=g.status==="finished"?"end":san.includes("+")?"check":san.includes("=")?"promotion":san.startsWith("O-O")?"castle":san.includes("x")?"capture":"move";
      playGameSound(ctx,event,volume);
    }
    previousPly.current = n;
    previousStatus.current = g.status;
  }, [g, sound, volume]);
  useEffect(
    () => () => {
      context.current?.close();
    },
    [],
  );
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const gameRef = useRef<Game | null>(null);
  useEffect(() => { gameRef.current = g; }, [g]);
  const boardSettingsRef = useRef<HTMLDetailsElement>(null);
  const seen = useRef("");
  const refreshState = useRef<{ id: string; pending: boolean; running: Promise<void> | null } | null>(null);
  const refresh = useCallback(async () => {
    if (!refreshState.current || refreshState.current.id !== id) refreshState.current = { id, pending: false, running: null };
    const state = refreshState.current;
    state.pending = true;
    if (state.running) return state.running;
    state.running = (async () => {
      while (state.pending) {
        state.pending = false;
        const data = await api<Game>("games/" + id);
        if (refreshState.current !== state) return;
        set((old) => {
          if (!old || old.id !== data.id) return data;
          if (old.version > data.version) return old;
          if (old.version === data.version && old.white === data.white && old.black === data.black && old.rematchId === data.rematchId && old.rating?.rating === data.rating?.rating && old.rating?.delta === data.rating?.delta) return old;
          return data;
        });
        sync(data.serverTime - Date.now());
      }
    })();
    try { await state.running; } finally { state.running = null; }
  }, [id]);
  useEffect(() => {
    code(sessionStorage.getItem("invite:" + id) || "");
    const savedBoard = localStorage.getItem("chess:board-theme");
    const savedPieces = localStorage.getItem("chess:piece-set-v2");
    if (savedBoard && ["forest","walnut","ocean","slate","sand"].includes(savedBoard)) setBoardTheme(savedBoard);
    if (savedPieces && ["reference","classic","flat","glyph"].includes(savedPieces)) setPieceSet(savedPieces);
    api("auth/me")
      .then((p) => {
        show(p.preferences.captions !== false);
        audio(p.preferences.sound !== false);
        setVoice(!!p.preferences.voice);
        setCommentaryTone(p.preferences.tone === "full" && p.preferences.adult ? "full" : p.preferences.tone === "light" ? "light" : "clean");
        gain(p.preferences.volume ?? 0.5);
      })
      .catch(() => {});
    const socket = io(location.origin, { transports: ["websocket"], withCredentials: true, auth: { token: sessionToken() } });
    socketRef.current = socket;
    socket.on("connect", () => {
      connect(true);
      refresh().catch((e) => err(message(e)));
    });
    socket.on("disconnect", () => connect(false));
    socket.on("game:changed", (e: { id: string; version?: number; state?: Partial<Game>; serverTime?: number }) => {
      if (e.id !== id) return;
      if (!gameRef.current || !e.state || typeof e.version !== "number" || e.state.status === "finished") {
        refresh().catch((e) => err(message(e)));
        return;
      }
      set(old => old && old.version < e.version! ? { ...old, ...e.state } : old);
      if (typeof e.serverTime === "number") sync(e.serverTime - Date.now());
    });
    refresh().catch((e) => err(message(e)));
    const t = setInterval(() => {
      if (!document.hidden) refresh().catch((e) => err(message(e)));
    }, 5000);
    const onVisible = () => { if (!document.hidden) refresh().catch((e) => err(message(e))); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      socket.disconnect();
    };
  }, [id, refresh]);
  useEffect(() => {
    if (!g || g.status === "waiting" || (!captions && !voice)) return;
    const key = id + ":" + g.version;
    if (seen.current === key) return;
    const m = g.moves.at(-1);
    let scenario = m?.scenario;
    if (g.status === "finished")
      scenario =
        g.result === "1/2-1/2"
          ? "game_draw"
          : (g.side === "w") === (g.result === "1-0")
            ? "player_win"
            : "player_loss";
    else if (!m) scenario = "game_start";
    else if (m.side !== g.side)
      scenario =
        scenario === "bot_verified_queen_threat"
          ? scenario
          : scenario === "player_check"
            ? "player_in_check"
            : scenario === "player_capture" && g.mode === "bot"
              ? "bot_capture"
              : null;
    if (!scenario) {
      line("");
      return;
    }
    let active = true;
    api("commentary/" + scenario)
      .then((r) => {
        if (active) {
          seen.current = key;
          if (g.status !== "finished" && Date.now() - lastSpoken.current < 3000)
            return;
          lastSpoken.current = Date.now();
          line(r.text);
          recording.current?.pause();
          if (voice && r.audio && interacted.current && !document.hidden) {
            const a = new Audio(r.audio);
            recording.current = a;
            a.volume = volume;
            a.play().catch(() => {});
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [g, id, captions, voice, volume]);
  async function act(action: string, uci?: string) {
    if (!g || busy) return;
    lock(true);
    err("");
    try {
      const command = {
        action,
        uci,
        command: newId(),
        version: g.version,
      };
      if (socketRef.current?.connected) {
        let ack;
        try {
          ack = await socketRef.current
            .timeout(3000)
            .emitWithAck("game:command", { id, ...command });
        } catch {
          if (action !== "move")
            throw Error("Connection interrupted. Check the current position.");
          await api("games/" + id + "/command", command);
        }
        if (ack?.error) throw Error(ack.error);
      } else await api("games/" + id + "/command", command);
      await refresh();
    } catch (e) {
      err(message(e));
      if(sound && context.current && !document.hidden) playGameSound(context.current,"invalid",volume);
      await refresh().catch(() => {});
    } finally {
      lock(false);
    }
  }
  if (!g)
    return (
      <main>
        <h1>Game table</h1>
        <p role="status">{error || "Opening the board…"}</p>
        <Link href="/history">Game history →</Link>
      </main>
    );
  const turn = g.moves.length % 2 ? "b" : "w",
    flipped = (g.side === "b") !== reversed,
    history = ply !== null,
    at = ply ?? g.moves.length,
    move = g.moves[at - 1],
    fen = move?.fen;
  const strip = (side: "w" | "b") => (
    <div className="strip">
      <span>
        {g.mode === "bot" && g.side !== side ? <><span className="game-bot-avatar" aria-hidden="true">{botCharacters[g.difficulty]?.icon || "♞"}</span> {g.botName || botCharacters[g.difficulty]?.name || "Computer"} · Bot</> : side === "w" ? g.white : g.black} {g.side === side ? "· You" : ""}
      </span>
      {g.preset !== "untimed" && (
        <Clock
          time={g.remaining[side]}
          since={g.since}
          offset={offset}
          running={g.status === "active" && turn === side}
          onLowTime={side===g.side ? ()=>{if(sound&&context.current&&!document.hidden)playGameSound(context.current,"lowTime",volume)}:undefined}
        />
      )}
    </div>
  );
  const status =
    g.status === "finished"
      ? g.reason + " · " + g.result
      : g.status === "waiting"
        ? "Waiting for a friend"
        : g.status === "cancelled"
          ? "Room cancelled"
          : turn === g.side
            ? "Your move"
            : g.mode === "bot" ? "Bot soch raha hai…" : "Opponent’s move";
  return (
    <main className="game-page">
      {g.status === "finished" && !dismissedResult && <div className="result-overlay" role="dialog" aria-modal="true" aria-labelledby="result-heading">
        <div className="result-dialog"><h2 id="result-heading">{g.result === "1/2-1/2" ? "Game drawn" : (g.side === "w") === (g.result === "1-0") ? "You won!" : "Game over"}</h2>{g.result !== "1/2-1/2" && (g.side === "w") !== (g.result === "1-0") && <p>{commentaryTone === "full" ? "Kyun re lawde, haar gaya? Agli game mein hisaab barabar kar!" : commentaryTone === "light" ? "Arre yaar, haar gaye? Agli game mein hisaab barabar kar!" : "Good game. Ready for another round?"}</p>}<p>{g.reason} · {g.result}</p>{g.rating && <p>{g.rating.rating === null ? "Rating change" : `Rating: ${g.rating.rating}`} ({g.rating.delta >= 0 ? "+" : ""}{g.rating.delta})</p>}<button className="primary" onClick={() => dismissResult(true)}>Continue</button></div>
      </div>}
      <div className="game-topbar">
        <Link href="/play" className="game-back">← Play</Link>
        <span className="game-turn" aria-live="polite">{history ? "Review" : status}</span>
        <div className="game-top-actions">
          {g.mode !== "bot" && <Chat id={id} socket={socketRef.current}/>}
          <button className="voice-toggle" aria-pressed={sound} onClick={async()=>{
            try { if(!context.current) context.current=new AudioContext(); await context.current.resume(); await api("preferences",{sound:!sound},"PUT"); audio(!sound); if(!sound)playGameSound(context.current,"move",volume); } catch(e){err(message(e))}
          }}>{sound ? "🔉 Sound on" : "🔇 Sound off"}</button>
          <button className="voice-toggle" aria-pressed={voice} onClick={async()=>{
            interacted.current=true;
            try {await api("preferences",{voice:!voice},"PUT");setVoice(!voice);if(voice)recording.current?.pause();} catch(e){err(message(e))}
          }}>{voice ? "🔊 Voice on" : "🔇 Voice off"}</button>
        </div>
      </div>
      {!history && g.status === "active" && g.moves.length > 0 && <div className="last-move-notice" role="status" aria-live="polite"><span>{g.moves.at(-1)?.side === g.side ? "Your last move" : "Opponent moved"}</span><strong>{g.moves.at(-1)?.san}</strong><span className={turn === g.side ? "your-turn" : ""}>{turn === g.side ? "Your turn" : "Opponent’s turn"}</span></div>}
      <div className="game">
        <section
          onPointerDown={unlockAudio}
          onKeyDown={unlockAudio}
        >
          {strip(flipped ? "w" : "b")}
          <Board
            key={id}
            fen={fen}
            flipped={flipped}
            last={move?.uci}
            theme={boardTheme}
            pieces={pieceSet}
            disabled={
              busy || history || g.status !== "active" || turn !== g.side
            }
            onMove={(uci) => act("move", uci)}
          />
          {strip(flipped ? "b" : "w")}
        </section>
        <aside className="game-sidebar">
          <div className="game-toolbar">
            <span className="game-toolbar-label">Game settings</span>
            <details className="board-customize" ref={boardSettingsRef} onKeyDown={(event)=>{if(event.key==="Escape"&&boardSettingsRef.current?.open){boardSettingsRef.current.open=false;boardSettingsRef.current.querySelector("summary")?.focus();event.stopPropagation()}}}>
              <summary>🎨 Board</summary>
              <div className="customize-panel">
                <div className="customize-heading"><strong>Apna board set kar</strong><button type="button" aria-label="Close board settings" onClick={()=>{if(boardSettingsRef.current)boardSettingsRef.current.open=false}}>✕</button></div>
                <p>Board aur goti, dono apni pasand ke.</p>
                <fieldset><legend>Board colour</legend>
                  <div className="theme-options">
                    {[["forest","Jungle"],["walnut","Walnut"],["ocean","Ocean"],["slate","Slate"],["sand","Sand"]].map(([value,label])=>
                      <button type="button" className={`theme-choice theme-preview-${value}`} key={value} aria-label={label+" board"} aria-pressed={boardTheme===value} onClick={()=>{setBoardTheme(value);localStorage.setItem("chess:board-theme",value)}}><span aria-hidden="true"/>{label}</button>)}
                  </div>
                </fieldset>
                <fieldset><legend>Pieces</legend>
                  <div className="piece-options">
                    {[["reference","Reference"],["classic","Classic"],["flat","Flat"],["glyph","Traditional"]].map(([value,label])=>
                      <button type="button" key={value} aria-label={label+" pieces"} aria-pressed={pieceSet===value} onClick={()=>{setPieceSet(value);localStorage.setItem("chess:piece-set-v2",value)}}><span aria-hidden="true">♞</span>{label}</button>)}
                  </div>
                </fieldset>
              </div>
            </details>
          </div>
          <div className="panel game-status-panel">
            {!connected && <p className="meta">Reconnecting…</p>}
            <h2 aria-live="polite">
              {history ? (at === 0 ? "Review · starting position" : "Review · move " + Math.ceil(at / 2)) : status}
            </h2>
            {caption && captions && <p aria-live="polite">{caption}</p>}
            {g.status === "waiting" && invite && (
              <>
                <p>Send your friend this invite code.</p>
                <code className="invite-code">{invite}</code>
                <button
                  onClick={() =>
                    navigator.clipboard
                      .writeText(location.origin + "/room/" + invite)
                      .then(() => err("Invite copied."))
                      .catch(() => err("Copy the code above."))
                  }
                >
                  Copy invite link
                </button>
              </>
            )}
            {error && (
              <p role="status" className="err">
                {error}
              </p>
            )}
          </div>
          {g.coaching &&
            g.mode === "bot" &&
            g.status === "active" &&
            turn === g.side && (
              <Coaching key={g.version} id={id} version={g.version} />
            )}
          <details className="panel moves-panel">
            <summary>Moves · {g.moves.length}</summary>
            <p className="moves">
              {g.moves
                .map((m, i) => (i % 2 ? "" : i / 2 + 1 + ". ") + m.san)
                .join(" ") || "White opens the game."}
            </p>
            {g.status === "finished" && (
              <div className="controls">
                <button onClick={() => step(Math.max(0, at - 1))}>
                  ← Previous
                </button>
                <button onClick={() => step(Math.min(g.moves.length, at + 1))}>
                  Next →
                </button>
                <a className="ghost" href={"/api/v1/games/" + id + "/pgn"}>
                  Download PGN
                </a>
              </div>
            )}
          </details>
          <div className="controls">
            <details className="panel game-more"><summary>More options</summary>
            <div className="game-more-actions">
            <Link className="ghost" href="/settings">Settings</Link>
            <button onClick={() => flip(!reversed)}>Flip board</button>
            <button
              onClick={() => {
                api("preferences", { captions: !captions }, "PUT")
                  .then(() => show(!captions))
                  .catch((e) => err(message(e)));
              }}
            >
              {captions ? "Hide" : "Show"} captions
            </button>
            {g.status === "active" && (
              <>
                {g.mode !== "bot" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      act(g.offer && g.offer !== g.side ? "accept" : "offer")
                    }
                  >
                    {g.offer && g.offer !== g.side
                      ? "Accept draw"
                      : "Offer draw"}
                  </button>
                )}
                <button disabled={busy} onClick={() => act("claim")}>
                  Claim draw
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Resign this game?")) act("resign");
                  }}
                >
                  Resign
                </button>
                {g.engineError && (
                  <button onClick={() => act("retry")}>Retry engine</button>
                )}
              </>
            )}
            {g.status === "waiting" && (
              <button onClick={() => act("cancel")}>Cancel room</button>
            )}
            {g.status === "finished" && (
              <Link className="btn" href="/play">
                Play again ↗
              </Link>
            )}
            </div></details>
          </div>
          {g.status === "finished" && (
            <Result
              id={id}
              reviewPly={at > 0 ? at - 1 : null}
              rematchId={g.rematchId}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
