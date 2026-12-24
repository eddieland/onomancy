# snapshots

Committed output of the balance harness, produced by `pnpm harness`. The
output is deterministic for a given seed and tuning. A change here is
therefore a readable diff of the game's balance.

| File | Contents |
| --- | --- |
| `raising-loop.json` | Version 4. Per raising policy: the lifetime, peak-rank, final-money, final-stat-total, and techniques-known distributions, plus a `promotion` block and a `learned` block. It also holds the train-heavy against rest-heavy comparison and the design assertions. One creature per run, all on the reference keyword. |
| `generations/chained-runs.json` | Version 3. The same kind of distributions per *disposition* and per generation, including techniques known at death. It also holds increments, cross-disposition comparisons, and the ten chained assertions. 2000 farms of 9 creatures each, all under `balanced`, all on the reference keyword. |
| `character/character.json` | Version 1. The same hundred keywords under eight players, plus the habit grid. It holds one matchup per pair of answers, two for pastimes, every cell of the habit grid, and the seven character assertions. |
| `breeds/breeds.json` | Version 1. The centre of every breed raised in eight ways. It holds fifteen measures with the mean of each breed and the leader, the measures that each breed leads, and the two breed assertions. |
| `shrine/keyword-sweep.json` | Version 3. A hundred sampled keywords rather than one. It holds breed uniformity over two hash samples, an `origins` summary, one compact row per keyword, both corners of every breed, the ceiling spread, the three play blocks, the access experiment, and the eight sweep assertions. |

Rules:

- Never edit these files by hand.
- No tuning change lands without regenerating them and committing the diff.
- CI runs `pnpm harness` and fails if the working tree is dirty afterward.

The committed files hold 5000 runs per policy and 2000 farms per disposition.
They also hold 100 keywords at 40 seeds over ten policies, plus the access
experiment. Everything runs at seed 1. Each mode has a process of its own, and
the whole run takes about a minute on four cores. The character mode is the
longest.

If that ever makes CI uncomfortable, pass `--runs`, `--chain-runs`, and
`--keywords` there, and keep the committed values here. The CI dirty-tree
check then has to go, because a different run count is a different file.
`--keywords` is the knob that matters most, because the sweep and the
character mode both read it.

The first two files hold the **reference keyword**'s creature, and they say so
in their headers. `--keyword <s>` runs another one. Like `--policy <name>`, it
prints and writes nothing. A committed snapshot is always the reference
creature's (design D8).

Reading it: percentiles are nearest-rank, so every one of them is a value the
harness observed. `meanMilli` is the mean times 1000. The `comparisons` block
is Cliff's delta in thousandths, `P(a > b) - P(a < b)`, of train-heavy against
rest-heavy.

`techniquesKnown` is how many techniques the creature knew when it died. The
`learned` block is the share of runs, in thousandths, that knew each technique
at death, in content order. An innate technique of the reference creature's
breed reads 1000 under every policy. A technique no breed of its kind lists
reads 0. That makes the block a check on the harness as well as a reading of
the player. A share that is neither 0 nor 1000 is a technique the player
sometimes reaches and sometimes does not. That is the interesting kind.

`peakRank` is an ordinal: `E` is 0 through `A` is 4. Rank never decreases, so
a run's peak rank is the rank it died holding. The `promotion` block holds one
entry per rank above `E`. Each entry summarizes the month at which the runs
that reached that rank first held it. `count` is how many runs those were, and
the entry is `null` when no run got there. A rank with a low `count` and a
tight month spread is a wall, not a grind.

## Reading the chained file

Every number in it is per creature, and dated from that creature's own
arrival. The farm's month counter never resets. A generation-3 creature
promoted in farm month 220 has not taken 220 months to do it. `monthsToPeak`
and the `promotion` block say 4 where the farm clock says 220.

`finalMoney` is the farm's purse at that creature's death. The purse resets to
`money.initial` at every succession (ADR 0009). The number *is* therefore that
creature's own earnings, and money is not part of the ratchet. The purse used
to persist across successions. That read as generosity and played as a poverty
trap.

