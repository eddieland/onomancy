# src/harness

The Monte Carlo balance harness. This is the real test suite (ADR 0004).

It has two modes, both on by default (`--mode single | chained | all`):

- **single** runs `--runs` lifecycles per raising policy (default 5000) over
  the same seed set and writes `snapshots/raising-loop.json`. One creature per
  run, which is the whole game before the prestige ratchet.
- **chained** runs `--chain-runs` farms per disposition (default 2000), each
  raising `--generations` creatures (default 9) in a line under `balanced`,
  and writes `snapshots/generations/chained-runs.json`. This is the mode that
  can say whether run N+1 is actually better than run N.

Both collect the distributions the sim can currently produce, assert on those
distributions, and write committed JSON snapshots to `snapshots/` that are
diffed on every change. The exit code is the verdict across both files.

The agent cannot see or feel the game (ADR 0005). Every balance judgment has
to be a number in that snapshot.

| File | Responsibility |
| --- | --- |
| `run.ts` | One lifecycle to `{ lifetimeMonths, peakRank, promotionMonth, finalMoney, finalStatTotal }`. |
| `generations.ts` | One farm, several creatures: per-creature records dated from each arrival, the climb order, and the calendar's floor on the climb. |
| `stats.ts` | Nearest-rank percentile summaries and Cliff's delta. Integers only. |
| `targets.ts` | Assertion thresholds, mirrored from the AGENTS.md balance targets table. |
| `assertions.ts` | The design assertions themselves. |
| `index.ts` | Argument parsing, the seeded loop, the snapshot writer, the exit code. |

Run it with `pnpm harness`. It exits non-zero when an assertion fails, and
writes the snapshot either way -- a failing balance point is still a balance
point.

Ages in chained mode are per creature, measured from its own arrival: the
farm's month counter never resets, so a generation-3 creature promoted in farm
month 220 has not taken 220 months to do it. The **climb order** folds peak
rank and that age into one integer, `rank * (L + 1) - age` with `L` the
longest lifespan in content, so Cliff's delta applies to "higher rank, sooner"
unchanged. The **perfect-climb age** is read off the calendar alone: the age at
which a creature arriving in a given farm month would hold rank `A` if it won
the first meet at its own rank every month. Once a generation sits at that
floor its climb order cannot improve, which is why the climb assertion has a
ceiling clause.

Single-threaded on purpose: the single mode's 15000 lifecycles finish in about
two seconds and the chained mode's 72000 in about nine, so `worker_threads`
would be complexity bought with nothing (AGENTS.md, "What NOT to build"). If
that ever gets uncomfortable, `--chain-runs` is the knob.
