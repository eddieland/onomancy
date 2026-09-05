# src/policies

Scripted players for the balance harness. A policy is a pure function from
observable state to the next `Action`. Policies never touch the RNG directly.

Planned (roadmap step 3):

| Policy | Intent |
| --- | --- |
| `greedy` | Train hard, rest only when forced. Finds the fatigue cliff. |
| `balanced` | Alternates train and rest on a fixed cadence. The reference player. |
| `cautious` | Rests early and often. Finds the floor of the economy. |

Policies may import `src/sim` and `src/content`. Nothing above them.
