import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
const dir = await mkdtemp(path.join(os.tmpdir(), "bakchodchess-smoke-"));
const port = Number(process.env.SMOKE_PORT || 17419),
  base = "http://127.0.0.1:" + port;
import { mailCatcher } from "./mail-catcher.mjs";
const mail = await mailCatcher();
let server;
async function boot() {
  server = spawn(process.execPath, ["apps/api/dist/index.js"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: "",
      SMTP_URL: mail.url,
      MAIL_FROM: "chess@localhost.test",
      APP_ORIGIN: "http://localhost:3100",
      CHESS_DATA: dir,
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let logs = "";
  server.stdout.on("data", (v) => (logs += v));
  server.stderr.on("data", (v) => (logs += v));
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error(logs);
    if (
      await fetch(base + "/health/ready")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await sleep(200);
  }
  throw Error("API did not start: " + logs);
}
async function stop() {
  if (server?.exitCode === null) {
    const closed = once(server, "exit");
    server.kill();
    await closed;
  }
}
async function call(route, body, cookie = "", status = 200) {
  const r = await fetch(base + "/api/v1/" + route, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Origin: "http://localhost:3100",
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  assert.equal(r.status, status, route + " " + JSON.stringify(data));
  return { ...data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
}
try {
  await boot();
  const a = await call("auth/guest", {}),
    b = await call("auth/guest", {}),
    c = await call("auth/guest", {});
  const room = await call("rooms", { preset: "untimed" }, a.cookie);
  await call("rooms/join", { code: room.code }, b.cookie);
  await call("rooms/join", { code: room.code }, c.cookie, 404);
  const route = "games/" + room.id;
  await call(route, undefined, c.cookie, 404);
  await call(route + "/messages", {body:"Hello, dost!"}, a.cookie, 201);
  const received = await call(route + "/messages", undefined, b.cookie);
  assert.equal(received[0].body, "Hello, dost!");
  assert.equal(received[0].mine, false);
  await call(route + "/messages", undefined, c.cookie, 404);
  await call(route + "/messages", {body:"x".repeat(281)}, a.cookie, 400);
  const move = (uci, version) => ({
    action: "move",
    command: randomUUID(),
    uci,
    version,
  });
  const first = move("f2f3", 1);
  await call(route + "/command", first, b.cookie, 409);
  await Promise.all([
    call(route + "/command", first, a.cookie),
    call(route + "/command", first, a.cookie),
  ]);
  await call(route + "/command", move("e7e5", 1), b.cookie, 409);
  await call(route + "/command", move("e7e5", 2), b.cookie);
  await call(route + "/command", move("g2g4", 3), a.cookie);
  await call(route + "/command", move("d8h4", 4), b.cookie);
  const result = await call(route, undefined, a.cookie);
  assert.equal(result.result, "0-1");
  assert.equal(result.moves.length, 4);
  const share = await call(route + "/share", {}, a.cookie);
  assert.equal((await call("shares/" + share.token)).result, "0-1");
  const upgraded = await call(
    "auth/upgrade",
    { username: "KnightSmoke", password: "chess smoke test passphrase" },
    a.cookie,
  );
  assert.equal(upgraded.id, a.id);
  await call("auth/me", undefined, a.cookie, 401);
  await stop();
  await boot();
  assert.equal((await call(route, undefined, upgraded.cookie)).moves.length, 4);
  await call(
    "auth/email/request",
    { email: "knight@localhost.test" },
    upgraded.cookie,
  );
  const verification = await mail.token();
  await call("auth/email/verify", { token: verification }, upgraded.cookie);
  await call(
    "auth/email/verify",
    { token: verification },
    upgraded.cookie,
    400,
  );
  await call("auth/password/forgot", { email: "knight@localhost.test" });
  const reset = await mail.token(),
    newPassword = "a stronger smoke test password";
  await call("auth/password/reset", { token: reset, password: newPassword });
  await call(
    "auth/password/reset",
    { token: reset, password: newPassword },
    "",
    400,
  );
  await call("auth/me", undefined, upgraded.cookie, 401);
  const account = await call("auth/login", {
    username: "KnightSmoke",
    password: newPassword,
  });
  const other = await call(
    "auth/upgrade",
    { username: "SecondKnight", password: newPassword },
    c.cookie,
  );
  const opts = { preset: "5+0", rated: true };
  assert.equal((await call("queue", opts, account.cookie)).id, null);
  const paired = await call("queue", opts, other.cookie);
  assert.ok(paired.id);
  await call("games/" + paired.id + "/hint", { version: 0 }, other.cookie, 409);
  await call(
    "games/" + paired.id + "/command",
    { action: "resign", version: 0, command: randomUUID() },
    other.cookie,
  );
  assert.equal((await call("auth/me", undefined, account.cookie)).rating, 1216);
  assert.equal(
    (await call("games/" + paired.id + "/rematch", {}, account.cookie)).id,
    null,
  );
  const rematch = await call(
    "games/" + paired.id + "/rematch",
    {},
    other.cookie,
  );
  assert.ok(rematch.id);
  const firstRating = (await call("games/" + paired.id, undefined, account.cookie)).rating;
  assert.deepEqual(firstRating, { rating: 1216, delta: 16 });
  await call("games/" + rematch.id + "/command", { action: "resign", version: 0, command: randomUUID() }, account.cookie);
  assert.notEqual((await call("auth/me", undefined, account.cookie)).rating, firstRating.rating);
  assert.deepEqual((await call("games/" + paired.id, undefined, account.cookie)).rating, firstRating, "older result must retain its original rating");
  const analysis = await call(route + "/analysis", { ply: 3 }, account.cookie);
  assert.ok(analysis.best);
  assert.ok(analysis.depth > 0);
  const bot = await call(
    "bot/games",
    { side: "b", preset: "untimed", difficulty: 0 },
    b.cookie,
  );
  let reply;
  for (let i = 0; i < 100; i++) {
    reply = await call("games/" + bot.id, undefined, b.cookie);
    if (reply.moves.length || reply.engineError) break;
    await sleep(250);
  }
  assert.equal(
    reply.moves.length,
    1,
    "Stockfish must make a real opening move",
  );
  console.log(
    "PASS: guest sessions, room isolation, concurrent retry, stale version, mate, anonymous sharing, guest upgrade, restart recovery, verified email reset, session revocation, rated matchmaking, Elo, consensual rematch, postgame analysis, Stockfish.",
  );
} finally {
  await stop();
  mail.close();
  await rm(dir, { recursive: true, force: true });
}
