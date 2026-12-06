import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { evaluate, shutdownEngine } from "../src/engine";
import { initial, applyMove } from "../src/rules";
import { randomUUID } from "node:crypto";

test("reused engine returns legal moves for consecutive and queued positions", async () => {
  try {
    const first = initial("bot", "untimed", false, 0);
    const second = initial("bot", "untimed", false, 1);
    applyMove(second, "e2e4", randomUUID(), Date.now());
    const [a, b] = await Promise.all([evaluate(first), evaluate(second)]);
    assert.ok(new Chess().move(a.uci));
    const board = new Chess(); board.move("e2e4");
    assert.ok(board.move(b.uci));
    assert.ok(new Chess().move((await evaluate(first)).uci));
  } finally { shutdownEngine(); }
});

test("engine startup failure rejects queued work and a later request can recover", async () => {
  const previous = process.env.ENGINE_PATH;
  try {
    process.env.ENGINE_PATH = "/nonexistent/chess-engine";
    const state = initial("bot", "untimed", false, 0);
    const results = await Promise.allSettled([evaluate(state), evaluate(state)]);
    assert.ok(results.every(result => result.status === "rejected"));
    if (previous === undefined) delete process.env.ENGINE_PATH; else process.env.ENGINE_PATH = previous;
    assert.ok(new Chess().move((await evaluate(state)).uci));
  } finally {
    if (previous === undefined) delete process.env.ENGINE_PATH; else process.env.ENGINE_PATH = previous;
    shutdownEngine();
  }
});
