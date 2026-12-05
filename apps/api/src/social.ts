import type { Express } from "express";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { actor, digest, fail } from "./auth";
import { query, transaction, type Query } from "./db";
import { initial, type State } from "./rules";
const uuid = z.string().uuid();
async function owned(q: Query, id: string, owner: string, lock = false) {
  const [g] = await q(
    "SELECT * FROM games WHERE id=$1 AND (white=$2 OR black=$2)" +
      (lock ? " FOR UPDATE" : ""),
    [uuid.parse(id), owner],
  );
  return g || fail(404, "Game unavailable.");
}
export function socialRoutes(
  app: Express,
  notify: (id: string, g: string) => void,
) {
  app.post("/api/v1/games/:id/rematch", async (req, res) => {
    const p = await actor(req.headers.cookie),
      id = uuid.parse(req.params.id);
    const match = await transaction(async (q) => {
      const g = await owned(q, id, p.id, true),
        s = g.data as State & { rematchBy?: string; rematchId?: string };
      if (s.status !== "finished") fail(409, "Finish the current game first.");
      if (s.rematchId) return { id: s.rematchId, other: null };
      const other = g.white === p.id ? g.black : g.white;
      if (
        other &&
        (
          await q(
            "SELECT 1 FROM blocks WHERE (owner=$1 AND other=$2) OR (other=$1 AND owner=$2)",
            [p.id, other],
          )
        ).length
      )
        fail(403, "Rematch unavailable.");
      if (other && (!s.rematchBy || s.rematchBy === p.id)) {
        s.rematchBy = p.id;
        await q("UPDATE games SET data=$2 WHERE id=$1", [
          id,
          JSON.stringify(s),
        ]);
        return { id: null, other };
      }
      const next = randomUUID();
      await q("INSERT INTO games(id,white,black,data) VALUES ($1,$2,$3,$4)", [
        next,
        g.black,
        g.white,
        JSON.stringify(initial(s.mode, s.preset, s.rated, s.difficulty)),
      ]);
      s.rematchId = next;
      await q("UPDATE games SET data=$2 WHERE id=$1", [id, JSON.stringify(s)]);
      return { id: next, other };
    });
    if (match.other) notify(match.other, id);
    res.json({ id: match.id });
  });
  app.post("/api/v1/games/:id/share", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await owned(query, uuid.parse(req.params.id), p.id);
    if (g.data.status !== "finished") fail(409, "Finish the game first.");
    const token = randomBytes(20).toString("hex");
    await query("INSERT INTO shares VALUES ($1,$2,$3)", [
      digest(token),
      g.id,
      p.id,
    ]);
    res.json({ token });
  });
  app.delete("/api/v1/games/:id/share", async (req, res) => {
    const p = await actor(req.headers.cookie);
    await query("DELETE FROM shares WHERE owner=$1 AND game=$2", [
      p.id,
      uuid.parse(req.params.id),
    ]);
    res.json({ ok: true });
  });
  app.get("/api/v1/shares/:token", async (req, res) => {
    const [g] = await query(
      "SELECT data FROM games JOIN shares ON games.id=shares.game WHERE token=$1",
      [
        digest(
          z
            .string()
            .regex(/^[a-f0-9]{40}$/)
            .parse(req.params.token),
        ),
      ],
    );
    if (!g) fail(404, "Shared result unavailable.");
    res.json({
      result: g.data.result,
      reason: g.data.reason,
      plies: g.data.moves.length,
      mode: g.data.mode,
    });
  });
  app.post("/api/v1/games/:id/report", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await owned(query, uuid.parse(req.params.id), p.id);
    await query(
      "INSERT INTO reports(id,owner,game,reason) VALUES ($1,$2,$3,$4)",
      [
        randomUUID(),
        p.id,
        g.id,
        z.enum(["conduct", "cheating", "technical"]).parse(req.body.reason),
      ],
    );
    res.json({ ok: true });
  });
  app.post("/api/v1/games/:id/block", async (req, res) => {
    const p = await actor(req.headers.cookie),
      g = await owned(query, uuid.parse(req.params.id), p.id);
    const other = g.white === p.id ? g.black : g.white;
    if (!other) fail(400, "No human opponent.");
    await query("INSERT INTO blocks VALUES ($1,$2) ON CONFLICT DO NOTHING", [
      p.id,
      other,
    ]);
    res.json({ ok: true });
  });
}
