# tools

One-off scripts: snapshot diffing, content linting, and migration helpers.
They run under Node only, they may do I/O, and they are not part of the game.

| Script | Regenerates |
| --- | --- |
| `battle-vectors.ts` | `test/fixtures/battle-vectors.json`, the fifty pinned resolver outcomes. |
| `battle-log-golden.ts` | `test/fixtures/battle-log-golden.json`, one fixed battle's narrated log. |
| `scenes.ts` | `src/portal/scenes.json`, the six committed action logs the portal goldens replay. |

Run one with `pnpm tsx tools/<name>.ts`. Read the diff afterward, and say in
the commit message that it moves the fixture. `test/README.md` says when each
one may move.
