import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import type { Express } from "express";
import { actor, fail } from "./auth";
type Line = {
  id: string;
  scenario: string;
  tier: string;
  text: string;
  audioPath: string;
  cooldownMs: number;
  priority: number;
};
const lines: Line[] = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../../dialogues.json"), "utf8"),
).dialogues;
const ids = new Set<string>();
for (const l of lines) {
  if (
    !/^[a-z_]+\.(clean|light|full)\.\d{2}$/.test(l.id) ||
    !l.id.startsWith(l.scenario + "." + l.tier + ".") ||
    ids.has(l.id) ||
    !l.text.trim() ||
    !["clean", "light", "full"].includes(l.tier) ||
    l.audioPath !== "voice/" + l.id + ".mp3"
  )
    throw Error("Invalid dialogue entry");
  ids.add(l.id);
}
const last = new Map<string, string>();
export function contentRoutes(app: Express) {
  app.get("/api/v1/commentary/:scenario", async (req, res) => {
    const p = await actor(req.headers.cookie),
      pref = p.preferences;
    const tier =
      pref.tone === "full" && !pref.adult ? "clean" : pref.tone || "clean";
    const pool = lines.filter(
      (l) => l.scenario === req.params.scenario && l.tier === tier,
    );
    if (!pool.length) fail(404, "Commentary unavailable.");
    const key = p.id + ":" + req.params.scenario,
      choices = pool.filter((l) => l.id !== last.get(key));
    const l = choices[Math.floor(Math.random() * choices.length)] || pool[0];
    last.set(key, l.id);
    const audio = existsSync(
      path.resolve(__dirname, "../../web/public", l.audioPath),
    )
      ? "/" + l.audioPath
      : null;
    if (last.size > 10000) last.delete(last.keys().next().value!);
    res.json({ text: l.text, id: l.id, audio, cooldownMs: l.cooldownMs });
  });
}
