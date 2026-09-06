# src/cli

The agent's entry point. Everything an agent needs to run, inspect, and
replay the game happens here, headless, with plain text or JSON output.

`pnpm sim --seed 42 --policy balanced --until-death`

| Flag | Meaning |
| --- | --- |
| `--seed <n>` | The run's seed. Same seed, same output, byte for byte. |
| `--policy <name>` | One of the scripted policies in `src/policies`. |
| `--keyword <s>` | The keyword the shrine reads the creature from. Any string, the empty one included. Defaults to the harness's reference keyword, so a run without it is the creature the committed snapshots were measured on. |
| `--until-death` | Run until lifespan reaches 0. Wins over `--years`. |
| `--years <n>` | Cap the run at that many years. |
| `--generations <n>` | Run `n` creatures on one farm instead of one creature. Ignores `--years` and `--until-death`. |
| `--disposition <name>` | What to do with a creature that dies: one of the dispositions in `src/policies`. Defaults to `coach-then-combine`. |
| `--json` | Print the whole run as one JSON document instead of a table. |

Exit code is 0 on success, non-zero on an unknown policy, an unknown
disposition, or a bad argument. There is no such thing as a bad keyword: the
sim hashes exactly the code points it is given, so every string names a
creature and any rule about what a keyword may look like would be a client's
canonicalisation rather than the sim's.

Before the first month line the run prints one `origin:` line -- the keyword,
the shrine version that read it, the breed, the six base stats, the six
affinities, the starting lifespan, and the innate techniques the breed
arrives knowing. Every line after it follows from that one. The keyword is
JSON-quoted, so a trailing space, an empty keyword, and a keyword of only
whitespace all read as themselves; they are three different creatures.

A month line reads `compete:<stance>` when the month was spent in the ring,
so the class the creature fought in is on the page beside the result, and it
ends with `learned <ids>` naming whatever that month's training taught (`-`
for a month that taught nothing). The `summary:` line ends with the
techniques the creature knew at death.

The text output prints **no battle log**: the CLI is not a renderer, and a
beat name never reaches it. `--json` carries one, in a `battles` array on
each competing month's record -- the narrated log of every battle that meet
fought, in bracket order, derived from the state the meet was entered from
and stored nowhere (ADR 0011). Each month record also carries `learned`, and
each summary a `techniques` array.

`pnpm sim --seed 42 --policy balanced --keyword "morning tide" --until-death`

`pnpm sim --seed 42 --policy balanced --disposition coach-then-combine --generations 3`

With `--generations` the month lines stay on the farm's clock -- it never
resets -- and a `succession:` line marks where one creature gave way to the
next, naming the legacy, the successor's keyword and breed, whether it is an
offspring,
the stat total it starts from, and the roster length. Each creature gets its
own `summary:` line with ages measured from its own arrival, and the run ends
with one row per generation: peak rank, the age it was reached, and the final
stat total. `--json` carries the same data in a `generations` array, each
entry with its own `origin`, alongside a top-level `origin` for the farm's
first creature. The disposition names the line's own keyword, so every
generation of one farm is the same shrine creature.

The cli may import anything below it. It never imports `src/web`.
