# test

Unit and property tests (Vitest + fast-check). Path aliases from
`tsconfig.json` resolve here via `vitest.config.ts`.

`helpers.ts` and `arbitraries.ts` are shared fixtures, not test files: the
committed content is the fixture, and there is no mock sim.

Keep in mind: unit tests will never tell us the economy is broken. The
balance harness in `src/harness` is the real test suite. Tests here guard
mechanics and invariants (replay determinism, monotone lifespan, stat caps),
not balance.

## Committed fixtures

Three files in `fixtures/` are pinned outcomes rather than inputs. Each has
a generator under `tools/`, and each moves only in a commit that says so.

| Fixture | Guards | Regenerate when |
| --- | --- | --- |
| `shrine-vectors.json` | keyword to digest, and keyword to origin | never for the digest half; for the origin half, only on a content or tuning change (ADR 0010) |
| `battle-vectors.json` | fifty outcomes of the plain resolver, replayed with both sides knowing only the innate blow | only on a deliberate change to battle resolution or a `battle.*` key |
| `battle-log-golden.json` | one fixed battle's narrated log, one event per line | only on a change to battle resolution, to a technique the fixture names, or to a `battle.*` key |

The golden log's combatants are hand-fixed rather than replayed from a
keyword, so a training or shrine tuning change cannot move it: it moves only
when combat does, which is what makes it a readable diff of a combat change.
Its `stone-wall` block and its `ram` damage sit where a single point either
way changes the arithmetic, so a nudge to `ram`'s `power`, its `bypass`, or
`battle.hit.base` fails the test rather than slipping past it.

Regenerate with `pnpm tsx tools/battle-log-golden.ts`, read the diff, and say
in the commit message that it moves the golden log. A failing golden test is
never a test to fix.
