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
- No numeric literals. Every balance constant lives in
  `src/content/data/tuning.json` and arrives as an argument.

Public surface for clients is `index.ts`. `src/web` may import nothing else
from here.

| File | Responsibility |
| --- | --- |
| `rng.ts` | Seeded PRNG wrapper over pure-rand. Pure functions: `(rng) -> [value, rng]`. |
| `math.ts` | Integer division and clamping. The whole of the fixed-point toolkit. |
| `state.ts` | The `State` type and `Coach`. Serializable, versioned, plain data. `newborn` builds an arriving creature; `initialState` and every succession use it. |
| `actions.ts` | The `Action` union. Everything the player, a policy, or the clock can do. |
| `reduce.ts` | `reduce(state, action, content)`. Total: an inapplicable action returns the input state by reference. Dispatches to `systems/`. |
| `replay.ts` | `replay(seed, actions)`. Folds `reduce` over an action log. |
| `systems/` | One module per mechanic. Pure functions on state slices. |

Inside `systems/`, `battle.ts` resolves one battle between two stat blocks
from the RNG state and returns a winner; `tournament.ts` runs a bracket,
charges the fee, pays the prize, and promotes; `coaching.ts` values a retired
creature as a coach and seats it; `combine.ts` gives an offspring its share of
its parent's trained surplus.

The state is the farm, not the creature (ADR 0008). It carries a `generation`
counter, an `arrival` month, and a `coaches` roster alongside the single
`creature` slice, and `succeed` is the one action a dead creature admits: it
retires that creature and seats its successor in one step, at no month and no
RNG draw. Death stays absorbing for a creature -- nothing revives one -- and
stops being absorbing for a farm.

**`month` is the farm's clock and `month - arrival` is the creature's age.**
They are the same number only for the farm's first creature, and confusing
them is the bug ADR 0009 exists to record: anything phased off `month` drifts
generation to generation. Use `creatureAge(state)`. A succession moves
`arrival` to the current month and resets the purse to `money.initial`, so
each creature's economy is its own.
