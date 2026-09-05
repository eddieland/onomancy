# Onomancy

An incremental-style creature-raising sim. You raise one creature at a time
on a farm through a monthly regimen of training, rest, and feeding. Stress
and fatigue accumulate and eat into a finite lifespan. You enter tournaments
for money and rank. When a creature ages out you retire it as a coach or
combine it into stronger offspring, and the next run goes faster.

Lifespan is the run length. Coaching and combining are the prestige ratchet.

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
pnpm harness                                         # Monte Carlo, writes snapshots/

pnpm typecheck
pnpm lint          # includes the src/sim purity rules
pnpm boundaries    # dependency-cruiser
pnpm test          # vitest + fast-check
pnpm check         # all of the above plus spec validation
```

`pnpm sim` prints one line per month -- regimen, tournament result, food, the
six stats, the meters, lifespan, rank, and money -- then a summary with the
lifetime, the peak rank, the month each rank was first held, the final purse,
and the final stat total. `pnpm harness` runs 5000 lifecycles per policy,
writes `snapshots/raising-loop.json`, and exits non-zero if a design
assertion fails. It takes about two seconds.

## Current status

The raising loop and the tournament ladder are in: one creature, five actions
(`train`, `rest`, `feed`, `enter_tournament`, `advance_month`), training and
fatigue and aging systems, a deterministic stat-based battle resolver, a fixed
calendar of ranked meets with entry fees and prizes, money, a five-step rank
ladder from E to A, three scripted policies, the balance harness, and the
headless CLI. No techniques or targeting, no coaching or combining, no UI.

Rank, not the stat sum, is now the harness's primary measure of a build. The
harness asserts five things: train-heavy lives shorter, climbs higher, and
ends stronger than rest-heavy, all at Cliff's delta 0.33; between 5% and 40%
of `balanced` runs reach rank A; and no run's purse outruns invariant 4's
curve. All five pass on the committed tuning.

Every battle, tournament, and money constant shipped here is a starting
guess, and the snapshot says as much. Two things in it are findings, not
design: `balanced` still outlives and outgrows the other policies, and the
rank E and D brackets are soft enough that every policy is rank C by month 2,
so the ladder only starts biting at C. Both wait on a real tuning pass.

## Roadmap

1. ~~Sim core + deterministic replay + seeded RNG. No UI.~~ Done for the
   raising loop and the tournament ladder; the prestige ratchet is not in it
   yet.
2. ~~Content schema + validator.~~ Done for breeds, drills, foods,
   tournaments, and tuning. Techniques are still empty.
3. ~~Balance harness with three player policies and distribution assertions,
   wired into CI before there is a playable game.~~ Done.
4. ~~Battles, tournaments, money, and rank.~~ Done: a stat-based battle
   resolver, a twelve-meet calendar, entry fees and prizes, and the E-to-A
   ladder. Techniques and targeting are not in it.
5. Ugly text/web UI over the CLI API.
6. Content scale-up.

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
