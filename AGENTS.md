# AGENTS.md

Constraints for anyone, human or agent, working in this repo. Short on
purpose. The README has the prose; the ADRs in `docs/decisions/` have the
reasoning.

## Invariants

These must hold for every state reachable by any action sequence. They are
(or will be) property tests and harness assertions, not guidelines.

1. **Replay determinism.** `replay(seed, keyword, actions)` is bit-identical
   across runs and machines. The shrine is an integer function of the keyword
   and content and never touches the RNG, so the stream is still the seed's
   alone (ADR 0010).
2. **Lifespan is monotonically decreasing.** No action, item, or system may
   increase a creature's remaining lifespan. Stated per creature: the
   property compares consecutive states whose `generation` is equal, and a
   successor starts at its own origin's `lifespanMonths` -- its breed's plus
   the shrine's offset (ADR 0008, ADR 0010).
   A creature's age is `month - arrival`, never `month` (ADR 0009).
3. **Stats never exceed their cap.** Caps come from `tuning.json`.
4. **No unbounded currency growth.** Money is bounded by a curve defined in
   `tuning.json`: every reachable state satisfies
   `0 <= money <= money.initial + month * money.boundPerMonth`. Content
   validation rejects a prize above `money.boundPerMonth`, a property test
   checks the curve over random action sequences, and the harness asserts it
   on every run.
5. **The reducer is total.** Every `(state, action)` yields a state.
   `reduce` never throws; an inapplicable action returns the input state by
   reference.
6. **Death is absorbing.** Once a creature's lifespan reaches 0, every
   action other than `succeed` is the identity, `advance_month` included.
   `succeed` replaces the dead creature and never revives it: no reachable
   state holds a creature whose lifespan rose from 0, and the dead creature
   persists only as an immutable coach entry or as the surplus its offspring
   inherited (ADR 0008).
7. **The ratchet is bounded.** The coach bonus on any stat never exceeds
   `coach.totalCap`, and an offspring's surplus over its own base never
   exceeds its parent's surplus over the parent's own base. Content validation
   rejects `combine.inheritance >= scale` and `coach.totalCap > scale`,
   property tests check both bounds over random states, and the harness
   asserts that the generational curve decelerates.

## Boundary rules

Enforced by `pnpm lint` and `pnpm boundaries`. If you need to break one,
the rule is wrong; change the rule in a separate commit with an ADR.

- `src/sim` imports only from `src/sim`, `src/content`, and `pure-rand`.
- `src/sim` does no I/O. No `Date`, `Date.now`, `performance.now`,
  `Math.random`, `crypto`, `console`, `process`, `fetch`, timers, or `async`.
  Time is an input to the reducer.
- `src/sim` uses integer or fixed-point math. `Math.pow`, `Math.exp`,
  `Math.log`, and trig are banned: they are not bit-identical across engines.
- No numeric literals in `src/sim` other than -1, 0, 1, 2, with exactly one
  exception: `src/sim/hash.ts`, whose constants are the frozen shrine hash's
  algorithm and not balance (ADR 0010). Every balance constant lives in
  `src/content/data/tuning.json` and arrives as an argument.
- No sim value encodes timing, frames, or position, and no field of `State`
  holds a battle log or an event: a log is a pure function of the state
  before an action and the action (ADR 0011). The sim narrates; the renderer
  paces.
- No game logic in `src/web`. The web client dispatches actions and renders
  state. It imports the sim only through `src/sim/index.ts`.
- No game logic in `src/portal` either. The portal arranges facts the sim
  derives and derives none of its own: a thing that is true of a state under
  content is a sim query, and only its arrangement is the portal's (ADR
  0014). `src/portal` imports `src/sim/index.ts`, `src/content/schema`, and
  zod, and nothing else -- no DOM, no React, no Node built-in, no harness,
  no policy, no CLI. It does no I/O and holds no `Date`, `crypto`, timer,
  `fetch`, `console`, `process`, or `async`.
- No string literal in `src/portal` or `src/web` equals a content id, a stat
  id, a rank id, a technique class, or an intensity. Those arrive from
  content and from the schema.
- `src/web` never constructs an action. Every move on screen is one the
  portal enumerated, so no object literal in the client carries a `type`
  from the action union.
