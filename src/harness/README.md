# src/harness

The Monte Carlo balance harness. This is the real test suite (ADR 0004).

It runs `--runs` lifecycles per policy (default 5000) over the same seed set,
collects the distributions the sim can currently produce, asserts on those
distributions, and writes a committed JSON snapshot to `snapshots/` that is
diffed on every change.

The agent cannot see or feel the game (ADR 0005). Every balance judgment has
to be a number in that snapshot.

| File | Responsibility |
| --- | --- |
| `run.ts` | One lifecycle to `{ lifetimeMonths, peakRank, promotionMonth, finalMoney, finalStatTotal }`. |
| `stats.ts` | Nearest-rank percentile summaries and Cliff's delta. Integers only. |
| `targets.ts` | Assertion thresholds, mirrored from the AGENTS.md balance targets table. |
| `assertions.ts` | The design assertions themselves. |
| `index.ts` | Argument parsing, the seeded loop, the snapshot writer, the exit code. |

Run it with `pnpm harness`. It exits non-zero when an assertion fails, and
writes the snapshot either way -- a failing balance point is still a balance
point.

Single-threaded on purpose: 15000 lifecycles of a few hundred `reduce` calls
each finish in a second or two, so `worker_threads` would be complexity
bought with nothing (AGENTS.md, "What NOT to build").
