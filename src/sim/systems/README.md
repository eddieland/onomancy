# src/sim/systems

One module per mechanic. Each exports pure functions that take a state
slice, tuning, and (where needed) the RNG, and return a new slice.

| Module | Mechanic |
| --- | --- |
| `shrine.ts` | The reading: a keyword's digest plus the `shrine` bands become the origin a creature arrives with. Draws no RNG. |
| `training.ts` | Monthly regimen: stat gains, at the creature's own affinity. |
| `techniques.ts` | What a breed arrives knowing, what a month of training taught, and which technique a side uses this action. Draws no RNG. |
| `fatigue.ts` | Every meter: fatigue, stress, fullness, weight. Accumulation, recovery, and the passive month step. |
| `aging.ts` | Lifespan drain. The only writer of `lifespan`, and it only subtracts. |
| `battle.ts` | Deterministic battle resolver over combatants that carry techniques and a stance, and the one emitter of `BattleEvent` and `BattleLog`. |
| `tournament.ts` | Brackets, entry, payouts, rank, and `narrateTournament`. |
| `coaching.ts` | The coach roster: what one retiree is worth per stat, the roster's capped bonus, and seating or replacing an entry. |
| `combine.ts` | Offspring stats: a newborn of the child's own reading plus the inherited share of its parent's surplus over the parent's own base. |

Every module here is implemented.

`techniques.ts` names no type from `../state.ts`, because `state.ts` seats a
newborn's innate list from it: `Learner` is the structural shape learning
reads, exactly as `shrine.ts` declares its own `Block` rather than importing
`Stats`. A cycle between the two would make the boundaries meaningless, and
`pnpm boundaries` fails on one.

`battle.ts` is both the resolver and the log's only emitter, which is
deliberate: one loop parameterised by a sink, so `resolveBattle` and
`narrateBattle` cannot disagree about what happened and a second walk cannot
drift from the first. With no sink no event object is ever built, so the
harness's tens of millions of hit rolls pay nothing for a log nobody reads.
Nothing in this directory may name a duration, a frame, or a position; a test
strips the comments and checks the identifiers, and it splits `camelCase`, so
`durationMs` fails it and not only `duration` (ADR 0011).

`coaching.ts` and `combine.ts` are the prestige ratchet, and both are bounded
by content rather than by the stat cap (AGENTS.md invariant 7): the coach
bonus is capped per coach and again across the roster, and the inheritance
fraction is validated strictly below `scale`. Neither draws from the RNG, so a
succession costs no draw and replay crosses generations unchanged.

The coach term enters the gain in `training.ts` and nowhere else. With an
empty roster it is zero and the formula is the pre-ratchet one bit for bit,
which is why the single-lifecycle snapshot moved only in `tuningVersion` when
the ratchet landed.

`shrine.ts` is the content-driven half of the shrine and `../hash.ts` is the
frozen half. The digest never changes; the bands it is mapped through live in
`tuning.json` and are read against the harness, because how wide a band is
*is* balance. That split is what ADR 0010 is about. Content validation checks
the four corners of every band against every breed, so every reading is a
valid creature -- base stats inside the cap, positive affinity, positive
lifespan -- before any action is reduced, and for every keyword rather than
only the sampled ones.
