# src/sim/systems

One module per mechanic. Each exports pure functions that take a state
slice, tuning, and (where needed) the RNG, and return a new slice.

| Module | Mechanic |
| --- | --- |
| `training.ts` | Monthly regimen: stat gains. Technique acquisition later. |
| `fatigue.ts` | Every meter: fatigue, stress, fullness, weight. Accumulation, recovery, and the passive month step. |
| `aging.ts` | Lifespan drain. The only writer of `lifespan`, and it only subtracts. |
| `battle.ts` | Deterministic battle resolver. Types only so far: `BattleEvent`, `BattleLog`. |
| `tournament.ts` | Brackets, entry, payouts, rank. |
| `coaching.ts` | The coach roster: what one retiree is worth per stat, the roster's capped bonus, and seating or replacing an entry. |
| `combine.ts` | Offspring stats: a newborn of the named breed plus the inherited share of its parent's trained surplus. |

`training.ts`, `fatigue.ts`, `aging.ts`, `tournament.ts`, `coaching.ts`, and
`combine.ts` are implemented. `battle.ts` fixes the battle event vocabulary
alongside the resolver.

`coaching.ts` and `combine.ts` are the prestige ratchet, and both are bounded
by content rather than by the stat cap (AGENTS.md invariant 7): the coach
bonus is capped per coach and again across the roster, and the inheritance
fraction is validated strictly below `scale`. Neither draws from the RNG, so a
succession costs no draw and replay crosses generations unchanged.

The coach term enters the gain in `training.ts` and nowhere else. With an
empty roster it is zero and the formula is the pre-ratchet one bit for bit,
which is why the single-lifecycle snapshot moved only in `tuningVersion` when
the ratchet landed.
