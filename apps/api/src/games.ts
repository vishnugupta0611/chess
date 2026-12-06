import { randomUUID, randomBytes, randomInt } from "node:crypto";
import type { Express, Request } from "express";
import type { Server } from "socket.io";
import { z } from "zod";
import { Chess } from "chess.js";
import botNames from "./bot-names.json";
import { actor, fail, digest } from "./auth";
import { query, transaction, type Query } from "./db";
import {
  initial,
  applyMove,
  reconstruct,
  controls,
  timeout,
  finish,
  victory,
  pgn,
  type Side,
  type State,
} from "./rules";
import { queenThreat } from "./tactics";
import { bestMove, evaluate } from "./engine";

const options = z.object({
  coaching: z.boolean().default(false),
  preset: z.enum(Object.keys(controls) as [string, ...string[]]).default("5+0"),
  rated: z.boolean().default(false),
  difficulty: z.number().int().min(0).max(3).default(1),
  side: z.enum(["w", "b", "random"]).default("random"),
});
const uuid = z.string().uuid();
const command = z.object({
  action: z.enum([
    "move",
    "resign",
    "offer",
    "accept",
    "claim",
    "cancel",
    "retry",
  ]),
  version: z.number().int().nonnegative(),
  command: uuid,
  uci: z
    .string()
    .regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
    .optional(),
});
async function game(q: Query, id: string, lock = false) {
  const [g] = await q(
    "SELECT * FROM games WHERE id=$1" + (lock ? " FOR UPDATE" : ""),
    [uuid.parse(id)],
  );
  return g || fail(404, "Game unavailable.");
}
function member(g: Record<string, any>, id: string): Side {
  return g.white === id
    ? "w"
    : g.black === id
      ? "b"
      : fail(404, "Game unavailable.");
}
async function insert(
  q: Query,
  white: string | null,
  black: string | null,
  s: State,
) {
  const id = randomUUID();
  await q("INSERT INTO games(id,white,black,data) VALUES ($1,$2,$3,$4)", [
    id,
    white,
    black,
    JSON.stringify(s),
  ]);
  return id;
}
async function save(q: Query, g: Record<string, any>) {
  const s: State = g.data;
  s.version++;
  await q("UPDATE games SET data=$2,updated=now() WHERE id=$1", [
    g.id,
    JSON.stringify(s),
  ]);
  if (s.status === "finished" && s.rated) {
    const rows = await q(
      "SELECT id,rating,played FROM players WHERE id IN ($1,$2) ORDER BY id FOR UPDATE",
      [g.white, g.black],
    );
    const w = rows.find((r) => r.id === g.white)!,
      b = rows.find((r) => r.id === g.black)!;
    const score = s.result === "1-0" ? 1 : s.result === "0-1" ? 0 : 0.5;
    const delta = Math.round(
      (Math.min(w.played, b.played) < 20 ? 32 : 20) *
        (score - 1 / (1 + 10 ** ((b.rating - w.rating) / 400))),
    );
    await q("INSERT INTO rating_events(game,player,delta,rating_after) VALUES ($1,$2,$4,$5),($1,$3,-$4::int,$6)", [
      g.id,
      w.id,
      b.id,
      delta,
      w.rating + delta,
      b.rating - delta,
    ]);
    await q("UPDATE players SET rating=rating+$2,played=played+1 WHERE id=$1", [
      w.id,
      delta,
    ]);
    await q("UPDATE players SET rating=rating-$2,played=played+1 WHERE id=$1", [
      b.id,
      delta,
    ]);
  }
}
export function gameRoutes(app: Express, io: Server) {
  const base = "/api/v1";
  const activity = (g: Record<string, any>) => {
    for (const id of [g.white, g.black])
      if (id)
        io.to(id).emit("game:changed", { id: g.id, version: g.data.version, state: g.data, serverTime: Date.now() });
  };
  app.get(base + "/games/:id/messages", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const g = await game(query, uuid.parse(req.params.id));
    member(g, p.id);
    if (g.data.mode === "bot") fail(400, "Chat is available in human games.");
    const other = g.white === p.id ? g.black : g.white;
    if (other && (await query("SELECT 1 FROM blocks WHERE (owner=$1 AND other=$2) OR (owner=$2 AND other=$1)", [p.id, other])).length) return res.json([]);
    const rows = await query("SELECT m.id,m.body,m.created,m.sender,p.name FROM game_messages m JOIN players p ON p.id=m.sender WHERE m.game=$1 ORDER BY m.created DESC,m.id DESC LIMIT 100", [g.id]);
    res.json(rows.reverse().map(m => ({id:m.id,body:m.body,created:m.created,name:m.name,mine:m.sender===p.id})));
  });
  app.post(base + "/games/:id/messages", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const body = z.string().trim().min(1).max(280).refine(v => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)).parse(req.body.body);
    const g = await transaction(async q => {
      const gameRow = await game(q, uuid.parse(req.params.id), true);
      member(gameRow, p.id);
      if (gameRow.data.mode === "bot" || gameRow.data.status === "cancelled") fail(400, "Chat unavailable.");
      const other = gameRow.white === p.id ? gameRow.black : gameRow.white;
      if (!other) fail(409, "Wait for your opponent to join.");
      if ((await q("SELECT 1 FROM blocks WHERE (owner=$1 AND other=$2) OR (owner=$2 AND other=$1)", [p.id, other])).length) fail(403, "Chat unavailable.");
      const [count] = await q("SELECT count(*) AS total FROM game_messages WHERE sender=$1 AND created>now()-interval '10 seconds'", [p.id]);
      if (Number(count.total) >= 5) fail(429, "Please wait before sending another message.");
      await q("INSERT INTO game_messages(id,game,sender,body) VALUES ($1,$2,$3,$4)", [randomUUID(),gameRow.id,p.id,body]);
      return gameRow;
    });
    for (const id of [g.white,g.black]) if(id) io.to(id).emit("chat:changed",{id:g.id});
    res.status(201).json({ok:true});
  });
  async function act(id: string, player: string, raw: unknown) {
    const c = command.parse(raw);
    const received = Date.now();
    const g = await transaction(async (q) => {
      const g = await game(q, id, true),
        side = member(g, player),
        s: State = g.data;
      const previous = s.moves.find((m) => m.command === c.command);
      if (previous) {
        if (
          previous.side !== side ||
          previous.uci !== c.uci ||
          c.action !== "move"
        )
          fail(409, "Command already used.");
        return g;
      }
      if (s.status === "active" && timeout(s, received)) {
        await save(q, g);
        return g;
      }
      if (c.version !== s.version)
        fail(409, "Position changed. Please try again.");
      if (c.action === "cancel" && s.status === "waiting") {
        s.status = "cancelled";
        await q("DELETE FROM rooms WHERE game=$1", [id]);
      } else {
        if (s.status !== "active") fail(409, "Game is not active.");
        // A move is validated by applyMove; avoid replaying the entire game twice.
        const chess = c.action === "move" ? null : reconstruct(s);
        function close(result: string, reason: string) {
          if (s.preset !== "untimed") {
            const turn = chess!.turn();
            s.remaining[turn] = Math.max(
              0,
              s.remaining[turn] - Math.max(0, received - s.since),
            );
          }
          finish(s, result, reason);
        }
        switch (c.action) {
          case "move":
            if ((s.moves.length % 2 ? "b" : "w") !== side) fail(409, "Wait for your turn.");
            try {
              applyMove(s, c.uci!, c.command, received);
            } catch {
              fail(400, "Illegal move.");
            }
            break;
          case "resign":
            close(victory(side === "w" ? "b" : "w"), "Resignation");
            break;
          case "offer":
            if (s.mode === "bot")
              fail(400, "Draw offers require a human opponent.");
            s.offer = side;
            break;
          case "accept":
            if (!s.offer || s.offer === side)
              fail(409, "No opponent draw offer.");
            close("1/2-1/2", "Draw agreed");
            break;
          case "claim":
            if (
              chess!.turn() !== side ||
              (!chess!.isThreefoldRepetition() &&
                Number(chess!.fen().split(" ")[4]) < 100)
            )
              fail(409, "No draw claim available.");
            close("1/2-1/2", "Draw claimed");
            break;
          case "retry":
            if (!s.engineError) fail(409, "Engine is already running.");
            s.engineError = false;
            break;
          default:
            fail(409, "Action unavailable.");
        }
      }
      await save(q, g);
      return g;
    });
    activity(g);
    return { version: g.data.version };
  }
  io.on("connection", (socket) => {
    socket.join(socket.data.player);
    let count = 0,
      start = Date.now();
    socket.use((_packet, next) => {
      if (Date.now() - start >= 10000) {
        start = Date.now();
        count = 0;
      }
      if (++count > 60) {
        socket.disconnect(true);
        return;
      }
      next();
    });
    socket.on("game:command", async (raw, ack) => {
      if (typeof ack !== "function") return;
      try {
        const p = await actor(socket.request.headers.cookie);
        ack(await act(uuid.parse(raw.id), p.id, raw));
      } catch {
        ack({ error: "Command rejected. Refresh the position." });
      }
    });
  });
  app.post(base + "/bot/games", async (req, res) => {
    const p = await actor(req.headers.cookie),
      o = options.parse(req.body);
    const white = o.side === "w" || (o.side === "random" && randomInt(2) === 0);
    res.json({
      id: await insert(query, white ? p.id : null, white ? null : p.id, {
        ...initial("bot", o.preset, false, o.difficulty),
        coaching: o.coaching,
      }),
    });
  });
  app.post(base + "/rooms", async (req, res) => {
    const p = await actor(req.headers.cookie),
      o = options.parse(req.body),
      code = randomBytes(12).toString("hex");
    const id = await transaction(async (q) => {
      const id = await insert(
        q,
        p.id,
        null,
        initial("friend", o.preset, false, 0, true),
      );
      await q("INSERT INTO rooms VALUES ($1,$2,now()+interval '30 minutes')", [
        digest(code),
        id,
      ]);
      return id;
    });
    res.json({ id, code });
  });
  app.post(base + "/rooms/join", async (req, res) => {
    const p = await actor(req.headers.cookie),
      code = z
        .string()
        .regex(/^[0-9a-f]{24}$/)
        .parse(req.body.code);
    const g = await transaction(async (q) => {
      const [r] = await q(
        "SELECT game FROM rooms WHERE code=$1 AND expires>now() FOR UPDATE",
        [digest(code)],
      );
      if (!r) fail(404, "Invite expired or already used.");
      const g = await game(q, r.game, true);
      if (g.white === p.id || g.data.status !== "waiting")
        fail(409, "Invite requires a different player.");
      if (
        (
          await q(
            "SELECT 1 FROM blocks WHERE (owner=$1 AND other=$2) OR (owner=$2 AND other=$1)",
            [g.white, p.id],
          )
        ).length
      )
        fail(403, "Room unavailable.");
      g.black = p.id;
      g.data.status = "active";
      g.data.since = Date.now();
      await q("UPDATE games SET black=$2 WHERE id=$1", [g.id, p.id]);
      await q("DELETE FROM rooms WHERE game=$1", [g.id]);
      await save(q, g);
      return g;
    });
    activity(g);
    res.json({ id: g.id });
  });
  app.post(base + "/queue", async (req, res) => {
    const p = await actor(req.headers.cookie),
      o = options.parse(req.body);
    if (o.rated && (!p.handle || o.preset === "untimed"))
      fail(400, "Rated games require an account and a clock.");
    const id = await transaction(async (q) => {
      await q("LOCK TABLE queue IN EXCLUSIVE MODE");
      const [prior] = await q(
        "SELECT id FROM games WHERE (white=$1 OR black=$1) AND (data->>'mode'='random' OR data->>'matchedFromQueue'='true') AND data->>'status'='active' ORDER BY updated DESC LIMIT 1",
        [p.id],
      );
      if (prior) return prior.id;
      const [other] = await q(
        "SELECT player FROM queue JOIN players ON players.id=queue.player WHERE (NOT $3 OR abs(players.rating-$4) <= 200 + EXTRACT(EPOCH FROM now()-since)*3) AND player<>$1 AND preset=$2 AND rated=$3 AND last_seen >= now()-interval '60 seconds' AND NOT EXISTS (SELECT 1 FROM blocks WHERE (owner=$1 AND other=queue.player) OR (owner=queue.player AND other=$1)) ORDER BY since LIMIT 1",
        [p.id, o.preset, o.rated, p.rating],
      );
      if (!other) {
        await q(
          "INSERT INTO queue(player,preset,rated) VALUES ($1,$2,$3) ON CONFLICT(player) DO UPDATE SET preset=excluded.preset,rated=excluded.rated,since=CASE WHEN queue.preset=excluded.preset AND queue.rated=excluded.rated THEN queue.since ELSE now() END,last_seen=now()",
          [p.id, o.preset, o.rated],
        );
        return null;
      }
      await q("DELETE FROM queue WHERE player IN ($1,$2)", [
        p.id,
        other.player,
      ]);
      const white = randomInt(2) ? p.id : other.player;
      return insert(
        q,
        white,
        white === p.id ? other.player : p.id,
        initial("random", o.preset, o.rated, 0),
      );
    });
    if (id) activity(await game(query, id));
    res.json({ id });
  });
  app.get(base + "/queue", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const result = await transaction(async q => {
      await q("LOCK TABLE queue IN EXCLUSIVE MODE");
      const [queued] = await q("UPDATE queue SET last_seen=now() WHERE player=$1 AND last_seen >= now()-interval '60 seconds' RETURNING preset,rated,since <= now()-interval '5 seconds' AS fallback_ready", [p.id]);
      const [active] = await q("SELECT id FROM games WHERE (white=$1 OR black=$1) AND (data->>'mode'='random' OR data->>'matchedFromQueue'='true') AND data->>'status'='active' ORDER BY updated DESC LIMIT 1", [p.id]);
      if (active) return { id: active.id, waiting: false };
      if (queued && !queued.rated && queued.fallback_ready) {
        await q("DELETE FROM queue WHERE player=$1", [p.id]);
        const white = randomInt(2) === 0;
        const state = { ...initial("bot", queued.preset, false, 1), botName: botNames[randomInt(botNames.length)], matchedFromQueue: true };
        return { id: await insert(q, white ? p.id : null, white ? null : p.id, state), waiting: false };
      }
      return queued ? { id: null, waiting: true, preset: queued.preset, rated: queued.rated } : { id: null, waiting: false };
    });
    res.json(result);
  });
  app.delete(base + "/queue", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const id = await transaction(async q => {
      await q("LOCK TABLE queue IN EXCLUSIVE MODE");
      await q("DELETE FROM queue WHERE player=$1", [p.id]);
      const [active] = await q("SELECT id FROM games WHERE (white=$1 OR black=$1) AND (data->>'mode'='random' OR data->>'matchedFromQueue'='true') AND data->>'status'='active' ORDER BY updated DESC LIMIT 1", [p.id]);
      return active?.id || null;
    });
    res.json({ ok: true, id });
  });
  app.get(base + "/games", async (req, res) => {
    const p = await actor(req.headers.cookie);
    res.json(
      await query(
        "SELECT id,data->>'mode' AS mode,data->>'status' AS status,data->>'result' AS result,updated FROM games WHERE white=$1 OR black=$1 ORDER BY updated DESC LIMIT 100",
        [p.id],
      ),
    );
  });
  app.get(base + "/games/:id", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await game(query, uuid.parse(req.params.id)),
      side = member(g, p.id);
    const players = await query(
      "SELECT id,name,rating FROM players WHERE id IN ($1,$2)",
      [g.white, g.black],
    );
    res.json({
      ...g.data,
      rating: g.data.rated && g.data.status === "finished" ? (await query("SELECT rating_after AS rating, delta FROM rating_events WHERE player=$1 AND game=$2", [p.id, g.id]))[0] || null : null,
      id: g.id,
      side,
      serverTime: Date.now(),
      white: players.find((p) => p.id === g.white)?.name || (g.data.mode === "bot" ? "Computer" : "Waiting for player"),
      black:
        players.find((p) => p.id === g.black)?.name ||
        (g.data.mode === "bot" ? "Computer" : "Waiting for player"),
    });
  });
  app.get(base + "/games/:id/pgn", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await game(query, uuid.parse(req.params.id));
    member(g, p.id);
    res.attachment("bakchodchess.pgn").send(pgn(g.data));
  });
  app.post(base + "/games/:id/command", async (req, res) => {
    const p = await actor(req.headers.cookie);
    res.json(await act(uuid.parse(req.params.id), p.id, req.body));
  });
  app.get(base + "/leaderboard", async (_req, res) => {
    res.json(
      await query(
        "SELECT name,rating,played FROM players WHERE handle IS NOT NULL AND played>0 ORDER BY rating DESC,name LIMIT 100",
      ),
    );
  });
  let ticking = false,
    engineBusy = false,
    lastCleanup = 0;
  app.post(base + "/games/:id/hint", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await game(query, uuid.parse(req.params.id)),
      side = member(g, p.id),
      s: State = g.data;
    if (
      s.mode !== "bot" ||
      !s.coaching ||
      s.status !== "active" ||
      reconstruct(s).turn() !== side ||
      s.version !== req.body.version
    )
      fail(409, "Coaching is unavailable in this position.");
    if (engineBusy) fail(429, "The engine is busy. Try again shortly.");
    engineBusy = true;
    try {
      const uci = await bestMove({ ...s, difficulty: 2 }),
        current = await game(query, g.id);
      if (current.data.version !== s.version) fail(409, "Position changed.");
      res.json({ san: reconstruct(s).move(uci).san });
    } finally {
      engineBusy = false;
    }
  });
  app.post(base + "/games/:id/analysis", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await game(query, uuid.parse(req.params.id));
    member(g, p.id);
    const s: State = g.data;
    if (s.status !== "finished") fail(409, "Analysis opens after the game.");
    const ply = z
      .number()
      .int()
      .min(0)
      .max(s.moves.length - 1)
      .parse(req.body.ply);
    if (engineBusy) fail(429, "Engine busy. Try again shortly.");
    engineBusy = true;
    try {
      const before = { ...s, difficulty: 3, moves: s.moves.slice(0, ply) },
        after = { ...before, moves: s.moves.slice(0, ply + 1) };
      const board = reconstruct(before),
        best = await evaluate(before),
        actual = s.moves[ply];
      const bestSan = board.move(best.uci).san,
        played = reconstruct(after);
      const next = played.isCheckmate()
        ? { score: { unit: "mate", value: 0 }, depth: 0 }
        : played.isStalemate() || played.isInsufficientMaterial()
          ? { score: { unit: "cp", value: 0 }, depth: 0 }
          : await evaluate(after);
      const loss =
        best.score?.unit === "cp" && next.score?.unit === "cp"
          ? Math.max(0, best.score.value + next.score.value)
          : null;
      res.json({
        best: bestSan,
        actual: actual.san,
        depth: best.depth,
        loss,
        classification:
          actual.uci === best.uci
            ? "Engine choice"
            : loss === null
              ? "Mate or draw line"
              : best.depth < 8
                ? "Shallow estimate"
                : loss >= 250
                  ? "Blunder"
                  : loss >= 100
                    ? "Inaccuracy"
                    : "Comparable move",
      });
    } finally {
      engineBusy = false;
    }
  });
  async function bot(id: string, old: State) {
    let uci: string | undefined;
    try {
      uci = await bestMove(old);
    } catch {}
    const g = await transaction(async (q) => {
      const g = await game(q, id, true),
        s: State = g.data;
      if (s.version !== old.version || s.status !== "active") return null;
      if (!timeout(s, Date.now())) {
        try {
          if (!uci) throw Error();
          applyMove(s, uci, randomUUID(), Date.now());
          const last = s.moves.at(-1)!;
          if (
            !last.scenario &&
            s.status === "active" &&
            queenThreat(
              new Chess(last.fen),
              uci.slice(2, 4) as import("chess.js").Square,
            )
          )
            last.scenario = "bot_verified_queen_threat";
        } catch {
          s.engineError = true;
        }
      }
      await save(q, g);
      return g;
    });
    if (g) activity(g);
  }
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      if (Date.now() - lastCleanup > 60000) {
        await transaction(async (q) => {
          await q("DELETE FROM queue WHERE last_seen < now()-interval '60 seconds'");
          const rooms = await q(
            "DELETE FROM rooms WHERE expires<=now() RETURNING game",
          );
          for (const r of rooms) {
            const g = await game(q, r.game, true);
            if (g.data.status === "waiting") {
              g.data.status = "cancelled";
              await save(q, g);
            }
          }
        });
        lastCleanup = Date.now();
      }
      const rows = await query(
        "SELECT * FROM games WHERE deadline_ms <= $1 OR (data->>'status'='active' AND data->>'mode'='bot' AND data->>'engineError'='false' AND CASE WHEN jsonb_array_length(data->'moves')%2=0 THEN white IS NULL ELSE black IS NULL END) ORDER BY updated",
        [Date.now()],
      );
      for (const row of rows) {
        const s: State = row.data,
          turn = s.moves.length % 2 ? "b" : "w";
        if (timeout(structuredClone(s), Date.now())) {
          const changed = await transaction(async (q) => {
            const g = await game(q, row.id, true);
            if (!timeout(g.data, Date.now())) return null;
            await save(q, g);
            return g;
          });
          if (changed) activity(changed);
        } else if (
          s.mode === "bot" &&
          !s.engineError &&
          !engineBusy &&
          Date.now() >= s.since + 100 &&
          !(turn === "w" ? row.white : row.black)
        ) {
          engineBusy = true;
          void bot(row.id, s)
            .catch(() => console.error("Engine job failed"))
            .finally(() => {
              engineBusy = false;
            });
        }
      }
    } catch {
      console.error("Game scheduler unavailable");
    } finally {
      ticking = false;
    }
  }, 500).unref();
}
