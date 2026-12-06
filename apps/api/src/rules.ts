import { Chess } from "chess.js";

export const controls: Record<string, [number, number]> = {
  "1+0": [60, 0],
  "3+2": [180, 2],
  "5+0": [300, 0],
  "10+0": [600, 0],
  "15+10": [900, 10],
  untimed: [0, 0],
};
export type Side = "w" | "b";
export type Ply = {
  uci: string;
  san: string;
  fen: string;
  command: string;
  side: Side;
  scenario: string | null;
};
export type State = {
  coaching?: boolean;
  botName?: string;
  matchedFromQueue?: boolean;
  mode: "bot" | "friend" | "random";
  preset: string;
  rated: boolean;
  difficulty: number;
  status: "waiting" | "active" | "finished" | "cancelled";
  version: number;
  moves: Ply[];
  remaining: Record<Side, number>;
  since: number;
  result: string;
  reason: string;
  offer: Side | null;
  engineError: boolean;
};
export function initial(
  mode: State["mode"],
  preset: string,
  rated: boolean,
  difficulty: number,
  waiting = false,
): State {
  const ms = controls[preset][0] * 1000;
  return {
    mode,
    preset,
    rated,
    difficulty,
    status: waiting ? "waiting" : "active",
    version: 0,
    moves: [],
    remaining: { w: ms, b: ms },
    since: Date.now(),
    result: "*",
    reason: "",
    offer: null,
    engineError: false,
  };
}
export function reconstruct(s: State) {
  const chess = new Chess();
  for (const move of s.moves) chess.move(move.uci);
  return chess;
}
export function finish(s: State, result: string, reason: string) {
  s.status = "finished";
  s.result = result;
  s.reason = reason;
  s.offer = null;
}
export function victory(side: Side) {
  return side === "w" ? "1-0" : "0-1";
}
export function timeout(s: State, now: number) {
  const turn = s.moves.length % 2 ? "b" : "w";
  if (
    s.status !== "active" ||
    s.preset === "untimed" ||
    now < s.since + s.remaining[turn]
  )
    return false;
  s.remaining[turn] = 0;
  const other = turn === "w" ? "b" : "w";
  const pieces = reconstruct(s)
    .board()
    .flat()
    .filter((p) => p?.color === other);
  finish(s, pieces.length === 1 ? "1/2-1/2" : victory(other), "Time expired");
  return true;
}
export function repetitions(chess: Chess) {
  const key = (fen: string) => fen.split(" ").slice(0, 4).join(" ");
  const current = key(chess.fen());
  const history = chess.history({ verbose: true });
  return (
    history.filter((m) => key(m.after) === current).length +
    Number(!history.length || key(history[0].before) === current)
  );
}
export function applyMove(s: State, uci: string, command: string, now: number) {
  const chess = reconstruct(s);
  const side = chess.turn();
  const move = chess.move(uci);
  if (move.lan !== uci) throw Error("Expected an exact coordinate move");
  const scenario = move.isPromotion()
    ? "player_promotion"
    : chess.isCheck()
      ? "player_check"
      : move.isKingsideCastle() || move.isQueensideCastle()
        ? "player_castles"
        : move.isCapture() || move.isEnPassant()
          ? "player_capture"
          : null;
  s.moves.push({
    uci,
    san: move.san,
    fen: chess.fen(),
    command,
    side,
    scenario,
  });
  if (s.preset !== "untimed")
    s.remaining[side] +=
      controls[s.preset][1] * 1000 - Math.max(0, now - s.since);
  s.since = now;
  s.offer = null;
  s.engineError = false;
  if (chess.isCheckmate()) finish(s, victory(side), "Checkmate");
  else if (chess.isStalemate()) finish(s, "1/2-1/2", "Stalemate");
  else if (chess.isInsufficientMaterial())
    finish(s, "1/2-1/2", "Insufficient material");
  else if (Number(chess.fen().split(" ")[4]) >= 150)
    finish(s, "1/2-1/2", "75-move rule");
  else if (chess.isThreefoldRepetition() && repetitions(chess) >= 5)
    finish(s, "1/2-1/2", "Fivefold repetition");
}
export function pgn(s: State) {
  const chess = reconstruct(s);
  chess.header("Event", "BakchodChess", "Result", s.result);
  return chess.pgn();
}
