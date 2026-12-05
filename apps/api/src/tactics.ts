import { type Square, type Chess } from "chess.js";

// Only describe a threat when the piece that just moved now attacks a queen.
export function queenThreat(chess: Chess, from: Square) {
  const defender = chess.turn(),
    attacker = defender === "w" ? "b" : "w";
  const queen = chess
    .board()
    .flat()
    .find((p) => p?.type === "q" && p.color === defender);
  if (!queen || !chess.attackers(queen.square, attacker).includes(from))
    return false;
  // A pinned attacker cannot legally take the queen. Test the capture on a clone
  // with the attacker to move, clearing the previous side's en passant target.
  const fields = chess.fen().split(" ");
  fields[1] = attacker;
  fields[3] = "-";
  try {
    const clone = new (chess.constructor as typeof import("chess.js").Chess)(
      fields.join(" "),
    );
    return clone
      .moves({ square: from, verbose: true })
      .some((m) => m.to === queen.square && m.captured === "q");
  } catch {
    return false;
  }
}
