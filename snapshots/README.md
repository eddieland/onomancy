# snapshots

Committed output of the balance harness, produced by `pnpm harness`.
Deterministic for a given seed and tuning, so a change here is a readable
diff of the game's balance.

| File | Contents |
| --- | --- |
| `raising-loop.json` | Version 2. Lifetime, peak-rank, final-money, and final-stat-total distributions per raising policy, a `promotion` block per policy, the train-heavy vs rest-heavy comparison, and the design assertions. One creature per run. |
| `generations/chained-runs.json` | Version 1. The same kind of distributions per *disposition* and per generation, plus increments, cross-disposition comparisons, and the ten chained assertions. 2000 farms of 9 creatures each, all under `balanced`. |

Rules:

- Never edit by hand.
- No tuning change lands without regenerating these and committing the diff.
- CI runs `pnpm harness` and fails if the working tree is dirty afterward.

The committed files are 5000 runs per policy and 2000 farms per disposition,
both at seed 1, which takes about eleven seconds together. If that ever makes
CI uncomfortable, pass `--runs` and `--chain-runs` there and keep the
committed values here -- but then the CI dirty-tree check has to go, because
a different run count is a different file. `--chain-runs` is the knob that
matters: the chained mode is about nine of the eleven seconds.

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

## Reading the chained file

Every number in it is per creature and dated from that creature's own
arrival. The farm's month counter never resets, so a generation-3 creature
promoted in farm month 220 has not taken 220 months to do it, and
`monthsToPeak` and the `promotion` block say 4 where the farm clock says 220.
`finalMoney` is the farm's purse at that creature's death, not its own
earnings: the purse persists across successions, which is a hidden ratchet
worth watching.

`increments` compares each generation to the one before it under the same
disposition. `comparisons` compares dispositions to each other, generation by
generation, in six fixed pairs. Both are Cliff's delta in thousandths on two
orders -- `climbOrder` and `finalStatTotal` -- plus the plain difference of
median stat totals, which is there because Cliff's delta saturates: at these
sample sizes a 30-point shift and a 300-point shift both read 1000.

The **climb order** is peak rank and speed as one integer,
`rank * (L + 1) - age`, with `L` the longest lifespan in content. Higher is
better, rank dominates, and ties in rank break on the earlier age. The
**perfect-climb share** is the fraction of a generation that held rank `A` no
later than the calendar's floor age for its arrival month -- the age at which
it would have got there by winning the first meet at its own rank every month
from arrival. That floor is 4 for a creature arriving on a year boundary and
larger for one arriving out of phase, so a generation whose parents died early
is measured against a different floor than one whose parents lived a whole
number of years. Once a generation sits at its floor, its climb order cannot
improve, which is why the climb assertion switches from "improve" to "hold"
above a 0.9 share.

The single snapshot does not move when the ratchet changes. The coach term is
zero with an empty roster and the formula reduces to the pre-ratchet one bit
for bit, so `raising-loop.json` moved only in `tuningVersion` when coaching
and combining landed. If it moves further on a ratchet-only change, something
leaked.

Three chained assertions currently carry `passed: false`. That is a committed
finding, not a stale file -- see the README's "Current status" for what fails
and why.

One thing to watch when reading a diff: a battle tuning change shifts every
downstream training roll. Battles draw once per action and the count varies
with the fight, so a change to `battle.*` or to an opponent moves the RNG for
everything that happens afterwards. Rows unrelated to the ladder will wobble
slightly on those diffs, and that is the mechanism, not a bug.
