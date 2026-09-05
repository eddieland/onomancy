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
| `--json` | Print the whole run as one JSON document instead of a table. |

Exit code is 0 on success, non-zero on an unknown policy or a bad argument.

The cli may import anything below it. It never imports `src/web`.