- `src/content` imports nothing from the rest of `src/`.
- Layering is `web -> cli -> harness -> policies -> sim -> content`, with
  `cli -> portal -> sim` beside it: the CLI's play mode and the web client
  are clients of the portal, and nothing below the CLI imports it. Lower
  never imports higher.

## Workflow rules

- **No tuning change lands without running the balance harness and
  committing the updated snapshot diff.** The snapshot is the review.
- Run `pnpm check` before pushing. CI runs every gate `pnpm check` runs, in
  the same order, and then the balance harness and the check that the
  harness left `snapshots/` clean. Those last are CI-only because
  `pnpm harness` writes to the working tree, and a gate that edits tracked
  files is a bad local default; you run it deliberately when tuning changes,
  per the rule above. A new gate goes in both sets or neither.
- Do not edit `docs/design.md`. It is human-written.
- Do not edit `src/sim/hash.ts`; the shrine hash is frozen (ADR 0010), a
  new hash is a new version beside it.
- Do not edit files in `snapshots/` by hand.
- No Tecmo names, assets, breeds, or terms. All content is original.

## Specs: what goes where

- **OpenSpec** (`openspec/`, `/opsx:propose`) for feature-shaped work with a
  clear done condition: battle resolver, combine system, save migration.
  OpenSpec reads this file; keep it current.
- **`docs/design.md`**, hand-written, for vision and feel. Not
  agent-managed.
- **Balance changes get no spec.** They get a `tuning.json` diff plus a
  harness snapshot diff.
- **ADRs** (`docs/decisions/`) for architectural decisions. Short.

## Balance targets

Each range becomes a harness assertion on the distribution across policies,
and this table is the source of truth for those assertions. Thresholds that
are asserted are mirrored in `src/harness/targets.ts`; change them together.

Most rows are still TBD: they need mechanics that do not exist yet (coaching,
combining) or a real tuning pass. Three of the asserted rows are the
train/rest trade-off, in Cliff's delta of train-heavy against rest-heavy.
0.33 is the conventional medium effect size. Peak rank is the primary
measure of a build and the final stat total is secondary: a stat sum cannot
tell whether 700 pace and 200 might beats the reverse, and rank can.

The seven ratchet rows are the chained harness's, and all ten chained
assertions pass on the committed tuning. `ratchet-does-not-regress` read -19
against a slack of -10 until ADR 0012: every farm in the sample opened in
month 0, so arrival phase was perfectly correlated with generation index and
the calendar read as a ratchet effect. Spreading the sample across the year
decorrelates them and the row reads -4. That is the second confound the
chained mode has caught, after the one ADR 0009 fixed, and like that one it
moved no threshold and no tuning key.

The chained tuning keys did move once, in ADR 0013, and not for the ratchet's
sake: a ladder that is the difficulty costs a life some of its training
months, which cost coaching its lead over combining and cost the chain the
perfect-climb share the climb assertion's ceiling clause needs.
`coach.perPoint`, `coach.perStatCap`, `coach.totalCap` and
`combine.inheritance` were re-tuned together, and both bounds invariant 7
names still hold.

The eight shrine rows are the keyword sweep's, and they are what say whether a
keyword decides a game or a costume. The uniformity row is not tunable: the
hash is frozen (ADR 0010), so a failure there is a bug in `src/sim/hash.ts`
and not a balance finding. The other asserted rows respond to the `shrine.*`
bands and to nothing else. All six pass on the committed tuning.

The four technique rows are the techniques change's. Two are asserted and
both are read on the sweep's stance policies rather than on the reference
creature: liveness says no technique class sweeps the population, and the
access row says no breed's technique list is a costume on its stat block.
Both are read on the climb order. ADR 0012 read them on rounds won because a
pinned rank told two stances apart badly; ADR 0013 unpins the rank, and with
the ladder as the difficulty it is rounds won that goes flat instead -- a
creature that outgrows its bracket is promoted into a harder one and wins the
same share of what it meets. The learning share and the rounds fought are
reported.

Both asserted technique rows now pass, and the rounds-fought row is why. It
used to read **fourteen** bracket rounds over a sixty-four month life: the
creature went broke around month 19, `enter_tournament` was inapplicable from
then on, and it learned every technique it knew after its last fight. It now
reads **fifty-two**. ADR 0013 has the economy fix, the ladder re-tune, the
`bypass` field that closes the class triangle, and the per-breed kits behind
those numbers.

