import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { State } from "./rules";

export type Evaluation = {
  uci: string;
  score: { unit: "cp" | "mate"; value: number } | null;
  depth: number;
};
export async function bestMove(s: State) {
  return (await evaluate(s)).uci;
}
export async function evaluate(s: State): Promise<Evaluation> {
  const native = process.env.ENGINE_PATH;
  let args: string[] = [];
  if (!native) {
    const root = path.dirname(require.resolve("stockfish/package.json"));
    const dir = ["src", "bin"]
      .map((folder) => path.join(root, folder))
      .find(existsSync);
    const file =
      dir &&
      readdirSync(dir).find(
        (f) => f.includes("lite") && f.includes("single") && f.endsWith(".js"),
      );
    if (!file || !dir) throw Error("Stockfish executable unavailable");
    args = [path.join(dir, file)];
  }
  return new Promise((resolve, reject) => {
    const child = spawn(native || process.execPath, args, {
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    });
    let score: Evaluation["score"] = null,
      depth = 0;
    const timer = setTimeout(() => done(new Error("Engine timed out")), 20000);
    function done(result: string | Error) {
      clearTimeout(timer);
      child.kill();
      typeof result === "string"
        ? resolve({ uci: result, score, depth })
        : reject(result);
    }
    child.on("error", done);
    child.stdin.on("error", done);
    child.on("exit", () => done(new Error("Engine stopped")));
    const send = (line: string) => child.stdin.write(line + "\n");
    createInterface({ input: child.stdout }).on("line", (line) => {
      if (line.startsWith("info depth ") && !line.includes("bound")) {
        const match = /depth (\d+).*?score (cp|mate) (-?\d+)/.exec(line);
        if (match) {
          depth = Number(match[1]);
          score = { unit: match[2] as "cp" | "mate", value: Number(match[3]) };
        }
      }
      if (line === "uciok") {
        send("setoption name Hash value 16");
        send(
          "setoption name Skill Level value " + [0, 5, 13, 20][s.difficulty],
        );
        send("isready");
      } else if (line === "readyok") {
        send("ucinewgame");
        send(
          "position startpos" +
            (s.moves.length
              ? " moves " + s.moves.map((m) => m.uci).join(" ")
              : ""),
        );
        send("go movetime " + [120, 300, 700, 1300][s.difficulty]);
      } else if (line.startsWith("bestmove ")) done(line.split(" ")[1]);
    });
    send("uci");
  });
}
