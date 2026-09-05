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

Every phase is measured from the creature's own arrival (`month - arrival`),
never from the farm's clock. A generation-3 creature opens its rotation on the
same drill the first one did. Phasing off the farm clock is what made the
chained control drift 17 stat points, and it is the bug ADR 0009 records.

| Policy | Cadence | Intent |
| --- | --- | --- |
| `train-heavy` | Rests 1 month in 4 | Finds the fatigue cliff and what it costs in months. |
| `balanced` | Alternates | The reference player. |
| `rest-heavy` | Trains 1 month in 4 | The floor of the trade-off: healthy and weak. |

All three train at `normal` intensity, rotate through the drills in content
order, feed the first food in content order, and enter every meet at their own
rank that they can afford.

## Dispositions

A raising policy says what to do with a living creature. A **disposition**
says what to do with a dead one: it returns an applicable `succeed`, and it is
consulted only at lifespan 0. `chain(raising, disposition)` composes the two
into an ordinary `Policy`, so a chained policy drops into `runLifecycle`, the
CLI, and the tests wherever an unchained one does.

| Disposition | Legacy | Intent |
| --- | --- | --- |
| `no-ratchet` | `none` every time | The control. Proves the generation index alone moves nothing. |
| `always-coach` | `coach` every time | Fills the roster, then replaces its weakest coach. Exercises both slots. |
| `always-combine` | `offspring` every time | Inheritance alone, converging to one lifetime of training over `1 - inheritance`. |
| `coach-then-combine` | `coach` while the roster is empty, then `offspring` | The mixed line. One coach, because a second is capped away and a flat generation is what the climb assertion forbids. |

Every disposition names the default breed. "Weakest coach" is the lowest
summed contribution across the six stats, read through the sim's own
`contributionTotal` so the policy and the trainer agree on what a coach is
worth; the lowest index wins a tie. That is the only replacement rule
available to something with no memory.

Cadences and disposition rules are policy definitions, not balance constants,
so they live here as literals rather than in `tuning.json` (see `openspec/`
design D7).

Policies may import `src/sim` and `src/content`. Nothing above them.
