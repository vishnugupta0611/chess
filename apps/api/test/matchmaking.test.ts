import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";

test("matchmaking restores searches, pairs once, and handles cancellation races", async () => {
  const data = await mkdtemp(path.join(tmpdir(), "chess-match-test-"));
  const socket = createServer();
  await new Promise<void>(resolve => socket.listen(0, "127.0.0.1", resolve));
  const port = (socket.address() as {port: number}).port;
  await new Promise<void>(resolve => socket.close(() => resolve()));
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: process.cwd(), env: { ...process.env, CHESS_DATA: data, PORT: String(port), NODE_ENV: "test", DATABASE_URL: "" }, stdio: "ignore" });
  const base = `http://127.0.0.1:${port}`;
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + "/health/ready")).ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, "test server failed to start");
    async function call(route: string, cookie = "", method = "GET", body?: object) {
      const response = await fetch(base + "/api/v1/" + route, { method, headers: { origin: "http://localhost:3100", cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const result = await response.json();
      assert.ok(response.ok, JSON.stringify(result));
      return { result, cookie: response.headers.get("set-cookie")?.split(";")[0] || cookie };
    }
    const a = (await call("auth/guest", "", "POST", {})).cookie;
    const b = (await call("auth/guest", "", "POST", {})).cookie;
    const bearerGuest = await call("auth/guest", "", "POST", {});
    assert.match(bearerGuest.result.sessionToken, /^[a-f0-9]{64}$/);
    const bearerHeaders = { origin: "http://localhost:3100", authorization: `Bearer ${bearerGuest.result.sessionToken}` };
    assert.equal((await fetch(base + "/api/v1/auth/me", {headers: bearerHeaders})).status, 200);
    assert.equal((await fetch(base + "/api/v1/auth/logout", {method: "POST", headers: bearerHeaders})).status, 200);
    assert.equal((await fetch(base + "/api/v1/auth/me", {headers: bearerHeaders})).status, 401);
    assert.equal((await call("queue", a, "POST", {preset:"5+0"})).result.id, null);
    assert.equal((await call("queue", a)).result.waiting, true);
    const match = (await call("queue", b, "POST", {preset:"5+0"})).result.id;
    assert.ok(match);
    assert.equal((await call("queue", a)).result.id, match);
    assert.equal((await call("queue", a, "POST", {preset:"5+0"})).result.id, match);
    const { io } = createRequire(path.resolve("../web/package.json"))("socket.io-client");
    const connection = io(base, { transports: ["websocket"], extraHeaders: { origin: "http://localhost:3100", cookie: b }, reconnection: false });
    try {
      await new Promise<void>((resolve, reject) => { connection.once("connect", resolve); connection.once("connect_error", reject); });
      const event = new Promise<any>((resolve, reject) => { const timer = setTimeout(() => reject(new Error("Move notification timed out")), 5000); connection.once("game:changed", (v: unknown) => { clearTimeout(timer); resolve(v); }); });
      const player = (await call("games/" + match, a)).result;
      await call("games/" + match + "/command", player.side === "w" ? a : b, "POST", { action: "move", uci: "e2e4", version: 0, command: randomUUID() });
      const update = await event;
      assert.equal(update.id, match);
      assert.equal(update.state.moves[0].uci, "e2e4");
      assert.equal(update.state.version, update.version);
    } finally { connection.disconnect(); }
    const c = (await call("auth/guest", "", "POST", {})).cookie;
    const d = (await call("auth/guest", "", "POST", {})).cookie;
    await call("queue", c, "POST", {preset:"3+2"});
    const [cancel, pair] = await Promise.all([call("queue", c, "DELETE"), call("queue", d, "POST", {preset:"3+2"})]);
    if (pair.result.id) assert.equal(cancel.result.id, pair.result.id);
    else { assert.equal(cancel.result.id, null); assert.equal((await call("queue", d)).result.waiting, true); }
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = new Promise<void>(resolve => server.once("exit", () => resolve()));
      server.kill("SIGTERM");
      await exited;
    }
    await rm(data, { recursive: true, force: true });
  }
});
