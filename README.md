# Onomancy

An incremental-style creature-raising sim. You raise one creature at a time
on a farm through a monthly regimen of training, rest, and feeding. Stress
and fatigue accumulate and eat into a finite lifespan. You enter tournaments
for money and rank. When a creature ages out you retire it as a coach or
combine it into stronger offspring, and the next run goes faster.

Lifespan is the run length. Coaching and combining are the prestige ratchet:
the farm keeps its purse, its clock, and its coaches, and only the creature
is replaced.

Creatures originate at a shrine by entering a keyword. The keyword hashes
deterministically to a breed and starting characteristics -- its own base
stats, its own training affinities, its own lifespan. That is a pure hash, not
a language model call, so it is free, offline, and replayable, and the same
word always names the same creature. The hash is frozen and versioned
([ADR 0010](docs/decisions/0010-the-shrine-hash-is-frozen.md)); the bands it is
mapped through are tuning. No keyword is special: there is no lookup table, no
reserved word, and no curated result.

## Architecture in brief

The settled decisions live as ADRs in [`docs/decisions/`](docs/decisions/).
The short version:

1. **Deterministic headless sim core.** Pure, tick-based, seeded PRNG
   (pure-rand). No wall clock, no `Math.random`, integer math. Time is an
   input.
2. **Everything is an action.** The game is `reduce(state, action)`. A replay
   is `(seed, keyword, Action[]) -> State` and must be bit-identical.
3. **Content is data.** Breeds, techniques, tournaments are JSON validated by
   zod. Every balance constant is in one `tuning.json`.
4. **The balance harness is the real test suite.** Monte Carlo over
   thousands of lifecycles across scripted policies, asserting on
   distributions.
5. **The agent cannot see or feel the game.** Every balance judgment is a
   number in a committed JSON snapshot that shows up as a diff.
6. **Single package.** Module boundaries are directories under `src/`,
   enforced by dependency-cruiser. No workspaces.

Layering, top to bottom. Lower layers never import higher ones:

```
src/web  ->  src/cli  ->  src/harness  ->  src/policies  ->  src/sim  ->  src/content
```

Each directory has a README describing its contract.

## Running it

Requires Node 22 and pnpm (`corepack enable` picks up the pinned version).

```sh
pnpm install

pnpm sim --seed 42 --policy balanced --until-death   # one lifecycle, headless
pnpm sim --seed 42 --keyword "morning tide" \
         --policy balanced --until-death             # another creature, same dice
pnpm sim --seed 42 --policy train-heavy --years 6    # capped at six years
pnpm sim --seed 42 --generations 3 \
         --disposition coach-then-combine            # three creatures, one farm
pnpm harness                                         # Monte Carlo, writes snapshots/
pnpm harness --mode single                           # one creature per run only
pnpm harness --mode sweep                            # a hundred keywords, no writes elsewhere

pnpm typecheck
pnpm lint          # includes the src/sim purity rules
pnpm boundaries    # dependency-cruiser
pnpm test          # vitest + fast-check
pnpm format        # prettier, writes
pnpm format:check  # prettier, the gate
pnpm coverage      # vitest + v8, report only, never a gate
pnpm check         # every gate above plus spec validation
```

`pnpm sim` prints an `origin:` line -- the keyword, the shrine version that
read it, the breed, the base stats, the affinities, the starting lifespan --
then one line per month -- regimen, tournament result, food, the six stats,
the meters, lifespan, rank, and money -- then a summary with the
lifetime, the peak rank, the month each rank was first held, the final purse,
and the final stat total. With `--generations` it drives a whole farm: a
`succession:` line marks each retirement, every creature gets its own summary
with ages from its own arrival, and a per-generation table closes the run.

`pnpm harness` runs all three modes: 5000 lifecycles per raising policy into
`snapshots/raising-loop.json`, 2000 nine-generation farms per disposition into
`snapshots/generations/chained-runs.json`, and 100 sampled keywords under
seven policies into `snapshots/shrine/keyword-sweep.json`. It exits non-zero if
a design assertion in any of them fails. The whole thing takes about fourteen
seconds. The first two modes run on a fixed reference keyword and say so in
their headers; `--keyword <s>` runs another creature and, like
`--policy <name>`, prints its summaries and writes nothing.

