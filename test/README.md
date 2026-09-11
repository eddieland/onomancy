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

Five things are pinned outcomes rather than inputs. Each has a generator, and
each moves only in a commit that says so.

| Fixture | Guards | Regenerate when |
| --- | --- | --- |
| `shrine-vectors.json` | keyword to digest, and keyword to origin | never for the digest half; for the origin half, only on a content or tuning change (ADR 0010) |
| `battle-vectors.json` | fifty outcomes of the plain resolver, replayed with both sides knowing only the innate blow | only on a deliberate change to battle resolution or a `battle.*` key |
| `battle-log-golden.json` | one fixed battle's narrated log, one event per line | only on a change to battle resolution, to a technique the fixture names, or to a `battle.*` key |
| `keyword-vectors.json` | raw keyword to canonical keyword, including a normalisation pair and a case pair | never. `canonicalKeyword` is frozen (ADR 0015); a different rule is a new function with a new version beside it |
| `fixtures/scenes/*.txt` | the portal's text render of each committed scene, one fact per line | on any change to a view, to the text renderer, or to a scene's log |

The golden log's combatants are hand-fixed rather than replayed from a
keyword, so a training or shrine tuning change cannot move it: it moves only
when combat does, which is what makes it a readable diff of a combat change.
Its `stone-wall` block and its `ram` damage sit where a single point either
way changes the arithmetic, so a nudge to `ram`'s `power`, its `bypass`, or
`battle.hit.base` fails the test rather than slipping past it.

Regenerate with `pnpm tsx tools/battle-log-golden.ts`, read the diff, and say
in the commit message that it moves the golden log. A failing golden test is
never a test to fix.

## The scenes

`src/portal/scenes.json` is six committed action logs -- the first month, a
full kit, a meet month, an empty purse, a death, and the month after a
succession -- each `(seed, keyword, actions)` from the reference keyword and
one fixed seed, so each replays bit for bit. It lives under `src/portal`
rather than here because a client loads a scene by id and `src` must not
import `test`.

`scenes.test.ts` does three things with them. It asserts each scene's
*condition* -- the full-kit creature has no prospects, the purse-empty one
cannot pay the cheapest meet at its own rank and is still alive, and so on --
so a sim or content change that breaks a scene's premise is a red test naming
the scene. It asserts that every leaf of every view is on the rendered page.
And it pins the render itself as a golden under `fixtures/scenes/`.

Regenerate the logs with `pnpm tsx tools/scenes.ts` and the goldens with
`pnpm test -u`, in that order, and read both diffs. Neither is a test to fix:
a moved golden is a moved view, and a broken condition is a moved mechanic.

The keyword vectors are the one fixture with no generator, because there is
nothing to generate: the pairs were chosen to cover the four cases ADR 0015
decides -- edge whitespace, two normalisation forms of one glyph, case, and
the empty keyword -- and the rule that reads them never changes.
