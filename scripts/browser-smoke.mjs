import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
const dir = await mkdtemp(path.join(os.tmpdir(), "bakchodchess-browser-")),
  children = [];
let browser;
async function service(args, env, url, marker) {
  const child = spawn(process.execPath, args, {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.push(child);
  let logs = "";
  child.stdout.on("data", (v) => (logs += v));
  child.stderr.on("data", (v) => (logs += v));
  for (let i = 0; i < 180; i++) {
    if (child.exitCode !== null) throw Error(logs);
    if (
      logs.includes(marker) &&
      (await fetch(url)
        .then((r) => r.ok)
        .catch(() => false))
    )
      return;
    await sleep(250);
  }
  throw Error("Service startup: " + logs);
}
try {
  await service(
    ["apps/api/dist/index.js"],
    { NODE_ENV: "test", DATABASE_URL: "", CHESS_DATA: dir, PORT: "4100" },
    "http://127.0.0.1:4100/health/ready",
    "Chess API ready",
  );
  await service(
    [
      "apps/web/node_modules/next/dist/bin/next",
      "start",
      "apps/web",
      "-p",
      "3100",
      "-H",
      "127.0.0.1",
    ],
    {},
    "http://127.0.0.1:3100",
    "Ready",
  );
  const executablePath =
    process.env.CHROME_PATH ||
    [
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
    ].find(existsSync);
  browser = await chromium.launch({ executablePath, headless: true });
  const a = await browser.newContext(),
    b = await browser.newContext();
  const page = await a.newPage(),
    friend = await b.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const base = "http://127.0.0.1:3100";
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base);
    assert(
      await page.locator(".square").evaluateAll((nodes) =>
        nodes.every((n) => {
          const r = n.getBoundingClientRect();
          return Math.abs(r.width - r.height) < 1.2;
        }),
      ),
      "Every board cell must be square at " + width,
    );
    if (process.env.CAPTURE_QA) {
      await mkdir("docs/qa", { recursive: true });
      await page.screenshot({ path: "docs/qa/home-" + width + ".png" });
    }
    assert.equal(
      await page.getByRole("link", { name: "Play chess ↗" }).isVisible(),
      true,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "page overflows at " + width,
    );
  }
  await page.goto(base + "/learn/pieces");
  await page
    .getByRole("button", { name: "e2 white pawn", exact: true })
    .click();
  await page.getByRole("button", { name: /^e4 empty/ }).click();
  await page.getByText("Correct · e4").waitFor();
  await page.goto(base + "/play/friend");
  await page.getByRole("button", { name: "Create private room" }).click();
  await page.waitForURL("**/game/*");
  await page
    .getByText("LIVE CONNECTION", { exact: true })
    .waitFor({ timeout: 10000 });
  const code = await page.locator("code").textContent();
  await friend.goto(base + "/room/" + code);
  await friend.getByRole("button", { name: "Join friend" }).click();
  await friend.waitForURL("**/game/*");
  await page.getByRole("heading", { name: "Your move" }).waitFor();
  async function move(p, from, to) {
    await p.getByRole("heading", { name: "Your move" }).waitFor();
    await p.getByRole("button", { name: new RegExp("^" + from + " ") }).click();
    await p.getByRole("button", { name: new RegExp("^" + to + " ") }).click();
  }
  await move(page, "f2", "f3");
  await move(friend, "e7", "e5");
  if (process.env.CAPTURE_QA)
    await page.screenshot({ path: "docs/qa/game-desktop.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  if (process.env.CAPTURE_QA)
    await page.screenshot({ path: "docs/qa/game-mobile.png" });
  await move(page, "g2", "g4");
  await move(friend, "d8", "h4");
  await page.getByRole("heading", { name: "Checkmate · 0-1" }).waitFor();
  await friend.getByRole("heading", { name: "Checkmate · 0-1" }).waitFor();
  await page.getByRole("button", { name: "Share anonymous result" }).click();
  const link = await page.getByLabel("Result link").inputValue();
  await friend.goto(link);
  await friend.getByRole("heading", { name: "0-1" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: four responsive widths, guide exercise, two-browser private match, refresh, mate, anonymous scorecard.",
  );
} finally {
  await browser?.close();
  for (const c of children.reverse())
    if (c.exitCode === null) {
      const ended = once(c, "exit");
      c.kill();
      await ended;
    }
  await rm(dir, { recursive: true, force: true });
}
