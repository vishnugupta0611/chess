# Deploying on a dedicated origin

Use a single API process. It schedules clocks, engine work and queue cleanup. The web process handles rendering. Before staging on an existing EC2 host, inspect available RAM, disk, listening ports, PM2 processes, nginx sites and PostgreSQL connections. Reserve separate service names, directory, database, and role.

1. Provision a database owned by the application's least-privilege role. Store its connection string in the service environment as `DATABASE_URL`. Set `APP_ORIGIN` and `PUBLIC_SITE_URL` to the final HTTPS origin. Set the latter before building.
2. Install Node LTS and the package manager pinned in the root manifest. Install with `pnpm install --frozen-lockfile`. Run `pnpm test`, `pnpm build` and `pnpm smoke` in the release directory. For email, configure a verified sender, SMTP transport and a working return path to your origin.
3. Take a database backup before starting the new API. The startup migration is transactional. Retain the preceding release and its lockfile. Validate encrypted backups with a restore into a separate temporary database. Configure backup retention and access separately from the site.
4. Start the processes with `pm2 start infra/ecosystem.config.cjs` from the release directory with its environment loaded. Check both API health endpoints locally. Apply the location blocks from the nginx example to a dedicated HTTPS server. Validate with `nginx -t` before reloading. Restrict direct access to the app and database ports.
5. Check a private match with two browsers through the HTTPS origin, including live WebSocket connection, refresh, resignation and PGN. Check email verification with a test address. Monitor errors and resource usage under the expected load before enabling public traffic.
6. For rollback, switch the service working directory to the preceding release after checking schema compatibility. Stop accepting new games during recovery. Restore a backup to an isolated database and inspect it before making any data restoration decision.

Local development uses disk-backed PGlite when no database URL is supplied. Production startup requires PostgreSQL. Clocks continue across process restarts. In-progress games recover their full move log. Search entries persist through restart but expire after 60 seconds without a client heartbeat.

## Engine and asset licenses

The npm lockfile pins the Stockfish.js distribution. The engine runs in a separate process reused across requests, with a bounded idle lifetime and serialized jobs. The package includes its GPLv3 license and authors. Preserve its license and corresponding source when redistributing the engine, including WASM assets. An independently installed native Stockfish executable can be selected with `ENGINE_PATH`. The browser receives moves and captions. The knight mark and chess piece vectors are project artwork. The supplied voice catalogue has scripts with pending recordings.

