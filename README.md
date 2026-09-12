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
                     \->  src/portal   ->  src/sim
```

`src/portal` is the layer both clients go through: the session (which is the
action log), the save, the canonical keyword, every move with the sim's reason
for refusing it, the views a screen needs, and a text renderer that prints all
of them. It arranges facts the sim derives and derives none of its own
([ADR 0014](docs/decisions/0014-the-client-is-a-portal.md)).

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
pnpm sim --play --seed 42                            # play it by hand, on stdin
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
read it, the breed, the base stats, the affinities, the starting lifespan, the
innate techniques -- then one line per month -- regimen (`compete:<stance>` on
a month in the ring), tournament result, food, the six stats, the meters,
lifespan, rank, money, and whatever that month's training taught -- then a
summary with the lifetime, the peak rank, the month each rank was first held,
the final purse, the final stat total, and the techniques it died knowing.
With `--generations` it drives a whole farm: a `succession:` line marks each
retirement, every creature gets its own summary with ages from its own
arrival, and a per-generation table closes the run.

The text output prints **no battle log**: the CLI is not a renderer, and a
beat name never reaches it. `--json` carries one, in a `battles` array on
each competing month's record -- derived from the state the meet was entered
from and stored nowhere (ADR 0011).

`pnpm sim --play` is the other mode, and the other shape: one command per
line on stdin (`train stone h`, `feed field`, `enter paddock`, `next`,
`undo`, `moves`, `save`, `quit`), and the portal's whole text render after
each one -- every fact of every view, one per line, then every move with the
sim's verdict and, when it refuses, its reason. Ids match by unambiguous
prefix. It is deterministic under a scripted stdin, so a script and its
output are a committed golden, and it is the surface an agent reads. See
[`src/cli/README.md`](src/cli/README.md) for the grammar.

`pnpm harness` runs all three modes: 5000 lifecycles per raising policy into
`snapshots/raising-loop.json`, 2000 nine-generation farms per disposition into
`snapshots/generations/chained-runs.json`, and 100 sampled keywords under ten
policies -- plus the access experiment -- into
`snapshots/shrine/keyword-sweep.json`. It exits non-zero if a design assertion
in any of them fails, and none currently do. The whole thing takes about
twenty-nine seconds. The first two modes run on a fixed reference keyword and
say so in their headers; `--keyword <s>` runs another creature and, like
`--policy <name>`, prints its summaries and writes nothing.

## Current status

The raising loop, the tournament ladder, the generational ratchet, the
shrine, and techniques are in: one farm, six actions (`train`, `rest`,
`feed`, `enter_tournament`, `succeed`, `advance_month`), training and fatigue
and aging systems, a technique-driven battle resolver with an emitted battle
log, a fixed calendar of ranked meets with entry fees and prizes, money, a
five-step rank ladder from E to A, a coach roster and offspring inheritance,
a frozen keyword hash that seats every creature in the game, three scripted
raising policies and four dispositions, the balance harness in three modes,
and the headless CLI. No targeting, and no graphical UI -- but the game is
playable by hand: `pnpm sim --play` reads commands from stdin and prints the
portal's text render of the whole state after each one.

**The React client is blocked on a design brief, deliberately.** The portal
half of roadmap item 9 is done and stands on its own. The client half needs
`docs/design.md`'s feel section to name a palette of four to six values, two
typefaces with roles, a layout concept, and the one memorable element. That
file is human-written and an agent must not fill it in: an agent cannot see a
screen ([ADR 0005](docs/decisions/0005-agent-cannot-see-the-game.md)), so
choosing how the game looks is the one part of this it has no business doing.
Today the section is TBD, so the work stops there rather than guessing.

**All twenty-three assertions pass.** The two technique rows that were
committed failing did so because the creature went broke around month 19 and
never fought again, so it fought its whole career knowing only its innate
blow. Fixing that took an economy fix, a ladder re-tune, a class triangle and
a re-tuned ratchet together; see "An economy the creature can stay in" below
and [ADR 0013](docs/decisions/0013-the-ladder-is-the-difficulty.md).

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

### What techniques cost, and what they did not buy

Techniques are the first feature where *how you raised it* decides *how it
fights*. Two assertions fail on the committed content, and the snapshots are
committed with `passed: false` as they are:

| Assertion | Observed | Threshold |
| --- | --- | --- |
| `no-dominant-technique-class` | 0 | >= 100 |
| `technique-access-differentiates-breeds` | 2 | >= 330 |

**The regression proof came first, and it holds.** With `techniques.json`
reduced to the innate blow alone and every opponent listing only it, every
pre-existing block of all three snapshots is identical to the file committed
before this change, number for number, and the fifty pinned resolver vectors
replay bit for bit. The plain resolver is the `power = scale, accuracy = 0,
tempo = scale` case exactly, not approximately. A creature that learned
nothing plays the game it played before.

**The first run on the shipped guesses failed five rows**, and the diagnosis
was one mistake made eight times: every shipped ward and feint was worth less
than the action it cost. A ward that spends 0.8 of an action to prevent half
a hit is worth 0.4 of an attack; a feint at `power` 700 for `tempo` 700 is
worth exactly what the innate blow is worth and adds only its accuracy. So no
class but `strike` was ever worth fighting in -- and, worse, every opponent
that adopted a style got *weaker* than it had been. The C bracket in
particular went soft enough that `rest-heavy` started clearing it, which
collapsed `train-heavy-climbs-higher` from 0.992 to 0.191.

The one tuning pass the change allows, on the new keys only, set each
technique's `power`-to-`tempo` ratio deliberately and softened the two hardest
styles in the rank B bracket when the rank A reach overshot to 0.001. Four
rows came back: `train-heavy-climbs-higher` to 0.777, `control-is-flat` to 5,
`balanced-reaches-rank-a` to 0.098, `shrine-play-differs` to 0.230. No
threshold and no pre-existing tuning key moved; `tuning.json` is untouched.

**The two new rows read 0, and the reason is not the ladder.** The first
telling of this section blamed the climb order for saturating, and that was
the symptom. The cause is in the sweep snapshot, in a field this change added
so it could not be missed again: `p50RoundsFought` is **14**, over a life of
64 months.

Walk one creature and it is obvious. It enters a meet in months 1, 2, 3, 7,
11 and 15, loses at rank C, and its purse -- 100 to start, against a 50 entry
fee it pays win or lose -- is empty by month 19. `enter_tournament` is
inapplicable from then on, so it spends the remaining 45 months training for
meets it can never enter. Its `p50TechniquesKnown` at death is 5, and it
learned all four of the non-innate ones *after its last fight*. Every creature
in the population fights its entire career knowing exactly one technique: the
innate blow.

So techniques are not a costume on a saturated ladder. They are unreachable.
No stance can differ from another when the only technique ever thrown is
`plain-blow`, and no breed's access can matter when nothing it grants is ever
used. The two rows read 0 because they are measuring a system the economy
never lets the creature reach, and they are right to.

The trap is not in the sim. It is in `meetThisMonth`, which only ever enters a
meet at the creature's own rank -- so a creature that plateaus loses, pays,
and never earns again. A player stuck at C drops to a D meet, wins it easily,
and buys another try at C. Letting the policy do that was tried here: the
creature then competes all its life, reaches rank A around month 36, and
fights its late career with a full list. It also breaks three other rows,
because with a working economy the tournament ladder turns out never to have
been the difficulty -- the purse was -- and `balanced-reaches-rank-a` goes to
1.000. Restoring the design's claims from there is a full re-tune of the
ladder against the creature's own growth curve, with the rank A range and the
train/rest trade-off moving together. That was a balance project of its own
and not that change; it landed as its own, below.

Two pieces of the groundwork did land, because the rows cannot be read without
them. `roundWins` is the share of bracket rounds a life took, and it is what
the two technique rows were read on at the time: the climb order is peak rank
with a speed tiebreak, so once a rank pins -- and 75 of 100 keywords pinned at
the calendar's floor -- it reads the same number for every stance forever, and
all nine cells of the access experiment read exactly 188. `roundsFought` is
reported beside it, and it is the number that gave the finding away. Both rows
read the climb order again now that the ladder unpins the rank; the section
below has why.

#### The ratchet row is fixed, and it was the calendar

`ratchet-does-not-regress` read -19 against a slack of 10. Nothing about the
ratchet had regressed. A creature lives about 64 months against a 12-month
year, so each successor arrives about four months later in the year than its
parent and arrival phase cycles with period three. Phase decides which meets a
creature meets, so it is worth a few points -- and because every farm in the
sample opened in month 0, phase was not noise but *perfectly correlated with
generation index*. Generation 2 was a month-8 creature in all 2000 farms and
generation 3 a month-0 one.

On the plateau it showed as a cycle rather than a curve. `always-coach` read

    517, 724, 736, 717, 729, 736, 717, 730, 736

and the worst step in it, -19, is what the row reported.

Spreading the sample across the calendar decorrelates the two: each
generation's pool covers every phase in the same proportion, so phase cancels
out of the median and a generation-to-generation difference is the ratchet's
alone. The same run now reads

    515, 730, 736, 737, 736, 736, 737, 737, 736

with a worst regression of -2, the control flat at 514, and all ten chained
rows passing. One farm read by hand is still a month-0 farm, so
`pnpm sim --generations` still agrees with `runFarm`. No threshold and no
`tuning.json` key moved. ADR 0012 has the reasoning.

One measurement worth recording: the whole harness now takes about 21 seconds
at the defaults, against 14 before. The sweep grew from 3 to 7.5 seconds (three
more policies and the access experiment) and chained from 9 to 13 (battles run
longer once wards and cheap tempo are in play). `--keywords` is the knob the
design named, but it only touches the sweep, so lowering it would cost sample
quality for about two seconds and still not reach eighteen. The measurement is
reported instead.

### An economy the creature can stay in, and a ladder that is the difficulty

`p50RoundsFought` read **14** against a 64-month life. It reads **52** now,
and all twenty-three assertions pass. Five things moved, and they had to move
together; [ADR 0013](docs/decisions/0013-the-ladder-is-the-difficulty.md) has
the reasoning and this is what it bought.

| Assertion | Before | After | Threshold |
| --- | --- | --- | --- |
| `no-dominant-technique-class` | 0.000 | 0.120 | >= 0.10 |
| `technique-access-differentiates-breeds` | 0.002 | 0.786 | >= 0.33 |
| `balanced-reaches-rank-a` | 0.098 | 0.238 | 0.05 to 0.40 |
| `train-heavy-climbs-higher` | 0.777 | 0.874 | >= 0.33 |
| `shrine-play-differs` | 0.230 | 0.360 | >= 0.2 |
| `shrine-ceilings-differ` | 0.480 | 0.661 | >= 0.25 |

**The policy stops trapping the creature.** `meetThisMonth` now falls back to
the highest meet below the creature's rank it can afford, and only when it
cannot afford the cheapest meet at its own rank. The guard is the whole rule:
without it a creature with a meet below it every month farms that meet forever
and never trains, which trades one broken extreme for the other.

**The ladder becomes the difficulty.** With a working purse
`balanced-reaches-rank-a` went to 1.000: the economy had been the entire
brake. Rank A is gated by the B bracket and not the A one -- promotion needs a
win at your own rank and `crown-meet` is rank A, so it promotes nobody -- so
the rescale is per rank and the B bracket is where it counts: E unchanged,
D +10%, C +45%, B +54%, A +52%. The trade-off is now carried by the C bracket
rather than the A one: train-heavy reaches B, rest-heavy stalls at C, and
`train-heavy-climbs-higher` reads 0.874 where it read 0.777 with both policies
reaching A and only the speed between them.

**`bypass` closes the class triangle.** A ward stops a share of whatever lands
next, so the bigger the blow the more the brace was worth, and without a way
through it the class that hits hardest is the class a warder most wants to
meet. `strike` was the decided best stance for nobody. `bypass` is an
attack's share of a held ward it drives through; a strike carries one and a
feint does not. `bypass` 0 is the plain case exactly, so the innate-only bound
still holds and the fifty pinned resolver vectors still replay bit for bit.

**A breed's kit points at a stance.** Each breed now has one exclusive
technique in each class beside the innate blow, weighted so a different class
is its best: the loam-strider wards, the ashvane strikes, the mirefox feints.
Content validation rejects a breed with nothing in a class, because selection
falls through and such a breed would fight two of its three stances
identically -- the liveness row would be reading a tie as a preference. The
thresholds are cut too: the reference creature used to learn all four of its
techniques after its last fight and now knows its whole kit by month 13.

**A drill has to be worth choosing.** `shrine-play-differs` collapsed to 0.08
with `stone-haul` the decided best drill for 77 of 100 keywords. Damage is
`might - guardWeight x guard` floored at 1, so a creature that trains no might
deals one point a hit whatever else it has -- `ridge-circuit` and `puzzle-box`
could not promote past C at all, and no affinity band of any width flips a
choice between a drill that works and one that cannot. Both now carry 2 of
their 14 points in might, keep their identity in the 6-point stat, and the
race reads 45 keywords for `stone-haul` against 36 for `ridge-circuit`.

Two things are worth knowing about the cost. `tuning.json` moved for the first
time since the ratchet landed, and not for the ratchet's sake: a ladder that
is the difficulty costs a life some of its training months, which cost
coaching its lead over combining and cost the chain the perfect-climb share
the climb assertion's ceiling clause needs. `coach.perPoint`,
`coach.perStatCap`, `coach.totalCap` and `combine.inheritance` are re-tuned
together, both bounds invariant 7 names still hold, and
`ratchet-stays-under-the-cap` still reads 0. And the economy is now tight
rather than rich: the reference creature's purse ends at a median of 160
against a start of 100, where it ended at 20 before and at 1440 with the
policy fix alone and no ladder behind it.

The open question the ratchet section left -- by generation 2 every creature
under `coach-then-combine` sits at the calendar's floor, so rank stops
carrying information -- is still open, and is now what the climb assertion's
ceiling clause exists to handle rather than a reason to build a taller ladder.

## Roadmap

1. ~~Sim core + deterministic replay + seeded RNG. No UI.~~ Done for the
   raising loop, the tournament ladder, and the prestige ratchet.
2. ~~Content schema + validator.~~ Done for breeds, drills, foods,
   tournaments, techniques, and tuning.
3. ~~Balance harness with three player policies and distribution assertions,
   wired into CI before there is a playable game.~~ Done.
4. ~~Battles, tournaments, money, and rank.~~ Done: a technique-driven battle
   resolver, a twelve-meet calendar, entry fees and prizes, and the E-to-A
   ladder. Targeting is not in it.
5. ~~The prestige ratchet: coaching, combining, and a farm that outlives its
   creature.~~ Done and measured: all ten chained assertions pass.
6. ~~The shrine: a frozen keyword hash, bounded bands, and a sweep that can
   say whether a keyword decides a game.~~ Done and measured: all six sweep
   assertions pass, and the ceiling and play rows say the shrine is not
   decorative.
7. ~~Techniques: content, learning, stances, wards, and the emitted battle
   log.~~ Built and measured. The two technique rows it left failing are
   item 8's.
8. ~~An economy the creature can stay in, and a ladder that is the
   difficulty.~~ Done and measured: the rank-drop fallback, the ladder
   re-tune, the `bypass` field, per-breed technique kits, drills worth
   choosing, and a re-tuned ratchet. All twenty-three assertions pass, and
   the median life fights fifty-two rounds instead of fourteen.
9. Ugly text/web UI over the CLI API. **Half done.** The portal half is in:
   `src/portal` (the session, the save, the frozen canonical keyword, the
   move enumeration, the views, the text renderer), six curated scenes with a
   committed text golden each, and `pnpm sim --play` -- a playable game, on
   stdin, that an agent can read. The React half waits on a human-written
   design brief in `docs/design.md`; see below.
10. Content scale-up.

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
