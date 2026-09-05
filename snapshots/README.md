# snapshots

Committed output of the balance harness, produced by `pnpm harness`.
Deterministic for a given seed and tuning, so a change here is a readable
diff of the game's balance.

| File | Contents |
| --- | --- |
| `raising-loop.json` | Lifetime and final-stat-total distributions per policy, the train-heavy vs rest-heavy comparison, and the design assertions. |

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
