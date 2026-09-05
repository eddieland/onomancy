# src/sim/systems

One module per mechanic. Each exports pure functions that take a state
slice, tuning, and (where needed) the RNG, and return a new slice.

| Module | Mechanic |
| --- | --- |
| `training.ts` | Monthly regimen: stat gains, technique acquisition. |
| `fatigue.ts` | Stress and fatigue accumulation and recovery. |
| `aging.ts` | Lifespan drain. Must be monotonically decreasing. |
| `battle.ts` | Deterministic battle resolver. |
| `tournament.ts` | Brackets, entry, payouts, rank. |
| `coaching.ts` | Retire a creature as a coach; the prestige ratchet. |
| `combine.ts` | Fuse retired creatures into stronger offspring. |

Nothing here is implemented yet. Each file is a placeholder with a doc
comment stating its contract.
