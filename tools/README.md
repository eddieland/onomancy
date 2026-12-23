# tools

One-off scripts: snapshot diffing, content linting, and migration helpers.
They run under Node only, they may do I/O, and they are not part of the game.

| Script | Regenerates |
| --- | --- |
| `battle-vectors.ts` | `test/fixtures/battle-vectors.json`, the fifty pinned resolver outcomes. |
| `battle-log-golden.ts` | `test/fixtures/battle-log-golden.json`, one fixed battle's narrated log. |
| `scenes.ts` | `src/portal/scenes.json`, the six committed action logs the portal goldens replay. |

Two more files make the words on the ranch's notice board. `changelog.ts` reads
the titles of merged pull requests from git when the site is built.
`changelog-record.ts` is `pnpm changelog`. It keeps `changelog.json`, because a
build on Vercel sees only ten commits. `AGENTS.md` has the rules.

Run one with `pnpm tsx tools/<name>.ts`. Read the diff afterward, and say in
the commit message that it moves the fixture. `test/README.md` says when each
one may move.
