import type { Express } from "express";
import { randomBytes } from "node:crypto";
import { createTransport } from "nodemailer";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { actor, digest, fail } from "./auth";
import { query, transaction } from "./db";

const mail =
  process.env.SMTP_URL && process.env.MAIL_FROM && process.env.APP_ORIGIN
    ? createTransport(process.env.SMTP_URL)
    : null;
async function issue(
  player: string,
  email: string,
  purpose: "verify" | "reset",
) {
  const secret = randomBytes(32).toString("hex"),
    hashed = digest(secret);
  await transaction(async (q) => {
    await q("DELETE FROM account_tokens WHERE player=$1 AND purpose=$2", [
      player,
      purpose,
    ]);
    await q(
      "INSERT INTO account_tokens VALUES ($1,$2,$3,$4,now()+interval '30 minutes')",
      [hashed, player, email, purpose],
    );
  });
  const url = new URL(
    purpose === "verify" ? "/verify-email" : "/reset-password",
    process.env.APP_ORIGIN,
  );
  url.hash = secret;
  try {
    await mail!.sendMail({
      from: process.env.MAIL_FROM,
      to: email,
      subject:
        purpose === "verify"
          ? "Verify your BakchodChess recovery email"
          : "Reset your BakchodChess password",
      text: "Open this link within 30 minutes to continue.\n" + url.href,
    });
  } catch {
    await query("DELETE FROM account_tokens WHERE token=$1", [hashed]);
    throw Error("Mail delivery unavailable");
  }
}
export function recoveryRoutes(app: Express) {
  const base = "/api/v1/auth/";
  app.get(base + "recovery", async (req, res) => {
    const p = await actor(req.headers.cookie);
    const [row] = await query("SELECT email FROM players WHERE id=$1", [p.id]);
    res.json({ available: !!mail, verified: !!row.email });
  });
  app.post(base + "email/request", async (req, res) => {
    const p = await actor(req.headers.cookie);
    if (!p.handle) fail(400, "Register before adding a recovery email.");
    if (!mail) fail(503, "Email delivery is unavailable.");
    const email = z.email().max(254).parse(req.body.email).toLowerCase();
    await issue(p.id, email, "verify");
    res.json({ ok: true });
  });
  app.post(base + "password/forgot", async (req, res) => {
    if (!mail) fail(503, "Email delivery is unavailable.");
    const email = z.email().max(254).parse(req.body.email).toLowerCase();
    const [p] = await query("SELECT id FROM players WHERE email=$1", [email]);
    if (p)
      void issue(p.id, email, "reset").catch(() =>
        console.error("Recovery delivery failed"),
      );
    res.json({ ok: true });
  });
  app.post(
    [base + "email/verify", base + "password/reset"],
    async (req, res) => {
      const reset = req.path.endsWith("/reset"),
        secret = z
          .string()
          .regex(/^[0-9a-f]{64}$/)
          .parse(req.body.token);
      const pass = reset
        ? z.string().min(15).max(256).parse(req.body.password)
        : "";
      await transaction(async (q) => {
        const [t] = await q(
          "DELETE FROM account_tokens WHERE token=$1 AND purpose=$2 AND expires>now() RETURNING player,email",
          [digest(secret), reset ? "reset" : "verify"],
        );
        if (!t) fail(400, "Link expired or already used.");
        if (reset) {
          const changed = await q(
            "UPDATE players SET password=$2 WHERE id=$1 AND email=$3 RETURNING id",
            [
              t.player,
              await hash(pass, {
                memoryCost: 19456,
                timeCost: 2,
                parallelism: 1,
              }),
              t.email,
            ],
          );
          if (!changed.length) fail(400, "Link expired.");
          await q("DELETE FROM sessions WHERE player=$1", [t.player]);
        } else {
          await q("UPDATE players SET email=$2 WHERE id=$1", [
            t.player,
            t.email,
          ]);
          await q("DELETE FROM account_tokens WHERE player=$1", [t.player]);
        }
      });
      res.json({ ok: true });
    },
  );
}
