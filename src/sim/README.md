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
| `state.ts` | The `State` type. Serializable, versioned, plain data. |
| `actions.ts` | The `Action` union. Everything the player, a policy, or the clock can do. |
| `reduce.ts` | `reduce(state, action, content)`. Total: an inapplicable action returns the input state by reference. Dispatches to `systems/`. |
| `replay.ts` | `replay(seed, actions)`. Folds `reduce` over an action log. |
| `systems/` | One module per mechanic. Pure functions on state slices. |

Inside `systems/`, `battle.ts` resolves one battle between two stat blocks
from the RNG state and returns a winner; `tournament.ts` runs a bracket,
charges the fee, pays the prize, and promotes. `coaching.ts` and `combine.ts`
are still placeholders.
