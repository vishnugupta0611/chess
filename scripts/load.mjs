import { spawn } from "node:child_process";
import { once } from "node:events";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const api = createRequire(path.resolve("apps/api/package.json")),
  { PGlite } = api("@electric-sql/pglite");
const dir = await mkdtemp(path.join(os.tmpdir(), "bakchodchess-load-")),
  origin = "http://localhost:3100",
  base = "http://127.0.0.1:17421",
  cookies = [];
let server;
async function start() {
  server = spawn(process.execPath, ["apps/api/dist/index.js"], {
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: "17421",
      DATABASE_URL: "",
      NODE_ENV: "test",
      CHESS_DATA: dir,
    },
  });
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error("API exited");
    if (
      await fetch(base + "/health/ready")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await sleep(200);
  }
  throw Error("API startup timeout");
}
async function stop() {
  if (server && server.exitCode === null && server.signalCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}
async function request(route, body, cookie) {
  const r = await fetch(base + "/api/v1/" + route, {
    method: "POST",
    headers: {
      Origin: origin,
      Cookie: "chess_session=" + cookie,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  assert.equal(r.status, 200, JSON.stringify(d));
  return d;
}
try {
  await start();
  await stop();
  const db = new PGlite(dir);
  await db.transaction(async (tx) => {
    for (let i = 0; i < 100; i++) {
      const id = randomUUID(),
        token = randomBytes(32).toString("hex");
      await tx.query("INSERT INTO players(id,name) VALUES ($1,$2)", [
        id,
        "LoadKnight" + i,
      ]);
      await tx.query(
        "INSERT INTO sessions VALUES ($1,$2,now()+interval '1 hour')",
        [createHash("sha256").update(token).digest("hex"), id],
      );
      cookies.push(token);
    }
  });
  await db.close();
  for (const count of [20, 50]) {
    await start();
    const rooms = await Promise.all(
      Array.from({ length: count }, (_, i) =>
        request("rooms", { preset: "5+0" }, cookies[2 * i]),
      ),
    );
    await Promise.all(
      rooms.map((r, i) =>
        request("rooms/join", { code: r.code }, cookies[2 * i + 1]),
      ),
    );
    const measurements = [];
    for (const [ply, uci] of ["e2e4", "e7e5"].entries()) {
      await Promise.all(
        rooms.map(async (r, i) => {
          const t = performance.now();
          await request(
            "games/" + r.id + "/command",
            { action: "move", uci, version: ply + 1, command: randomUUID() },
            cookies[2 * i + ply],
          );
          measurements.push(performance.now() - t);
        }),
      );
    }
    measurements.sort((a, b) => a - b);
    console.log(
      count +
        " simultaneous games, " +
        measurements.length +
        " accepted moves, HTTP round-trip p50 " +
        Math.round(measurements[Math.floor(measurements.length * 0.5)]) +
        " ms, p95 " +
        Math.round(measurements[Math.ceil(measurements.length * 0.95) - 1]) +
        " ms",
    );
    await stop();
  }
} finally {
  await stop();
  await rm(dir, { recursive: true, force: true });
}
