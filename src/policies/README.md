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
fee in hand. Otherwise it emits its cadence action.

A policy enters below its rank only when it cannot afford the cheapest meet at
its own rank, and then it takes the highest one it can afford. Winning down
the ladder pays but does not promote, so going down is never the better move
for a player who can afford their own rank -- and the unguarded version is
worse than the trap it fixes: a creature with a meet below it every month
farms that meet forever and never trains. Without the fallback at all, a broke
creature sits out the rest of its life; on the ladder that shipped with
techniques that was forty-five months of a sixty-four month life (ADR 0013).

Competing is not a cadence month. The cadence phase counts only the months the
ladder leaves alone at the creature's own rank, so a meet never silently eats
a rest and the three policies stay comparable. A month spent on a meet below
its rank is not one the phase can reconstruct -- it depended on the purse at
the time, and a policy has no memory -- so it shifts the rotation by one. The
phase is non-decreasing either way, so the shift moves which months rest and
never aliases the drill rotation.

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
rank that they can afford -- or, when they can afford none, the best one
below it.

They all fight in stance `strike`. Entering names a stance, so a policy has
to name one, and `strike` is the innate class: a creature that learned
nothing fights in it whatever it names, so it is the stance under which
"learned nothing" and "named nothing" coincide -- the closest thing to
neutral a required payload has. The cost is that the reference player uses
its learned strikes and never its learned wards or feints; the stance
policies below are what exercise the other two.

## Focus policies

`focus(drillIndex)` is the `balanced` cadence with the rotation replaced by a
single drill, built one per drill in content order and named
`focus:<drillId>`. They exist for one question, and it is the shrine's: the
affinity band is exactly a statement about which drill grows *this* creature
fastest, so if the band is live, drill preference is where it shows. The sweep
races all four against each other per keyword, on paired seeds, on the climb
order.

They are deliberately **not** in the `policies` map. Single mode, the CLI's
`--policy` list, and every committed snapshot but the sweep's are untouched by
their existence: they are a measurement instrument, not a way to play.

## Stance policies

`stance(class)` is the `balanced` cadence with a fixed entry stance, built one
per technique class in canonical order and named `stance:<class>`. They exist
for the techniques change's question: does any class sweep? A stance is the
only lever a policy has over *how* its creature fights, so if one class is
best for every creature, this is where it shows. The sweep races all three
against each other per keyword, on paired seeds, on the climb order, and the
liveness assertion reads the result.

`stance('strike')` is `balanced` action for action, because `strike` is what
the reference cadence already enters in; a test says so. They are not in the
`policies` map either, for the same reason the focus policies are not.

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

Every disposition names the dead creature's own keyword,
`state.creature.origin.keyword`, so a line keeps the name it started with and
every generation is the same shrine creature plus whatever the ratchet added.
Naming a literal instead would make generation 1 a different creature and
confound every chained assertion, the control's included -- the same lesson
ADR 0009 records, applied to the shrine. It is also why the keyword is in the
state at all: a policy is a pure function of the state, so anything it cannot
read from the state it cannot know.

"Weakest coach" is the lowest
summed contribution across the six stats, read through the sim's own
`contributionTotal` so the policy and the trainer agree on what a coach is
worth; the lowest index wins a tie. That is the only replacement rule
available to something with no memory.

Cadences and disposition rules are policy definitions, not balance constants,
so they live here as literals rather than in `tuning.json` (see `openspec/`
design D7).

Policies may import `src/sim` and `src/content`. Nothing above them.