`increments` compares each generation to the one before it, under the same
disposition. `comparisons` compares dispositions to each other, generation by
generation, in six fixed pairs. Both are Cliff's delta in thousandths on two
orders, `climbOrder` and `finalStatTotal`. Both also carry the plain
difference of median stat totals, because Cliff's delta saturates. At these
sample sizes a 30-point shift and a 300-point shift both read 1000.

The **climb order** folds peak rank and speed into one integer,
`rank * (L + 1) - excess`. `L` is the longest lifespan in content, and `excess`
is the months past that rank's **perfect-climb age**. Higher is better, rank
dominates, and ties in rank break on the smaller excess.

The perfect-climb age is the calendar's floor. Take a creature that arrives in
a given farm month. Assume it wins the first meet at its own rank every month
from arrival. The perfect-climb age is the age at which it would first hold a
rank. It is 4 for rank `A` from a year boundary, and larger from out of
phase. It is therefore **not the same
number for every creature**. A creature whose parent died early arrives out of
phase, precisely because that parent was strong enough to compete more.
Scoring raw age would read that calendar shift as a ratchet regression. That
is exactly what it did before ADR 0009. `monthsBeyondFloor` is the corrected
measure, and it is summarized per generation alongside `monthsToPeak`.

The **perfect-climb share** is the fraction of a generation whose excess to
rank `A` was 0. Once a generation sits at its floor, its climb order cannot
improve. That is why the climb assertion switches from "improve" to "hold"
above a 0.67 share.

The single snapshot does not move when the ratchet changes. The coach term is
zero with an empty roster. The formula then reduces to the pre-ratchet one bit
for bit. `raising-loop.json` moved only in `tuningVersion` when coaching
and combining landed. If it moves further on a ratchet-only change, something
leaked.

All ten chained assertions currently pass. `ratchet-does-not-regress` did not
pass until ADR 0012. It read -19 against a slack of -10. Every farm opened in
month 0, so arrival phase correlated perfectly with generation index. A
period-3 calendar cycle therefore read as a regression. The sample now spreads
across
the year. The row read -2 when ADR 0012 landed, and it reads -4 on the
committed tuning. If a row goes red, read the control first. A drifting
`no-ratchet` means something other than the ratchet is moving the generations.
Every other row is confounded until that is explained.

One thing to watch when reading a diff: a battle tuning change shifts every
downstream training roll. Battles draw once per action, and the count varies
with the fight. A change to `battle.*` or to an opponent therefore moves the
RNG for everything that happens afterwards. Rows unrelated to the ladder wobble
slightly on those diffs. That is the mechanism, not a bug.

## Reading the sweep file

This is the only file about a *population* of creatures rather than one. It
asks three questions. Does the shrine decide a game or a costume? Does any
technique class sweep? Is a breed's technique list a costume on its stat block?

Everything in it runs on the **same paired seed set**, `seed + i` for `i` in
`[0, keywordRuns)`. That covers every keyword, every corner, and every stance
race. An access cell runs on the same start and five times the length. A comparison between any two of them therefore
isolates that difference and nothing else.

`uniformity` is the frozen digest's own row, and it is not tunable. It is
chi-square on breed counts, in thousandths, against the critical value at 0.01.
It runs over 100,000 random keywords, and over all 702 one- and two-letter
keywords. Short keywords get their own sample, because that is where a weak
hash shows first. A failure here is a bug in `src/sim/hash.ts` (ADR 0010), not
a balance finding.

`keywordRows` holds one row per sampled keyword, in sample order. A tuning
diff therefore reads as changed numbers and never as moved rows. Per-keyword
rows are new for a snapshot, because snapshots have held aggregates until now.
They are here because "what does a dead draw look like" has no aggregate
answer. The spec calls both this array and the header's sample count
`keywords`. The header keeps that name, because it is the `--keywords` flag.
The array is `keywordRows`.

`corners` is what covers the four billion keywords nobody sampled. A breed's
**floor corner** is the pointwise weakest creature its bands allow, with every
offset at its lower bound. Its ceiling corner is the strongest. No keyword
reads to either one. The harness assembles them by handing `readOrigin` lanes
that no digest produces. The floor corners are asserted on the same floor
share as the sampled keywords. A band that kills the weakest reading of a
breed kills keywords nobody drew. Rank is not strictly monotone in stats, so
this is a strong check and not a proof.

