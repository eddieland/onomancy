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
deterministically to a breed and starting characteristics. That is a pure
hash, not a language model call, so it is free, offline, and replayable.

## Architecture in brief

The settled decisions live as ADRs in [`docs/decisions/`](docs/decisions/).
The short version:

1. **Deterministic headless sim core.** Pure, tick-based, seeded PRNG
   (pure-rand). No wall clock, no `Math.random`, integer math. Time is an
   input.
2. **Everything is an action.** The game is `reduce(state, action)`. A replay
   is `(seed, Action[]) -> State` and must be bit-identical.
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
pnpm sim --seed 42 --policy train-heavy --years 6    # capped at six years
pnpm sim --seed 42 --generations 3 \
         --disposition coach-then-combine            # three creatures, one farm
pnpm harness                                         # Monte Carlo, writes snapshots/
pnpm harness --mode single                           # one creature per run only

pnpm typecheck
pnpm lint          # includes the src/sim purity rules
pnpm boundaries    # dependency-cruiser
pnpm test          # vitest + fast-check
pnpm check         # all of the above plus spec validation
```

`pnpm sim` prints one line per month -- regimen, tournament result, food, the
six stats, the meters, lifespan, rank, and money -- then a summary with the
lifetime, the peak rank, the month each rank was first held, the final purse,
and the final stat total. With `--generations` it drives a whole farm: a
`succession:` line marks each retirement, every creature gets its own summary
with ages from its own arrival, and a per-generation table closes the run.

`pnpm harness` runs both modes: 5000 lifecycles per raising policy into
`snapshots/raising-loop.json`, then 2000 nine-generation farms per disposition
into `snapshots/generations/chained-runs.json`. It exits non-zero if a design
assertion in either fails, and it currently does -- see "Current status". The
whole thing takes about eleven seconds.

## Current status

The raising loop, the tournament ladder, and the generational ratchet are in:
one farm, six actions (`train`, `rest`, `feed`, `enter_tournament`, `succeed`,
`advance_month`), training and fatigue and aging systems, a deterministic
stat-based battle resolver, a fixed calendar of ranked meets with entry fees
and prizes, money, a five-step rank ladder from E to A, a coach roster and
offspring inheritance, three scripted raising policies and four dispositions,
the balance harness in two modes, and the headless CLI. No techniques or
targeting, no UI.

Rank, not the stat sum, is the harness's primary measure of a build. The
single-lifecycle mode asserts five things: train-heavy lives shorter, climbs
higher, and ends stronger than rest-heavy, all at Cliff's delta 0.33; between
5% and 40% of `balanced` runs reach rank A; and no run's purse outruns
invariant 4's curve. All five pass on the committed tuning.

Every battle, tournament, and money constant shipped here is a starting
guess, and the snapshot says as much. Two things in it are findings, not
design: `balanced` still outlives and outgrows the other policies, and the
rank E and D brackets are soft enough that every policy is rank C by month 2,
so the ladder only starts biting at C. Both wait on a real tuning pass.

### The chained harness is red, and that is the finding

`pnpm harness` exits non-zero. Seven of the ten chained assertions pass; three
fail, and `snapshots/generations/chained-runs.json` is committed with
`passed: false` on each rather than with a threshold moved to hide it:

- **`control-is-flat`**: observed 17, threshold 10. Under `no-ratchet` the
  farm keeps nothing, so every generation should end where generation 0 did.
  It does not: generation 0's median final stat total is 554 and generation
  1's is 571.
- **`ratchet-climbs`**: observed -835, threshold 0. Under
  `coach-then-combine`, generation 3 climbs *worse* than generation 2 even
  though it is 171 stat points stronger.
- **`ratchet-does-not-regress`**: observed -56, threshold -10. Under
  `always-coach`, generation 2's median stat total is 56 points below
  generation 1's.

All three have one cause, and it is not the ratchet. **A farm's month counter
never resets, and two things are phased off it.** The reference raising policy
picks its drill by how many training months have already happened *on the
farm*, so generation 1 starts its life on the fourth drill rather than the
first; different early stats mean different early meets, which is the
17-point control drift and, through it, the `always-coach` regression (its
generation 2 reaches rank A, and so spends about three more months of its
life competing and two fewer training). And the calendar has the same problem from
the other end: a strong creature enters more meets, pays for them in fatigue,
and dies at 69 months instead of 72, so its successor arrives three months
out of phase with the ladder and its perfect-climb age goes from 4 to 7. That
is the -835.

The design anticipated the second half of this ("it will drift the day
lifetimes stop dividing the calendar year, which is a confound worth failing
on") and the control assertion exists to catch exactly this class of thing.
It caught it.

It cannot be fixed from `tuning.json`. The control never coaches and never
combines, so `coach.*` and `combine.*` -- the only keys this change was
allowed to move -- cannot touch it at all; loosening the coach caps was tried
and made things worse, breaking `combining-leads-somewhere` while leaving all
three failures in place. The fix is to phase the cadence off each creature's
own arrival rather than off the farm's clock, and that needs the arrival month
in the state, which is a design decision (`openspec/`, D1) and a separate
change. Until then CI's harness step stays red.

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
   creature.~~ Mechanically done and measured. Three of the chained
   assertions fail on a confound the control caught; see "Current status".
6. Take the farm clock out of the reference policy's cadence, so the chained
   assertions measure the ratchet and not the calendar.
7. Ugly text/web UI over the CLI API.
8. Content scale-up.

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
