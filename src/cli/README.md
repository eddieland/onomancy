# src/cli

The agent's entry point. Everything an agent needs to run, inspect, and
replay the game happens here, headless, with plain text or JSON output.

`pnpm sim --seed 42 --policy greedy --years 6`

The cli may import anything below it. It never imports `src/web`.