## Current status

The raising loop, the tournament ladder, the generational ratchet, and the
shrine are in: one farm, six actions (`train`, `rest`, `feed`,
`enter_tournament`, `succeed`, `advance_month`), training and fatigue and
aging systems, a deterministic stat-based battle resolver, a fixed calendar of
ranked meets with entry fees and prizes, money, a five-step rank ladder from E
to A, a coach roster and offspring inheritance, a frozen keyword hash that
seats every creature in the game, three scripted raising policies and four
dispositions, the balance harness in three modes, and the headless CLI. No
techniques or targeting, no UI.

Rank, not the stat sum, is the harness's primary measure of a build. The
single-lifecycle mode asserts five things: train-heavy lives shorter, climbs
higher, and ends stronger than rest-heavy, all at Cliff's delta 0.33; between
5% and 40% of `balanced` runs reach rank A; and no run's purse outruns
invariant 4's curve. All five pass on the committed tuning.

### What the shrine sweep found

The shrine is not decorative. All six sweep assertions pass on the committed
bands, on the first run and with no tuning pass:

| Assertion | Observed | Threshold |
| --- | --- | --- |
| `shrine-breeds-are-uniform-hash` | 0.788 | <= 9.210 |
| `shrine-breeds-are-uniform-short` | 3.239 | <= 9.210 |
| `shrine-no-dead-keywords` | 1.000 | >= 0.5 |
| `shrine-no-dead-corners` | 1.000 | >= 0.5 |
| `shrine-ceilings-differ` | 0.789 | >= 0.25 |
| `shrine-play-differs` | 0.290 | >= 0.2 |

The two that were the real questions are the last two. **Ceilings differ**: 79%
of sampled keyword pairs are separated on the climb order at Cliff's delta
0.33, against a noise floor of 4% -- the same statistic computed within each
keyword, its even seeds against its odd ones. **Play differs**: 75% of sampled
keywords have a decided best drill, and 29% of *all* of them prefer a drill
that is not the population's modal one. Undecided keywords count against that
share and never for it, so it cannot be inflated by noise.

The regression proof is worth naming separately. With every `shrine.*.spread`
temporarily 0 the shrine collapses to the breed exactly, and a keyword that
reads to the first breed reproduces the pre-shrine
`snapshots/raising-loop.json` summary for every policy, number for number.
The shrine changed nothing about the raising game itself; it changed who plays
it.

Two things moved that are worth knowing. The reference keyword's creature is
not the old default breed -- it is a loam-strider read 8 months short of its
breed's lifespan -- so both existing snapshots regenerated once. Every
existing assertion still passes on it with no threshold and no tuning key
moved; `balanced-reaches-rank-a` fell from 0.17 to 0.097 against a range of
0.05 to 0.40. And the cadence axis, which is reported and not asserted, splits
evenly: 37 keywords prefer `balanced` and 37 prefer `train-heavy`, where the
single-lifecycle snapshot on one creature says `balanced` outlives and
outgrows the rest. Which cadence suits you is a keyword-level question, and
nothing before this could ask it.

Every battle, tournament, and money constant shipped here is a starting
guess, and the snapshot says as much. Two things in it are findings, not
design: `balanced` still outlives and outgrows the other policies, and the
rank E and D brackets are soft enough that every policy is rank C by month 2,
so the ladder only starts biting at C. Both wait on a real tuning pass.

### What the chained harness found, and what it cost to fix

The first chained run failed three of its ten assertions, and none of them
because the prestige ratchet does not work:

| Assertion | Observed | Threshold |
| --- | --- | --- |
| `control-is-flat` | 17 | 10 |
| `ratchet-climbs` | -835 | 0 |
| `ratchet-does-not-regress` | -56 | -10 |

One root cause, in three places. **A farm's month counter never resets**, so
once the farm outlived the creature, `state.month` stopped being any
creature's age, and three quantities were still reading it as though it were.

