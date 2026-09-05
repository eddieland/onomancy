# src/harness

The Monte Carlo balance harness. This is the real test suite (ADR 0004).

It runs thousands of full lifecycles per policy across `worker_threads`,
collects distributions (lifespan, peak stats, money over time, tournament
rank), asserts on those distributions against the ranges in AGENTS.md, and
writes a JSON snapshot to `snapshots/` that is committed and diffed.

The agent cannot see or feel the game (ADR 0005). Every balance judgment has
to be a number in that snapshot.

Run it with `pnpm harness`.
