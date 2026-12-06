import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { State } from "./rules";

export type Evaluation = { uci: string; score: { unit: "cp" | "mate"; value: number } | null; depth: number };
type Job = { state: State; resolve: (value: Evaluation) => void; reject: (error: Error) => void };
let child: ChildProcessWithoutNullStreams | null = null;
let ready = false;
let current: Job | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let score: Evaluation["score"] = null, depth = 0;
const jobs: Job[] = [];

function reset(error: Error) {
  const old = child;
  const starting = !ready;
  child = null; ready = false;
  if (timer) clearTimeout(timer);
  if (idleTimer) clearTimeout(idleTimer);
  timer = idleTimer = null;
  if (old && !old.killed) old.kill();
  const job = current || (starting ? jobs.shift() : undefined); current = null;
  job?.reject(error);
  if (jobs.length) queueMicrotask(runNext);
}
function send(line: string) { child!.stdin.write(line + "\n"); }
function startEngine() {
  const native = process.env.ENGINE_PATH;
  let args: string[] = [];
  if (!native) {
    const root = path.dirname(require.resolve("stockfish/package.json"));
    const dir = ["src", "bin"].map(folder => path.join(root, folder)).find(existsSync);
    const file = dir && readdirSync(dir).find(f => f.includes("lite") && f.includes("single") && f.endsWith(".js"));
    if (!file || !dir) throw new Error("Chess engine unavailable");
    args = [path.join(dir, file)];
  }
  const worker = spawn(native || process.execPath, args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  child = worker;
  timer = setTimeout(() => reset(new Error("Chess engine startup timed out")), 20000);
  worker.stderr.resume();
  worker.on("error", () => { if (child === worker) reset(new Error("Chess engine unavailable")); });
  worker.stdin.on("error", () => { if (child === worker) reset(new Error("Chess engine unavailable")); });
  worker.on("exit", () => { if (child === worker) reset(new Error("Chess engine stopped")); });
  createInterface({ input: worker.stdout }).on("line", line => {
    if (child !== worker) return;
    if (line === "uciok") { if (timer) clearTimeout(timer); timer = null; send("setoption name Hash value 16"); ready = true; runNext(); return; }
    if (!current) return;
    if (line.startsWith("info depth ") && !line.includes("bound")) {
      const match = /depth (\d+).*?score (cp|mate) (-?\d+)/.exec(line);
      if (match) { depth = Number(match[1]); score = { unit: match[2] as "cp" | "mate", value: Number(match[3]) }; }
    } else if (line === "readyok") {
      send("position startpos" + (current.state.moves.length ? " moves " + current.state.moves.map(m => m.uci).join(" ") : ""));
      send("go movetime " + [120, 300, 700, 1300][current.state.difficulty]);
    } else if (line.startsWith("bestmove ")) {
      if (timer) clearTimeout(timer); timer = null;
      const job = current; current = null;
      job.resolve({ uci: line.split(" ")[1], score, depth });
      runNext();
    }
  });
  send("uci");
}
function runNext() {
  if (current) return;
  if (idleTimer) clearTimeout(idleTimer); idleTimer = null;
  if (!jobs.length) {
    if (child && ready) { idleTimer = setTimeout(() => reset(new Error("Engine idle")), 60000); idleTimer.unref(); }
    return;
  }
  if (!child) {
    try { startEngine(); } catch (error) { jobs.shift()!.reject(error instanceof Error ? error : new Error("Chess engine unavailable")); queueMicrotask(runNext); return; }
  }
  if (!ready) return;
  current = jobs.shift()!; score = null; depth = 0;
  timer = setTimeout(() => reset(new Error("Chess engine timed out")), 20000);
  send("setoption name Skill Level value " + [0, 5, 13, 20][current.state.difficulty]);
  send("ucinewgame");
  send("isready");
}
export function evaluate(state: State): Promise<Evaluation> {
  return new Promise((resolve, reject) => { jobs.push({ state, resolve, reject }); runNext(); });
}
export async function bestMove(state: State) { return (await evaluate(state)).uci; }
export function shutdownEngine() { if (child) reset(new Error("Chess engine stopped")); }