Rows marked "reported" are read off the committed snapshot and are not
gates. They move with any tuning change; they are here so a later pass has a
starting point, not because the current value is right.

| Metric | Target range | Status |
| --- | --- | --- |
| Lifespan (months), balanced policy, run 1 | TBD | not asserted |
| Lifespan (months), spread across policies | TBD | not asserted |
| Months to first tournament win, run 1 | 1, every policy | reported, not asserted |
| Run N+1 speedup over run N (Cliff's delta, climb order, coach-then-combine) | >= +0.33 | asserted |
| Peak stat as fraction of cap, run 1 | TBD | not asserted |
| Money at end of run, as multiple of starting money | 0.1 to 10.5, median 1.6 (balanced) | reported, not asserted |
| Fraction of runs ending in bankruptcy, cautious policy | TBD | not asserted |
| Greedy policy lifespan penalty vs. balanced | TBD | not asserted |
| Fraction of balanced runs reaching rank A | 0.05 to 0.40 | asserted |
| Train/rest trade-off effect size, lifetime (Cliff's delta, train-heavy vs. rest-heavy) | <= -0.33 | asserted |
| Train/rest trade-off effect size, peak rank (Cliff's delta, train-heavy vs. rest-heavy), primary | >= +0.33 | asserted |
| Train/rest trade-off effect size, final stat total (Cliff's delta, train-heavy vs. rest-heavy), secondary | >= +0.33 | asserted |
| Ratchet generations (the climb assertion covers generations 0 to G-1) | 6 | asserted |
| Ratchet ceiling share (perfect-climb share at which "improve" becomes "hold") | 0.9 | asserted |
| Ratchet minimum lead (final stat total, median, points) | 25 | asserted |
| Ratchet decay, second half of the chain over the first (final stat total) | <= 0.5 | asserted |
| Ratchet slack (points) | 10 | asserted |
| Ratchet cap-hit fraction, any generation | <= 0.05 | asserted |
| Shrine breed uniformity (chi-square significance, hash and short samples) | 0.01 | asserted |
| Shrine floor rank | C | asserted |
| Shrine floor share (a keyword's balanced runs reaching the floor rank, minimum over keywords and over breed floor corners) | >= 0.5 | asserted |
| Shrine effect size (Cliff's delta for two keywords or two policies to count as different) | 0.33 | asserted |
| Shrine ceiling spread (share of keyword pairs differing on the climb order, balanced) | >= 0.25 | asserted |
| Shrine contrarian share (keywords whose decided best drill is not the modal one) | >= 0.2 | asserted |
| Shrine noise floor (keywords whose own even and odd seed halves differ at the effect size) | 0.03, against a 0.66 pair share | reported, not asserted |
| Technique class liveness (share of sampled keywords whose decided best stance is each class, on the climb order, minimum over classes) | >= 0.10 | asserted |
| Technique access effect size (Cliff's delta on the climb order, same stats under own vs. another breed's access, minimum over breeds of the maximum over other breeds) | >= 0.33 | asserted |
| Bracket rounds fought per life (median over sampled keywords, balanced) | 52 against a 62-month life | reported, not asserted |
| Technique learning share (share of balanced runs knowing each non-innate technique at death) | 1.0 for the three the reference breed can learn, 0.0 for the six it cannot | reported, not asserted |
| Shrine cadence preference (decided share, and contrarian share against the modal cadence) | 0.84 decided, 0.00 contrarian | reported, not asserted |

## What NOT to build (YAGNI)

- **No monorepo.** No pnpm workspaces, project references, or per-package
  tsconfigs. Directories plus dependency-cruiser are the boundary.
- **No big-number library** until f64 actually overflows in the harness.
- **No second renderer** until the first has played a life.
- **No LLM at runtime.** It breaks determinism, replay, and the cost model.
  The shrine is a hash.
- **No multiplayer.**
- **No save-format speculation** beyond a `version` field on state and
  content.

## Toolchain

TypeScript strict, Node 22, pnpm (no workspaces), Vitest, fast-check, zod,
pure-rand, dependency-cruiser, ESLint. Web: Vite + React + Tailwind.
