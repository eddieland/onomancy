# src/cli

The agent's entry point. Everything an agent needs to run, inspect, and
replay the game happens here, headless, with plain text or JSON output.

`pnpm sim --seed 42 --policy balanced --until-death`

| Flag | Meaning |
| --- | --- |
| `--seed <n>` | The run's seed. Same seed, same output, byte for byte. |
| `--policy <name>` | One of the scripted policies in `src/policies`. |
| `--until-death` | Run until lifespan reaches 0. Wins over `--years`. |
| `--years <n>` | Cap the run at that many years. |
| `--generations <n>` | Run `n` creatures on one farm instead of one creature. Ignores `--years` and `--until-death`. |
| `--disposition <name>` | What to do with a creature that dies: one of the dispositions in `src/policies`. Defaults to `coach-then-combine`. |
| `--json` | Print the whole run as one JSON document instead of a table. |

Exit code is 0 on success, non-zero on an unknown policy, an unknown
disposition, or a bad argument.

`pnpm sim --seed 42 --policy balanced --disposition coach-then-combine --generations 3`

With `--generations` the month lines stay on the farm's clock -- it never
resets -- and a `succession:` line marks where one creature gave way to the
next, naming the legacy, the successor's breed, whether it is an offspring,
the stat total it starts from, and the roster length. Each creature gets its
own `summary:` line with ages measured from its own arrival, and the run ends
with one row per generation: peak rank, the age it was reached, and the final
stat total. `--json` carries the same data in a `generations` array.

The cli may import anything below it. It never imports `src/web`.
