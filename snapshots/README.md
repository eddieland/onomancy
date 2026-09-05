# snapshots

Committed output of the balance harness, produced by `pnpm harness`.
Deterministic for a given seed and tuning, so a change here is a readable
diff of the game's balance.

| File | Contents |
| --- | --- |
| `raising-loop.json` | Version 2. Lifetime, peak-rank, final-money, and final-stat-total distributions per policy, a `promotion` block per policy, the train-heavy vs rest-heavy comparison, and the design assertions. |

Rules:

- Never edit by hand.
- No tuning change lands without regenerating these and committing the diff.
- CI runs `pnpm harness` and fails if the working tree is dirty afterward.

The committed file is 5000 runs per policy at seed 1, which takes a second or
two. If the run count ever makes CI uncomfortable, pass `--runs` there and
keep 5000 for the committed snapshot -- but then the CI dirty-tree check has
to go, because a different run count is a different file.

Reading it: percentiles are nearest-rank, so every one of them is a value the
harness actually observed. `meanMilli` is the mean times 1000. The
`comparisons` block is Cliff's delta in thousandths, `P(a > b) - P(a < b)`,
of train-heavy against rest-heavy.

`peakRank` is an ordinal: `E` is 0 through `A` is 4. Rank never decreases, so
a run's peak rank is the rank it died holding. The `promotion` block holds one
entry per rank above `E`, summarizing the month at which the runs that reached
that rank first held it; `count` is how many runs those were, and the entry is
`null` when no run got there. A rank with a low `count` and a tight month
spread is a wall, not a grind.

One thing to watch when reading a diff: a battle tuning change shifts every
downstream training roll. Battles draw once per action and the count varies
with the fight, so a change to `battle.*` or to an opponent moves the RNG for
everything that happens afterwards. Rows unrelated to the ladder will wobble
slightly on those diffs, and that is the mechanism, not a bug.
