# Implementation plan

The master brief in `CODEX_MASTER_PLAN.md` and the dialogue catalog are the source of truth. This initial checkpoint establishes the web and API processes only.

1. Finish foundation: choose and configure PostgreSQL, migrations, CI, shared contracts, and environment validation.
2. Implement chess rules and tests, then accounts and sessions.
3. Add authoritative multiplayer, clocks, rooms, and matchmaking.
4. Build the responsive game interface and three-chapter guide.
5. Integrate Stockfish and the dialogue catalog; recordings are pending.
6. Add history, sharing, accessibility, security, performance checks, and deployment documentation.

Architecture: pnpm workspace, Next.js App Router frontend on port 3100, Express and Socket.IO API on loopback port 4100. Database and authentication are deliberately not configured yet. Production deployment requires separate authorization.

Setup verification blocked: npm registry DNS was unavailable in this environment, so dependencies, lockfile, builds, and runtime health checks remain pending. Verify package versions and licenses when registry access is restored. The installed Node 25 is not an LTS release; use a supported Node LTS for development.