- The reference raising policy counted the training months already spent *on
  the farm*, so generation 1 opened its life on the fourth drill rather than
  the first, grew a different early stat profile, and won different early
  meets. That is the 17-point control drift.
- The climb order scored the raw age at which a peak rank was held. But the
  calendar's floor depends on the arrival month, and a creature that climbs
  higher competes more, pays for it in fatigue, dies at 69 months instead of
  72, and hands its successor an out-of-phase arrival. The successor was then
  scored against a floor that had moved. That is the -835.
- The purse carried over, and `money.initial` is small next to the entry fees.
  A creature that spent its winnings left its successor unable to pay the D or
  C meet, so the successor stalled a rank below through no decision of the
  player's. Rank A reach under the control climbed from 134 runs in 800 at
  generation 0 to 335 at generation 4 on this alone: a hidden ratchet and a
  poverty trap at once.

[ADR 0009](docs/decisions/0009-the-farm-remembers-an-arrival.md) fixes all
three by giving the farm an `arrival` month, phasing the cadence off it,
measuring the climb against each creature's own floor, and resetting the purse
at every succession. All ten assertions now pass, no threshold moved, and no
tuning key moved.

Two things are worth knowing about the result. `snapshots/raising-loop.json`
is **byte-identical** across the whole ratchet feature: the farm's first
creature arrives in month 0, so every rebased quantity reads as it always did,
and the coach term is zero with an empty roster. And the control disposition,
which keeps nothing and exists only to prove the generation index alone moves
nothing, is what caught all of this on its first run. It was worth building.

What the snapshot says is still open: by generation 2 every creature under
`coach-then-combine` sits at the calendar's floor, so rank stops carrying
information and the ladder wants to be taller. The perfect-climb share in the
snapshot is what makes that legible.

## Roadmap

1. ~~Sim core + deterministic replay + seeded RNG. No UI.~~ Done for the
   raising loop, the tournament ladder, and the prestige ratchet.
2. ~~Content schema + validator.~~ Done for breeds, drills, foods,
   tournaments, and tuning. Techniques are still empty.
3. ~~Balance harness with three player policies and distribution assertions,
   wired into CI before there is a playable game.~~ Done.
4. ~~Battles, tournaments, money, and rank.~~ Done: a stat-based battle
   resolver, a twelve-meet calendar, entry fees and prizes, and the E-to-A
   ladder. Techniques and targeting are not in it.
5. ~~The prestige ratchet: coaching, combining, and a farm that outlives its
   creature.~~ Done and measured: all ten chained assertions pass.
6. ~~The shrine: a frozen keyword hash, bounded bands, and a sweep that can
   say whether a keyword decides a game.~~ Done and measured: all six sweep
   assertions pass, and the ceiling and play rows say the shrine is not
   decorative.
7. A taller ladder. By generation 2 every creature is at the calendar's floor
   and rank stops telling the generations apart -- and the sweep's play row
   would say more on a ladder that could tell drills apart at higher ranks.
8. Ugly text/web UI over the CLI API.
9. Content scale-up.

## Working on it

- [`AGENTS.md`](AGENTS.md) is the constraint sheet for agents and humans
  alike. Read it first.
- [`docs/design.md`](docs/design.md) is the human-written vision doc.
- Feature-shaped work goes through OpenSpec (`/opsx:propose`), see
  `openspec/`. Balance changes do not; they are a `tuning.json` diff plus a
  snapshot diff.
- OpenSpec is a dev dependency (`pnpm specs` validates the tree), but the
  `/opsx:*` slash commands shell out to a bare `openspec` binary, so install
  it globally once: `npm install -g @fission-ai/openspec`. Regenerate the
  generated files under `.claude/` with `openspec update`, never by hand.

## IP note

Onomancy is a spiritual successor to a particular Game Boy Advance monster
raising game. It borrows the loop, not the property. There are no names,
assets, breeds, or copyrighted terms from that game or its publisher
anywhere in this repository, and none may be added. All content is original.
