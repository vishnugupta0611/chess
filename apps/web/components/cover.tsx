"use client";
import { Board } from "./board";
export function Cover() {
  return (
    <div className="cover">
      <div className="coverhead">
        <b>THE CLUB BOARD</b>
        <span>WHITE TO MOVE</span>
      </div>
      <Board
        disabled
        fen="r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7"
      />
      <div className="coverfoot">
        ITALIAN GAME <span>♞</span>
      </div>
    </div>
  );
}
