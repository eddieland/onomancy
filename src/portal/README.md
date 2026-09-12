# src/portal

The layer every client goes through. Pure, framework-free, and the same code
under the React renderer, the CLI's play mode, and the tests.

**The portal arranges; the sim derives.** A thing that is true of a state
under content -- whether an action would apply and why, what a drill would
still teach, when a meet next falls -- is a game fact and lives in
`src/sim/index.ts`. Joining a drill's name to its id, ordering a list for a
screen, counting free roster seats, and formatting a line are arrangements
and live here. A portal that computed "wrong month" from `state.month` and
the calendar would be the second copy of `canEnter`, and nothing in the repo
could tell when the two drifted (ADR 0014).

Rules (enforced by `pnpm boundaries`, `pnpm lint`, and
`test/client-literals.test.ts`, restated in AGENTS.md):

- Imports `src/sim/index.ts`, `src/content/schema`, and zod. Never
  `src/sim/systems`, `reduce`, `state`, `rng`, or `src/content/validate.ts`:
  the portal receives content, it does not load it.
- No DOM, no React, no Node built-in, no harness, no policy, no CLI, and
  nothing below the CLI imports the portal. A portal file is `.ts`, never
  `.tsx`.
- No I/O, no `Date`, no `Math.random`, no timers, no `console`, no `async`.
- No string literal equal to a content id, a stat id, a rank id, a technique
  class, or an intensity. Those arrive from content and from the schema.
- Numeric literals are allowed, unlike in the sim: a renderer that pads a
  column to a width has a number in it, and that number is not balance.

| File | Responsibility |
| --- | --- |
| `session.ts` | `Session`, `startSession`, `dispatch`, `undo`, `stateAt`. The state is always the replay of the log. |
| `save.ts` | `SAVE_VERSION`, `toSave`, `fromSave`, `parseSave`. A save is the log and a version, and nothing else. |
| `keyword.ts` | `canonicalKeyword`: NFC and trim, frozen (ADR 0015). |
| `moves.ts` | `moves`, `successions`. Enumerates every candidate action in content order and asks the sim about each. |
| `views.ts` | One function per view: the month, the kit, the calendar, the roster, the meet, the succession. |
| `text.ts` | `renderText`, `renderMeet`, and the leaf walk they and every completeness test share. |

## The session is the log

A session is `{ content, seed, keyword, actions, state }` with
`state === replay(seed, keyword, actions, content)` at all times. `dispatch`
is `reduce` plus an append, and appends only when the reducer returned a new
reference -- so a log never carries an action that did nothing, and a client
can tell a refused move from an applied one with `===`. `undo` replays a
shorter log rather than popping a stack of states: a stack would be a second
source of truth about a state the log already determines, and a whole life
replays in milliseconds. `stateAt` is the same shorter replay, for a client
reviewing an earlier month without writing anything down.

There is no store here. `State` is the store.

## The keyword

`canonicalKeyword` is applied by a client to text a player *typed*, at the
input boundary. It is not applied to a keyword given as a command-line flag
(the headless CLI is the sim's own door and the harness runs through it; a
flag is exact), to a keyword read from a save (that is the string the sim
hashed), or inside `startSession` (so the portal cannot canonicalise twice).
The rule is frozen: a different rule is a new function with a new version
beside it, never an edit to this one.

## The text renderer is the reference renderer

`renderText` walks the views rather than templating them, so completeness is
structural: it cannot print a fact a view does not hold, because it has
nothing else to read, and it cannot omit one, because the walk visits every
leaf. `leaves(view)` is that walk, exported, and every completeness test uses
it -- so "what the renderer prints" and "what the test looks for" are one
function and cannot drift apart.

One fact per line, `  path  value`, with each path carried from its section's
name down. The prefix is not decoration: `keyword` is a leaf of the month
view *and* of the succession view, and a test searching for a bare `keyword`
line would pass with one of them missing.

Three roles: the play mode prints it, the scene goldens are it, and the
completeness check for any later renderer is the same leaf walk against that
renderer's accessibility tree. A value a renderer does not expose is a value
the agent could not have verified, and the gate says so (ADR 0005, ADR 0014).

A screen that needs a fact `renderText` cannot print has found a missing sim
query, not a missing line.
