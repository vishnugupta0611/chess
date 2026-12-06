import { Chess, type Square } from "chess.js";
import { Piece } from "./piece";
import { useEffect, useMemo, useState } from "react";
const names: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
export function Board({
  fen,
  flipped = false,
  onMove,
  disabled = false,
  last = "",
  label = "Chessboard",
  theme = "walnut",
  pieces = "reference",
}: {
  fen?: string;
  flipped?: boolean;
  onMove?: (uci: string) => void;
  disabled?: boolean;
  last?: string;
  label?: string;
  theme?: string;
  pieces?: string;
}) {
  const chess = useMemo(() => new Chess(fen), [fen]),
    [selected, select] = useState<Square | null>(null),
    [promotion, promote] = useState(""),
    [focus, setFocus] = useState(0);
  useEffect(() => { select(null); promote(""); }, [fen]);
  let squares = chess
    .board()
    .flatMap((row, r) =>
      row.map((_, f) => ("abcdefgh"[f] + (8 - r)) as Square),
    );
  if (flipped) squares = squares.reverse();
  const moves = useMemo(() => selected ? chess.moves({ square: selected, verbose: true }) : [], [chess, selected]);
  function play(from: Square, to: Square) {
    const match = chess
      .moves({ square: from, verbose: true })
      .filter((m) => m.to === to);
    if (!match.length) return false;
    select(null);
    if (match[0].promotion) promote(from + to);
    else onMove?.(from + to);
    return true;
  }
  function choose(s: Square) {
    if (disabled || promotion) return;
    if (selected && play(selected, s)) return;
    select(selected !== s && chess.get(s)?.color === chess.turn() ? s : null);
  }
  return (
    <div className="boardwrap">
      <div className={`board board-theme-${theme} piece-set-${pieces}`} role="group" aria-label={label}>
        {squares.map((s, i) => {
          const p = chess.get(s),
            target = moves.some((m) => m.to === s);
          return (
            <button
              type="button"
              key={s}
              aria-label={
                s +
                " " +
                (p
                  ? (p.color === "w" ? "white " : "black ") + names[p.type]
                  : "empty") +
                (target ? ", legal destination" : "")
              }
              tabIndex={i === focus ? 0 : -1}
              aria-disabled={disabled}
              className={
                "square " +
                ((Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "pale") +
                (s === selected ? " selected" : "") +
                (target && p ? " capture-target" : "") +
                (last.includes(s) ? " last" : "") +
                (p?.type === "k" && p.color === chess.turn() && chess.isCheck()
                  ? " check"
                  : "")
              }
              onFocus={() => setFocus(i)}
              onKeyDown={(e) => {
                const d: Record<string, number> = {
                  ArrowUp: -8,
                  ArrowDown: 8,
                  ArrowLeft: -1,
                  ArrowRight: 1,
                };
                if (e.key === "Escape") select(null);
                if (e.key in d) {
                  e.preventDefault();
                  (
                    e.currentTarget.parentElement?.children[
                      Math.max(0, Math.min(63, i + d[e.key]))
                    ] as HTMLElement
                  )?.focus();
                }
              }}
              onClick={() => choose(s)}
              draggable={!disabled && p?.color === chess.turn()}
              onDragStart={(e) => { select(s); e.dataTransfer.setData("text/plain", s); }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = e.dataTransfer.getData("text/plain");
                if (
                  !disabled &&
                  /^[a-h][1-8]$/.test(from) &&
                  chess.get(from as Square)?.color === chess.turn()
                )
                  play(from as Square, s);
              }}
            >
              {i % 8 === 0 && <small className="rank">{s[1]}</small>}
              {i >= 56 && <small className="file">{s[0]}</small>}
              {p && (pieces === "reference" ? <img className="reference-piece" src={`/pieces/cburnett/${p.color}${p.type}.svg`} alt="" draggable={false}/> : pieces === "glyph" ? <span className={`chess-glyph chess-glyph-${p.color}`} aria-hidden="true">{({w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}} as const)[p.color][p.type]}</span> : <Piece kind={p.type} side={p.color} />)}
              {target && <i className={p ? "capture-ring" : "move-dot"} />}
            </button>
          );
        })}
      </div>
      {promotion && (
        <div className="promotion" role="dialog" aria-label="Choose promotion">
          <strong>Promote pawn</strong>
          {["q", "r", "b", "n"].map((t) => (
            <button
              autoFocus={t === "q"}
              key={t}
              onClick={() => {
                onMove?.(promotion + t);
                promote("");
              }}
            >
              {names[t]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
