import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { ZodError } from "zod";
import { actor, authRoutes, Problem } from "./auth";
import { migrate, query } from "./db";
import { recoveryRoutes } from "./recovery";
import { socialRoutes } from "./social";
import { contentRoutes } from "./content";
import { gameRoutes } from "./games";

const app = express(),
  server = createServer(app);
const allowed = new Set([process.env.APP_ORIGIN || "http://localhost:3100"]);
if (process.env.NODE_ENV !== "production") allowed.add("http://127.0.0.1:3100");
const io = new Server(server, {
  transports: ["websocket"],
  maxHttpBufferSize: 4096,
  allowRequest: (req, cb) => cb(null, allowed.has(req.headers.origin || "")),
});
io.use(async (socket, next) => {
  try {
    const value = socket.handshake.auth?.token;
    if (typeof value === "string" && /^[a-f0-9]{64}$/.test(value)) socket.request.headers.cookie = `chess_session=${value}`;
    socket.data.player = (await actor(socket.request.headers.cookie)).id;
    next();
  } catch {
    next(new Error("Session required"));
  }
});
app.disable("x-powered-by");
app.use(express.json({ limit: "8kb" }));
app.use((req, _res, next) => {
  const value = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || "")?.[1];
  if (value) req.headers.cookie = `chess_session=${value}`;
  next();
});
const limits = new Map<string, { count: number; end: number }>();
setInterval(() => {
  for (const [k, v] of limits) if (v.end <= Date.now()) limits.delete(k);
}, 60000).unref();
app.use((req, res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    if (!allowed.has(req.headers.origin || "")) {
      res.status(403).json({ error: "Unknown request origin." });
      return;
    }
    const auth = req.path.startsWith("/api/v1/auth/"),
      key = req.ip + String(auth);
    const window = limits.get(key);
    if (!window || window.end <= Date.now())
      limits.set(key, { count: 1, end: Date.now() + 60000 });
    else if (++window.count > (auth ? 30 : 240)) {
      res.status(429).json({ error: "Please try again shortly." });
      return;
    }
  }
  res.setHeader("Cache-Control", "no-store");
  next();
});
const visitors = new Map<string, number>();
app.post("/api/v1/presence", async (req, res) => {
  const id = req.body?.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({error:"Invalid presence id"}); return; }
  const now = Date.now();
  for (const [key, last] of visitors) if (now-last > 90000) visitors.delete(key);
  visitors.set(id, now);
  const [row] = await query("SELECT count(DISTINCT player) AS total FROM (SELECT white AS player FROM games WHERE data->>'status'='active' UNION ALL SELECT black FROM games WHERE data->>'status'='active') AS active_players WHERE player IS NOT NULL");
  res.json({online:visitors.size,playing:Number(row.total)});
});
app.get("/health/live", (_req, res) => res.json({ status: "ok" }));
app.get("/health/ready", async (_req, res) => {
  await query("SELECT 1");
  res.json({ status: "ready" });
});
recoveryRoutes(app);
socialRoutes(app, (player, id) => io.to(player).emit("game:changed", { id }));
contentRoutes(app);
authRoutes(app);
gameRoutes(app, io);
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const status =
      err instanceof Problem
        ? err.status
        : err instanceof ZodError
          ? 400
          : err.code === "23505"
            ? 409
            : err.status || 500;
    if (status === 500) console.error("Request failed", err.name, err.code);
    res.status(status).json({
      error:
        err instanceof Problem
          ? err.message
          : status === 409
            ? "Name already in use."
            : status === 400
              ? "Check the submitted values."
              : "Request failed.",
    });
  },
);
migrate()
  .then(() =>
    server.listen(Number(process.env.PORT || 4100), "127.0.0.1", () =>
      console.log("Chess API ready"),
    ),
  )
  .catch((e) => {
    console.error("Database startup failed", e.message);
    process.exitCode = 1;
  });
