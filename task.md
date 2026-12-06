# Game reliability and performance audit

This checklist records issues found in the local code and checks still needed; it is not a claim that every possible issue has been found.

## Fixes

- [x] Preserve offline practice games across page reloads and interrupted sessions, without saving them to online history. Verified restoration in a production-build browser.
- [x] Prevent repeated game refresh requests from overlapping during slow connections while preserving a refresh after a missed update. Slow-network device validation remains below.
- [x] Avoid reporting a later account rating as if it were the rating immediately after an older finished game. Verified with a rated rematch smoke test; older records without snapshots show the rating change only.
- [x] Validate engine startup failure, queued-job rejection and subsequent recovery with an automated test.
- [x] Exercise concurrent matchmaking and bot fallback in isolated automated tests.
- [ ] Exercise engine idle cleanup and live game recovery under prolonged, real-world usage.

## Deployment and device checks

- [ ] Measure move-to-opponent latency and long-session behavior on the actual AWS deployment with two devices; local benchmarks do not establish production latency.
- [ ] Verify mobile board, sound, vibration and PWA offline installation on physical devices and supported browsers.
- [ ] Restore HTTPS-backed secure sessions before treating public accounts as production-ready. The current HTTP/localStorage session workaround exposes credentials and tokens to network interception and injected scripts.
- [ ] Assess matchmaking's table-wide lock and single-engine concurrency under production-like PostgreSQL load before changing synchronization or scaling processes.