`spread.pairShare` is the fraction of keyword pairs whose climb orders differ
at Cliff's delta 0.33. `spread.noiseFloor` is the same statistic computed
*within* each keyword, its even seeds against its odd ones. The noise floor is
reported beside the pair share. It tells a real spread from a sample too small
to see one. On the committed tuning they read 0.807 and 0.060.

`play` asks the sharper question, once per axis. For each keyword the four
drill-focus policies race on the climb order, over paired seeds. The keyword's
best drill is *decided* only if it beats the runner-up at the effect size. The
**contrarian share** is the fraction of all sampled keywords whose decided best
is not the population's modal best. Undecided keywords count against it and
never for it. A sample in which nothing is decided therefore fails outright.
That is the right reading of "every creature plays the same". That row says
whether the affinity band decided anything that matters. The same statistics
over the three cadences are reported and not asserted. A cadence monoculture
would be a raising-loop finding, not a shrine one.

`play.stance` is the third axis, and the techniques change's own. The three
stance policies race the same way. **Class liveness** asserts that every class
is the decided best for at least a tenth of sampled keywords. It is a minimum
over the classes rather than a cap on the modal one. A cap would pass a sample
in which two classes split everything and the third never wins. That is a
dominance finding about the third class.

`access` is the experiment that asks whether a breed's technique list is a
costume. Take a breed `b`, and one of the four breeds after it, `a`. The harness seats `b`'s
**centre reading**, which is the reading every band cancels to. That reading is
the breed itself. The harness then replaces the `breed` field with `a`. The
creature therefore carries `b`'s stats, affinities, and lifespan, and `a`'s
innate list and learning access. Each cell runs under the three stance policies
on five times the keyword seeds. Each cell is scored under its decided best stance. When a
cell decides none, it is scored under the first in the tie-broken order.
`byBreed` holds the largest absolute Cliff's delta any other access produced
against a breed's own. The assertion minimises over the breeds. One comparison
is enough to show that a list matters, and two breeds may legitimately share
most of theirs. The diagonal cell is the control its row is read against.

Both technique rows pass on the committed tuning, at 0.100 and 0.407. They used
to read 0, and the cause was one field. `p50RoundsFought` read **14**, over a
life of 64 months. The creature ran out of money around month 19. Its purse
started at 100. It paid a 50 entry fee per meet, and it earned only on a
bracket win. `enter_tournament` was then inapplicable for the remaining 45
months. It learned all four of its non-innate techniques *after its last
fight*. Every creature in the population therefore fought its whole career
throwing only `plain-blow`. No stance could differ from another, and no access
could matter. ADR 0013 fixed the economy and re-tuned the ladder, and
`p50RoundsFought` then read **52**. It now reads **49**. Read that field first on any technique row
that reads 0. If it is back near 14, nothing about the classes has been
measured.

Both rows are read on the **climb order**, as the drill and cadence races are.
ADR 0012 read them on `roundWins`, the share of bracket rounds a life took. A
rank pinned at the calendar's floor read the same climb order for every
stance. ADR 0013 unpins the rank. With the ladder as the difficulty, it
is `roundWins` that goes flat instead. A creature that outgrows its bracket
moves into a harder one. It wins the same share of what it meets. Both
measures are still reported, and `roundsFought` sits beside them.

## Reading the character file

Every number in it is Cliff's delta on the climb order, in thousandths, or a
share of keywords in thousandths.

`answers` holds one matchup for each ordered pair of players. `delta`
summarizes one value per keyword. `wins` is the share of keywords for which
`better` is better at the effect size, and `losses` is the share for which it
is worse. A median near 0 with wins on both sides is the healthy reading. It
says that the answer depends on the creature.

`pastimes` holds `playful` and `idler` against `balanced`. `idler` loses to
nearly every keyword, because it never trains.

`habits` holds each habit's effect at full strength in a grid of cells, one per
breed and training plan. `best` and `worst` are the two ends. A habit whose
`worst` is near 0 is one that nobody would scold.
