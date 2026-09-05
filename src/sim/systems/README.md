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
| `coaching.ts` | Retire a creature as a coach; the prestige ratchet. |
| `combine.ts` | Fuse retired creatures into stronger offspring. |

`training.ts`, `fatigue.ts`, and `aging.ts` are implemented. `battle.ts`
fixes the battle event vocabulary and nothing else. The rest are placeholders
with a doc comment stating their contract.
