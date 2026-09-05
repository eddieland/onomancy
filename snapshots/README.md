# snapshots

Committed output of the balance harness. One JSON file per policy, produced
by `pnpm harness`. Deterministic for a given seed and tuning, so a change
here is a readable diff of the game's balance.

Rules:

- Never edit by hand.
- No tuning change lands without regenerating these and committing the diff.
- CI will fail if the working tree is dirty after a harness run.
