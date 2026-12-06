import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import path from "node:path";

type Row = Record<string, any>;
export type Query = (sql: string, params?: any[]) => Promise<Row[]>;
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 6 })
  : null;
if (!pool && process.env.NODE_ENV === "production")
  throw new Error("Set DATABASE_URL in production");
const local = pool
  ? null
  : new PGlite(process.env.CHESS_DATA || path.resolve(__dirname, "../.data"));
export const query: Query = async (sql, params = []) =>
  pool
    ? (await pool.query(sql, params)).rows
    : (await local!.query<Row>(sql, params)).rows;

export async function transaction<T>(
  work: (q: Query) => Promise<T>,
): Promise<T> {
  if (local)
    return local.transaction((tx) =>
      work(async (sql, args = []) => (await tx.query<Row>(sql, args)).rows),
    );
  const client = await pool!.connect();
  try {
    await client.query("BEGIN");
    const value = await work(
      async (sql, args = []) => (await client.query(sql, args)).rows,
    );
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function migrate() {
  await transaction(async (q) => {
    for (const statement of [
      "CREATE TABLE IF NOT EXISTS players (id uuid PRIMARY KEY, name text NOT NULL, handle text UNIQUE, password text, rating int NOT NULL DEFAULT 1200, played int NOT NULL DEFAULT 0, preferences jsonb NOT NULL DEFAULT '{}')",
      "ALTER TABLE players ADD COLUMN IF NOT EXISTS email text UNIQUE",
      "CREATE TABLE IF NOT EXISTS account_tokens (token text PRIMARY KEY, player uuid REFERENCES players, email text NOT NULL, purpose text NOT NULL, expires timestamptz NOT NULL)",
      "CREATE TABLE IF NOT EXISTS sessions (token text PRIMARY KEY, player uuid REFERENCES players, expires timestamptz NOT NULL)",
      "CREATE TABLE IF NOT EXISTS games (id uuid PRIMARY KEY, white uuid REFERENCES players, black uuid REFERENCES players, data jsonb NOT NULL, updated timestamptz DEFAULT now())",
      "ALTER TABLE games ADD COLUMN IF NOT EXISTS deadline_ms bigint GENERATED ALWAYS AS (CASE WHEN data->>'status'='active' AND data->>'preset'<>'untimed' THEN (data->>'since')::bigint + (data->'remaining'->>(CASE WHEN jsonb_array_length(data->'moves')%2=0 THEN 'w' ELSE 'b' END))::bigint END) STORED",
      "CREATE INDEX IF NOT EXISTS games_deadline ON games(deadline_ms) WHERE deadline_ms IS NOT NULL",
      "CREATE TABLE IF NOT EXISTS rating_events(game uuid REFERENCES games, player uuid REFERENCES players, delta int NOT NULL, PRIMARY KEY(game,player))",
      "ALTER TABLE rating_events ADD COLUMN IF NOT EXISTS rating_after int",
      "CREATE INDEX IF NOT EXISTS games_white ON games (white,updated DESC)",
      "CREATE INDEX IF NOT EXISTS games_black ON games (black,updated DESC)",
      "CREATE TABLE IF NOT EXISTS rooms (code text PRIMARY KEY, game uuid REFERENCES games, expires timestamptz NOT NULL)",
      "CREATE TABLE IF NOT EXISTS queue (player uuid PRIMARY KEY REFERENCES players, preset text NOT NULL, rated boolean NOT NULL, since timestamptz DEFAULT now())",
      "ALTER TABLE queue ADD COLUMN IF NOT EXISTS last_seen timestamptz NOT NULL DEFAULT now()",
      "CREATE TABLE IF NOT EXISTS shares (token text PRIMARY KEY, game uuid REFERENCES games, owner uuid REFERENCES players)",
      "CREATE TABLE IF NOT EXISTS blocks (owner uuid REFERENCES players, other uuid REFERENCES players, PRIMARY KEY(owner,other))",
      "CREATE TABLE IF NOT EXISTS reports (id uuid PRIMARY KEY, owner uuid REFERENCES players, game uuid REFERENCES games, reason text NOT NULL, created timestamptz DEFAULT now())",
      "CREATE TABLE IF NOT EXISTS game_messages (id uuid PRIMARY KEY, game uuid NOT NULL REFERENCES games, sender uuid NOT NULL REFERENCES players, body text NOT NULL, created timestamptz NOT NULL DEFAULT now())",
      "CREATE INDEX IF NOT EXISTS game_messages_game_created ON game_messages(game,created DESC)",
    ])
      await q(statement);
    await q("DELETE FROM sessions WHERE expires <= now()");
  });
}
