# src/policies

Scripted players for the balance harness. A policy is a pure function
`(state, content) -> Action`. Policies never touch the RNG and never remember
anything the state does not already say.

Every policy here runs the same month: one regimen action, one meal, then
`advance_month`. They differ only in the train/rest cadence, so a comparison
between two of them isolates that one variable.

| Policy | Cadence | Intent |
| --- | --- | --- |
| `train-heavy` | Rests 1 month in 4 | Finds the fatigue cliff and what it costs in months. |
| `balanced` | Alternates | The reference player. |
| `rest-heavy` | Trains 1 month in 4 | The floor of the trade-off: healthy and weak. |

All three train at `normal` intensity, rotate through the drills in content
order, and feed the first food in content order.

Cadences are policy definitions, not balance constants, so they live here as
literals rather than in `tuning.json` (see `openspec/` design D7).

Policies may import `src/sim` and `src/content`. Nothing above them.
