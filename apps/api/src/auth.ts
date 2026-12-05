import type { Express, Request, Response } from "express";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
import { query, transaction, type Query } from "./db";

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new Problem(status, message);
};
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
function token(cookie = "") {
  return (
    /(?:^|;\s*)chess_session=([a-f0-9]{64})(?:;|$)/.exec(cookie)?.[1] || ""
  );
}
export async function actor(cookie?: string) {
  const [player] = await query(
    "SELECT p.id,p.name,p.handle,p.rating,p.played,p.preferences FROM sessions s JOIN players p ON p.id=s.player WHERE s.token=$1 AND s.expires>now()",
    [digest(token(cookie))],
  );
  return player || fail(401, "Sign in or start as a guest.");
}
async function session(q: Query, id: string, old: string) {
  const value = randomBytes(32).toString("hex");
  await q("DELETE FROM sessions WHERE token=$1", [digest(old)]);
  await q("INSERT INTO sessions VALUES ($1,$2,now()+interval '30 days')", [
    digest(value),
    id,
  ]);
  return value;
}
function cookie(res: Response, value: string) {
  res.cookie("chess_session", value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 2592000000,
  });
}
const credentials = z.object({
  username: z.string().regex(/^[a-zA-Z0-9_]{3,24}$/),
  password: z.string().min(15).max(256),
});
export function authRoutes(app: Express) {
  const base = "/api/v1/auth/";
  app.get(base + "me", async (req, res) => {
    res.json(await actor(req.headers.cookie));
  });
  app.post(base + "guest", async (req, res) => {
    if (token(req.headers.cookie)) {
      try {
        res.json(await actor(req.headers.cookie));
        return;
      } catch (e) {
        if (!(e instanceof Problem && e.status === 401)) throw e;
      }
    }
    const id = randomUUID(),
      name = "ChaiKnight_" + randomBytes(4).toString("hex");
    const value = await transaction(async (q) => {
      await q("INSERT INTO players(id,name) VALUES ($1,$2)", [id, name]);
      return session(q, id, "");
    });
    cookie(res, value);
    res.json({ id, name, handle: null, preferences: {}, sessionToken: value });
  });
  app.post([base + "register", base + "upgrade"], async (req, res) => {
    const { username, password } = credentials.parse(req.body),
      handle = username.toLowerCase();
    if (/^(admin|moderator|stockfish|support|system|bakchodchess)/.test(handle))
      fail(400, "Choose another username.");
    const prior = token(req.headers.cookie)
      ? await actor(req.headers.cookie)
      : null;
    if (prior?.handle) fail(409, "Already registered.");
    const id = prior?.id || randomUUID(),
      encoded = await hash(password, {
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });
    const value = await transaction(async (q) => {
      if (prior) {
        const updated = await q(
          "UPDATE players SET name=$2,handle=$3,password=$4 WHERE id=$1 AND handle IS NULL RETURNING id",
          [id, username, handle, encoded],
        );
        if (!updated.length) fail(409, "Account already upgraded.");
      } else
        await q(
          "INSERT INTO players(id,name,handle,password) VALUES ($1,$2,$3,$4)",
          [id, username, handle, encoded],
        );
      return session(q, id, token(req.headers.cookie));
    });
    cookie(res, value);
    res.json({ id, name: username, handle, sessionToken: value });
  });
  app.post(base + "login", async (req, res) => {
    const { username, password } = credentials.parse(req.body);
    const [p] = await query("SELECT id,password FROM players WHERE handle=$1", [
      username.toLowerCase(),
    ]);
    if (!p || !(await verify(p.password, password)))
      fail(401, "Invalid username or password.");
    const value = await transaction((q) => session(q, p.id, token(req.headers.cookie)));
    cookie(res, value);
    res.json({ id: p.id, sessionToken: value });
  });
  app.post(base + "logout", async (req, res) => {
    await query("DELETE FROM sessions WHERE token=$1", [
      digest(token(req.headers.cookie)),
    ]);
    res.clearCookie("chess_session", { path: "/" });
    res.json({ ok: true });
  });
  app.delete("/api/v1/account", async (req, res) => {
    const p = await actor(req.headers.cookie);
    await transaction(async (q) => {
      const ongoing = await q(
        "SELECT 1 FROM games WHERE (white=$1 OR black=$1) AND data->>'status' IN ('waiting','active') LIMIT 1",
        [p.id],
      );
      if (ongoing.length)
        fail(409, "Finish or cancel open games before deleting your account.");
      await q(
        "UPDATE players SET name='Deleted player',handle=NULL,password=NULL,email=NULL,preferences='{}' WHERE id=$1",
        [p.id],
      );
      await q("DELETE FROM sessions WHERE player=$1", [p.id]);
      await q("DELETE FROM account_tokens WHERE player=$1", [p.id]);
      await q("DELETE FROM shares WHERE owner=$1", [p.id]);
      await q("DELETE FROM queue WHERE player=$1", [p.id]);
      await q("DELETE FROM blocks WHERE owner=$1 OR other=$1", [p.id]);
    });
    res.clearCookie("chess_session", { path: "/" });
    res.json({ ok: true });
  });
  app.put("/api/v1/preferences", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const prefs = z
      .object({
        tone: z.enum(["clean", "light", "full"]).optional(),
        adult: z.boolean().optional(),
        captions: z.boolean().optional(),
        sound: z.boolean().optional(),
        voice: z.boolean().optional(),
        volume: z.number().min(0).max(1).optional(),
        skill: z.enum(["new", "learning", "casual", "pro"]).optional(),
        chapter: z.number().int().min(1).max(3).optional(),
      })
      .strict()
      .parse(req.body);
    if (prefs.tone === "full" && prefs.adult !== true)
      fail(400, "Confirm the adult setting first.");
    await query(
      "UPDATE players SET preferences=preferences || $2::jsonb WHERE id=$1",
      [p.id, JSON.stringify(prefs)],
    );
    res.json({ ok: true });
  });
}
