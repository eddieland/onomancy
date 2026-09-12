# src/sim

The pure, deterministic, tick-based simulation core. The whole game is
`reduce(state, action) -> state`.

Rules (enforced by ESLint and dependency-cruiser, restated in AGENTS.md):

- Imports only from `src/sim`, `src/content`, and `pure-rand`. pure-rand 8
  has no root export; import subpaths such as
  `pure-rand/generator/xoroshiro128plus` and `pure-rand/distribution/uniformInt`.
- No I/O, no `Date`, no `Math.random`, no `console`, no `async`.
- Time is an input. Randomness comes from the seeded RNG in `rng.ts`, which
  is threaded through state.
- Integer or fixed-point arithmetic only. `Math.pow`, `Math.exp`, `Math.log`
  and trig are banned because they are not bit-identical across engines.
- No numeric literals, with exactly one exception: `hash.ts`, whose constants
  are the frozen shrine hash's algorithm and not balance (ADR 0010). Every
  balance constant lives in `src/content/data/tuning.json` and arrives as an
  argument.
- **Do not edit `hash.ts`.** The shrine hash is frozen. A different hash is a
  new exported function with a new `SHRINE_VERSION` beside it, never an edit
  to the one that shipped: every keyword a player has shared depends on it.

Public surface for clients is `index.ts`. `src/web` may import nothing else
from here.

| File | Responsibility |
| --- | --- |
| `rng.ts` | Seeded PRNG wrapper over pure-rand. Pure functions: `(rng) -> [value, rng]`. |
| `math.ts` | Integer division and clamping. The whole of the fixed-point toolkit. |
| `hash.ts` | The shrine's frozen digest: `keywordDigest`, the lane expander, and the map from a lane onto a band. Never edited (ADR 0010). |
| `state.ts` | The `State` type, `Coach`, and the re-exported `Origin`. Serializable, versioned, plain data. `newborn` builds an arriving creature from its origin; `initialState` and every succession use it. |
| `actions.ts` | The `Action` union, and `applicability`: whether `reduce` would do anything, with the clause that refused. |
| `reduce.ts` | `reduce(state, action, content)`. Total: an inapplicable action returns the input state by reference. Dispatches to `systems/`. |
| `replay.ts` | `replay(seed, keyword, actions)`. Folds `reduce` over an action log. |
| `systems/` | One module per mechanic. Pure functions on state slices. |

Inside `systems/`, `techniques.ts` says what a breed arrives knowing, what a
month of training taught, and which technique comes out this action;
`battle.ts` resolves one battle between two combatants from the RNG state and
returns a winner, and narrates the same battle from the same loop;
`tournament.ts` runs a bracket, charges the fee, pays the prize, promotes, and
narrates the meet; `coaching.ts` values a retired creature as a coach and
seats it; `combine.ts` gives an offspring its share of its parent's trained
surplus.

**The sim narrates; the renderer paces** (ADR 0011). A battle log is a pure
function of the state before an action and the action, produced on demand by
`narrateBattle` and `narrateTournament` and never stored: no field of `State`
holds a log or an event, and no value anywhere in the sim encodes timing,
frames, or position. A log is a sequence of semantic beats in logical order
with unitless magnitudes, and the order of the events is the only temporal
information in it. `resolveBattle` and `narrateBattle` are one loop
parameterised by a sink, so the outcome and the telling cannot disagree.

**Derived values are functions, never fields.** Five of them are on the
public surface because something above the sim needs them and nothing else
may compute them a second time: `coachBonus` and `contribution` (what a
roster is worth in the gym), `offspringStats` (what an heir starts with),
`applicability` (whether an action would do anything, and which clause
refused when it would not), `techniqueProspects` (what this creature's breed
may still learn, on which drill, and how far off each threshold is), and
`calendar` (every meet with the months until it next falls). Each is a pure
function of its arguments, each is tested against the mechanic it must agree
with -- prospects against `learnTechniques`, the calendar against the entry
check, applicability against `reduce`'s own identity -- and none of them is a
field of `State`.

The last three exist because a screen asked for them, which is the rule ADR
0014 sets: a thing that is true of a state under content is a game fact and
belongs here even when only a client wants it, because a client that derived
it instead would be the second copy of a rule nobody is measuring. Arranging
those facts for a screen is the portal's job and not this layer's.

The state is the farm, not the creature (ADR 0008). It carries a `generation`
counter, an `arrival` month, and a `coaches` roster alongside the single
`creature` slice, and `succeed` is the one action a dead creature admits: it
retires that creature and seats its successor in one step, at no month and no
RNG draw. Death stays absorbing for a creature -- nothing revives one -- and
stops being absorbing for a farm.

**The shrine is the only door.** Every creature the sim seats comes from
`consultShrine(keyword, content)`: `initialState(seed, keyword, content)` for
the first and `succeed(legacy, keyword)` for every one after it. There is no
entry point that takes a breed id or a caller-supplied origin, because either
would make the shrine a suggestion. The keyword decides who arrives and the
seed decides how the dice fall -- the shrine touches no RNG, so those two
inputs stay independent and the stream is still the seed's alone.

A creature carries its whole reading in `creature.origin`: the shrine version,
the keyword, the breed id, its own base stats and affinities, and its starting
lifespan. Training reads that affinity, `combine` reads that base, and a
disposition policy reads that keyword to name the successor -- a policy is a
pure function of the state, so anything it cannot read from the state it
cannot know (ADR 0009).

**`month` is the farm's clock and `month - arrival` is the creature's age.**
They are the same number only for the farm's first creature, and confusing
them is the bug ADR 0009 exists to record: anything phased off `month` drifts
generation to generation. Use `creatureAge(state)`. A succession moves
`arrival` to the current month and resets the purse to `money.initial`, so
each creature's economy is its own.
