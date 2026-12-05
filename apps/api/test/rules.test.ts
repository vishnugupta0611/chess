import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { initial, applyMove, timeout, reconstruct, pgn } from "../src/rules";
test("opening perft reference", () => {
  const c = new Chess();
  assert.deepEqual(
    [1, 2, 3].map((n) => c.perft(n)),
    [20, 400, 8902],
  );
});
test("mate and PGN survive reconstruction", () => {
  const s = initial("friend", "untimed", false, 0);
  for (const u of ["f2f3", "e7e5", "g2g4", "d8h4"]) applyMove(s, u, u, 0);
  assert.equal(s.result, "0-1");
  assert.equal(reconstruct(s).isCheckmate(), true);
  assert.match(pgn(s), /Qh4# 0-1/);
});
test("threefold is claimable while fivefold terminates", () => {
  const s = initial("friend", "untimed", false, 0);
  for (let i = 0; i < 4; i++) {
    for (const u of ["g1f3", "g8f6", "f3g1", "f6g8"]) applyMove(s, u, u, 0);
    assert.equal(s.status, i === 3 ? "finished" : "active");
  }
  assert.equal(s.reason, "Fivefold repetition");
});
test("increment applied after legal move and exact deadline flags", () => {
  const s = initial("random", "3+2", false, 0);
  const start = s.since;
  applyMove(s, "e2e4", "1", start + 3000);
  assert.equal(s.remaining.w, 179000);
  assert.equal(timeout(s, start + 182999), false);
  assert.equal(timeout(s, start + 183000), true);
  assert.equal(s.result, "1-0");
});
test("illegal move leaves state unchanged", () => {
  const s = initial("friend", "untimed", false, 0),
    old = structuredClone(s);
  assert.throws(() => applyMove(s, "e2e5", "1", Date.now()));
  assert.deepEqual(s, old);
});
