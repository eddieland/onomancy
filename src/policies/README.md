# src/policies

Scripted players for the balance harness. A policy is a pure function
`(state, content) -> Action`. Policies never touch the RNG and never remember
anything the state does not already say.

Every policy here runs the same month: one regimen action, one meal, then
`advance_month`. They differ only in the train/rest cadence, so a comparison
between two of them isolates that one variable.

The regimen slot goes to the ladder first. While the slot is free, a policy
enters the first tournament in content order whose rank equals the creature's
own and that `reduce` would accept this month -- right month, rank matched,
fee in hand. Otherwise it emits its cadence action. No policy enters below its
rank: winning down the ladder pays but does not promote, and it costs the same
month either way.

Competing is not a cadence month. The cadence phase counts only the months the
ladder leaves alone, so a meet never silently eats a rest and the three
policies stay comparable.

| Policy | Cadence | Intent |
| --- | --- | --- |
| `train-heavy` | Rests 1 month in 4 | Finds the fatigue cliff and what it costs in months. |
| `balanced` | Alternates | The reference player. |
| `rest-heavy` | Trains 1 month in 4 | The floor of the trade-off: healthy and weak. |

All three train at `normal` intensity, rotate through the drills in content
order, feed the first food in content order, and enter every meet at their own
rank that they can afford.

Cadences are policy definitions, not balance constants, so they live here as
literals rather than in `tuning.json` (see `openspec/` design D7).

Policies may import `src/sim` and `src/content`. Nothing above them.
