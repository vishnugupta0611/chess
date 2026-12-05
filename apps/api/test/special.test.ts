import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { queenThreat } from "../src/tactics";
test("castling through an attacked square is illegal", () => {
  const c = new Chess("4kr2/8/8/8/8/8/8/4K2R w K - 0 1");
  assert.throws(() => c.move("e1g1"));
});
test("pinned en passant cannot expose the king", () => {
  const c = new Chess("k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  assert.throws(() => c.move("e5d6"));
});
test("underpromotion survives PGN replay", () => {
  const c = new Chess("7k/P7/8/8/8/8/8/4K3 w - - 0 1");
  c.move("a7a8n");
  const replay = new Chess();
  replay.loadPgn(c.pgn());
  assert.equal(replay.get("a8")?.type, "n");
});
test("verified queen attack rejects a pinned rook", () => {
  assert.equal(
    queenThreat(new Chess("4k3/4r2Q/8/8/8/8/8/K3R3 w - - 0 1"), "e7"),
    false,
  );
  assert.equal(
    queenThreat(new Chess("k7/4r2Q/8/8/8/8/8/K7 w - - 0 1"), "e7"),
    true,
  );
});
