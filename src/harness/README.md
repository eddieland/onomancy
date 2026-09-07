# src/harness

The Monte Carlo balance harness. This is the real test suite (ADR 0004).

It has three modes, all on by default (`--mode single | chained | sweep | all`):

- **single** runs `--runs` lifecycles per raising policy (default 5000) over
  the same seed set and writes `snapshots/raising-loop.json`. One creature per
  run, which is the whole game before the prestige ratchet.
- **chained** runs `--chain-runs` farms per disposition (default 2000), each
  raising `--generations` creatures (default 9) in a line under `balanced`,
  and writes `snapshots/generations/chained-runs.json`. This is the mode that
  can say whether run N+1 is actually better than run N.
- **sweep** runs `--keywords` sampled keywords (default 100) under ten
  policies over `--keyword-runs` paired seeds (default 40), runs the access
  experiment on the same seeds, hashes `--hash-samples` more for the
  uniformity test alone (default 100000), and writes
  `snapshots/shrine/keyword-sweep.json`. This is the mode that can say
  whether a keyword decides a game or a costume, whether any technique class
  sweeps, and whether a breed's technique list is a costume on its stat block.

  The ten are three cadences, one focus policy per drill, and one stance
  policy per technique class, in that order. The focus policies ask which
  drill a creature wants; the stance policies ask which class it wants to
  fight in. `stance:strike` is `balanced` action for action, because `strike`
  is the stance the reference cadences already enter in.

All three collect the distributions the sim can currently produce, assert on
those distributions, and write committed JSON snapshots to `snapshots/` that
are diffed on every change. The exit code is the verdict across all three
files.

Single and chained mode run on the **reference keyword**, because the shrine
is the only door and a fixture is therefore a keyword rather than a breed id.
`--keyword <s>` runs another one and, like `--policy <name>`, prints its
summaries and writes nothing: a committed snapshot is always the reference
creature's (design D8).

The agent cannot see or feel the game (ADR 0005). Every balance judgment has
to be a number in that snapshot.

| File | Responsibility |
| --- | --- |
| `run.ts` | One lifecycle to `{ lifetimeMonths, peakRank, promotionMonth, finalMoney, finalStatTotal, techniquesKnown }`, from a keyword or from a state the caller already has. |
| `reference.ts` | `REFERENCE_KEYWORD`. The one fixture single mode, chained mode, and the CLI share. Fixed blind and not to be changed on account of what it reads to. |
| `sweep.ts` | The three keyword samples, the per-keyword runs, the breed corners and centres, the access experiment, and every statistic the sweep snapshot carries. |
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
longest lifespan any *reading* can have -- the longest breed's, widened by
`shrine.lifespan.spread` -- so Cliff's delta applies to "higher rank, sooner"
unchanged. The **perfect-climb age** is read off the calendar alone: the age at
which a creature arriving in a given farm month would hold rank `A` if it won
the first meet at its own rank every month. Once a generation sits at that
floor its climb order cannot improve, which is why the climb assertion has a
ceiling clause.

Single-threaded on purpose: the whole run finishes in about thirty seconds at
the defaults, so `worker_threads` would be complexity bought with nothing
(AGENTS.md, "What NOT to build"). If that ever gets uncomfortable,
`--chain-runs` and `--keywords` are the knobs.

The sweep's **corners** and **centres** are the one place the harness
assembles a state rather than asking the sim for one. A corner is the
pointwise weakest or strongest creature a breed's bands allow and a centre is
the breed itself -- the reading every band cancels to -- and neither is a
creature any keyword reads to. The sim deliberately offers no entry point that
would seat one, because that would let any client seat any creature and make
the shrine a suggestion. A state is plain data, so `sweep.ts` builds the farm
itself and `runLifecycleFrom` drives it.

The **access experiment** is what those centres are for. For each ordered pair
of breeds `(b, a)` it seats `b`'s centre reading with its `breed` field
replaced by `a`, so the creature has `b`'s stats, affinities, and lifespan and
`a`'s innate list and learning access, and runs the cell under the three
stance policies on the same paired seeds as everything else. Each cell is
scored under its own decided best stance (or the first in the tie-broken order
when it decided none), and each breed's row is the largest absolute Cliff's
delta any other access produced against its own. The diagonal cell is the
control its row is read against.

The claim is that no breed's technique list is a costume: holding a breed's
stats still and handing it another breed's list has to change how far it
climbs. Three breeds, three stances, forty seeds is about a thousand
lifecycles, which is nothing beside the keyword grid.

Both technique rows are read on the **climb order**, as the drill and cadence
races are. ADR 0012 read them on `roundWins`, the share of bracket rounds a
life took, because a rank pinned at the calendar's floor reads the same climb
order for every stance forever. ADR 0013 unpins the rank, and with the ladder
as the difficulty it is `roundWins` that goes flat instead: a creature that
outgrows its bracket is promoted into a harder one and wins the same share of
what it meets, so every cell of the access experiment reads within five
hundredths of every other on it. Both measures are still reported, and
`roundsFought` beside them -- it is the field that found the trap.
