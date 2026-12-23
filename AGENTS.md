# AGENTS.md

Constraints for anyone, human or agent, working in this repo. Short on
purpose. The README holds the prose. The ADRs in `docs/decisions/` hold the
reasoning.

## Invariants

These must hold for every state reachable by any action sequence. They are
(or will be) property tests and harness assertions, not guidelines.

1. **Replay determinism.** `replay(seed, keyword, actions)` is bit-identical
   across runs and machines. The shrine is an integer function of the keyword
   and the content. It never touches the RNG, so the stream belongs to the
   seed alone (ADR 0010).
2. **Lifespan is monotonically decreasing.** No action, item, or system
   increases a creature's remaining lifespan. The property holds per
   creature. It compares consecutive states whose `generation` is equal. A
   successor starts at its own origin's `lifespanMonths`. That value is its
   breed's lifespan plus the shrine's offset (ADR 0008, ADR 0010). A
   creature's age is `month - arrival`, never `month` (ADR 0009).
3. **Stats never exceed their cap.** Caps come from `tuning.json`.
4. **No unbounded currency growth.** `tuning.json` defines the curve that
   bounds money. Every reachable state satisfies
   `0 <= money <= money.initial + month * money.boundPerMonth`. Content
   validation rejects a prize above `money.boundPerMonth`. It counts every coin
   that habits can find in the same month. A property test
   checks the curve over random action sequences. The harness asserts the
   bound on every run.
5. **The reducer is total.** Every `(state, action)` yields a state. `reduce`
   never throws. An inapplicable action returns the input state by reference.
6. **Death is absorbing.** Once a creature's lifespan reaches 0, every action
   other than `succeed` is the identity, including `advance_month`. `succeed`
   replaces the dead creature and never revives it. No reachable state holds
   a creature whose lifespan rose from 0. The dead creature persists only as
   an immutable coach entry, or as the surplus its offspring inherited
   (ADR 0008).
7. **The ratchet is bounded.** The coach bonus on any stat never exceeds
   `coach.totalCap`. An offspring's surplus over its own base never exceeds
   its parent's surplus over the parent's own base. Content validation
   rejects `combine.inheritance >= scale` and `coach.totalCap > scale`.
   Property tests check both bounds over random states. The harness asserts
   that the generational curve decelerates.

## Boundary rules

`pnpm lint` and `pnpm boundaries` enforce these rules. If you need to break
one, the rule is wrong. Change the rule in a separate commit with an ADR.

- `src/sim` imports only from `src/sim`, `src/content`, and `pure-rand`.
- `src/sim` does no I/O. It uses no `Date`, `Date.now`, `performance.now`,
  `Math.random`, `crypto`, `console`, `process`, `fetch`, timer, or `async`.
  Time is an input to the reducer.
- `src/sim` uses integer or fixed-point math. `Math.pow`, `Math.exp`,
  `Math.log`, and the trigonometric functions are banned. They are not
  bit-identical across engines.
- `src/sim` holds no numeric literal other than -1, 0, 1, and 2. There is
  exactly one exception: `src/sim/hash.ts`, whose constants belong to the
  frozen shrine hash's algorithm and not to balance (ADR 0010). Every balance
  constant lives in `src/content/data/tuning.json` and arrives as an
  argument.
- No sim value encodes timing, frames, or position. No field of `State` holds
  a battle log or an event. A log is a pure function of the state before an
  action and the action (ADR 0011). The sim narrates. The renderer paces.
- `src/ranch` is the web client (ADR 0016, ADR 0021). It holds no game logic.
  It dispatches actions and renders state. It imports the portal, content,
  `src/stage`, and the sim only through `src/sim/index.ts`. Nothing imports it.
- `src/portal` holds no game logic either. The portal arranges facts the sim
  derives and derives none of its own. A thing that is true of a state under
  content is a sim query. Only the arrangement belongs to the portal
  (ADR 0014). `src/portal` imports `src/sim/index.ts`, `src/content/schema`,
  and zod, and nothing else. It imports no DOM, no React, no Node built-in,
  no harness, no policy, and no CLI. It does no I/O. It holds no `Date`,
  `crypto`, timer, `fetch`, `console`, `process`, or `async`.
- `src/stage` draws and voices creatures and a place from plain data. It
  imports only itself and three. It knows no rule of the game (ADR 0016).
- No string literal in `src/portal` or `src/ranch` equals a content id, a stat
  id, a rank id, a technique class, or an intensity. Those values arrive from
  content and from the schema.
- `src/ranch` never constructs an action. Every move on screen is one the
  portal enumerated, so no object literal in the client carries a `type` from
  the action union.
- `src/content` imports nothing from the rest of `src/`.
- Layering is `cli -> harness -> policies -> sim -> content`, with
  `cli -> portal -> sim` and `ranch -> portal -> sim` beside it. The CLI's play
  mode and the ranch are clients of the portal. Nothing below the CLI imports
  the portal. A lower layer never imports a higher one.

## Workflow rules

- **No tuning change lands without running the balance harness and committing
  the updated snapshot diff.** The snapshot is the review.
- Run `pnpm check` before pushing. CI runs every gate `pnpm check` runs, in the
  same order. CI then runs the balance harness and checks that the harness left
  `snapshots/` unchanged. Those last two gates are CI-only, because `pnpm
  harness` writes to the working tree. A gate that edits tracked files is a bad
  local default. Run it deliberately when tuning changes, per the rule above. A
  new gate goes in both sets or neither.
- The lint is strict. Fix the code, and do not loosen `.oxlintrc.json`. A rule
  that is off there carries a comment with the reason. A line that must break a
  rule carries `oxlint-disable-next-line`, the name of the rule, and the reason.
- Edit `docs/design.md` only when the owner asks. The owner accepts the text
  in review.
- Do not edit `src/sim/hash.ts`. The shrine hash is frozen (ADR 0010). A new
  hash is a new version beside it.
- Do not edit files in `snapshots/` by hand.
- Use no Tecmo name, asset, breed, or term. All content is original.

## The notice board

The ranch shows players what changed. Its words are the titles of merged pull
requests (`tools/changelog.ts`). This repository is private and the page is
public.

- **Title a pull request in words that a player can read.** The page shows the
  title as it is, without its number. Start a title that is not for a player
  with `chore:`, `ci:`, `docs:`, `refactor:`, `test:`, `build:`, or `web:`.
  Any prefix keeps it off the page, except `feat:`, `fix:`, `perf:`, and
  `ui:`, which the page removes. A title that starts with `Propose`,
  `Implement`, or `Archive` also stays off.
- `tools/changelog.json` replaces a title that does not speak to a player. Its
  key is the number of the pull request. `null` leaves the title out. An entry
  can exist before its pull request merges.
- The page shows a day and a line of text. Never put a link, a name of a real
  person, or a commit hash there. The code catches the common ones only, so
  read your title as a stranger does before you merge.
- A build on Vercel sees ten commits and cannot fetch more. When the check says
  that the file is too far behind, run `pnpm changelog`. Read each line that it
  adds before you commit it.

## Specs: what goes where

- **OpenSpec** (`openspec/`, `/opsx:propose`) takes feature-shaped work with
  a clear done condition: battle resolver, combine system, save migration.
  OpenSpec reads this file. Keep it current.
- **`docs/design.md`** takes vision and feel. An agent edits it only when
  the owner asks.
- **`docs/brief/`** holds the client brief (tokens, layout, words). The Feel
  section of `docs/design.md` adopts it. An agent may draft it. The owner
  accepts it in review. A change to it is a visible diff.
- **Balance changes get no spec.** They get a `tuning.json` diff plus a
  harness snapshot diff.
- **ADRs** (`docs/decisions/`) take architectural decisions. Keep them short.

## Documentation style

This style applies to every piece of prose the project produces. That
includes documentation, docstrings, OpenSpec artifacts, commit messages, PR
titles and bodies, and review comments. It does not apply to code, to
identifiers, or to quoted tool output.

The rules below follow the principles of ASD-STE100 (Simplified Technical
English), applied informally. The rules are authoritative. Write for readers
whose first language is not English. Fix prose that breaks a rule when you
edit the file that holds it.

**Do:**

- Write one idea per sentence. Keep each sentence under 20 words.
- Use active voice and present tense.
- Use the same term for the same concept every time.
- Use concrete nouns. Name the file, the function, the table, or the service.

**Do not:**

- Use a dash (em dash, en dash, or hyphen) as punctuation between clauses.
  Use a period, a comma, or parentheses instead. A hyphen inside a compound
  word is fine.
- Use idioms. Write the literal meaning. A non-native speaker may not
  recognize the idiom.
- Use phrasal verbs. Write "start" instead of "spin up" and "remove" instead
  of "tear down". Write "deploy" instead of "roll out" and "use" instead of
  "fall back on".
- Use evaluative adjectives such as robust, elegant, seamless, comprehensive,
  powerful, significant, critical, or clean.
- Use the patterns "not just X, but Y" and "it's not X, it's Y".
- Write a three-item list for rhythm. Every item must carry content.
- Open with filler such as "This ticket aims to", "In order to", or "As part
  of our ongoing effort". State the point first.

Two kinds of file are records of a moment and keep the wording they were
accepted with. An ADR under `docs/decisions/` is never edited after
acceptance, so supersede it instead (`docs/decisions/README.md`). A dated
research note under `docs/research/` records what was known on its date. The
rule above, which says to fix prose when you edit the file, does not make
either file editable.

## Balance targets

Each range becomes a harness assertion on the distribution across policies.
This table is the source of truth for those assertions.
`src/harness/targets.ts` mirrors every asserted threshold. Change the two
together.

Most rows are still TBD. They need mechanics that do not exist yet, or a real
tuning pass. Three of the asserted rows measure the train/rest trade-off. They
read it as Cliff's delta of train-heavy against rest-heavy. 0.33 is the
conventional medium effect size. Peak rank is the primary measure of a build,
and the final stat total is secondary. A stat sum cannot tell whether 700 pace
and 200 might beats the reverse. Rank can.

The seven ratchet rows belong to the chained harness. All ten chained
assertions pass on the committed tuning. `ratchet-does-not-regress` read -19
against a slack of -10 until ADR 0012. Every farm in the sample opened in month
0, so arrival phase correlated perfectly with generation index. The calendar
therefore read as a ratchet effect. Spreading the sample across the year
decorrelates the two, and the row now reads -4. That is the second confound the
chained mode has caught, after the one ADR 0009 fixed. Like that one, it moved
no threshold and no tuning key.

The chained tuning keys did move once, in ADR 0013, and not for the ratchet's
sake. A ladder that is the difficulty costs a life some of its training
months. That cost coaching its lead over combining. It also cost the chain the
perfect-climb share that the climb assertion's ceiling clause needs.
`coach.perPoint`, `coach.perStatCap`, `coach.totalCap`, and
`combine.inheritance` were re-tuned together. Both bounds that invariant 7
names still hold.

The eight shrine rows belong to the keyword sweep. They say whether a keyword
decides a game or a costume. The uniformity row is not tunable. The hash is
frozen (ADR 0010), so a failure there is a bug in `src/sim/hash.ts` and not a
balance finding. The other asserted rows respond to the `shrine.*` bands and
to nothing else. All six pass on the committed tuning.

The four technique rows belong to the techniques change. Two of them are
asserted. The harness reads both on the sweep's stance policies, rather than
on the reference creature. Liveness says that no technique class sweeps
the population. The access row says that no breed's technique list is a
costume on its stat block. The harness reads both on the climb order. ADR
0012 read them on rounds won, because a pinned rank told two stances apart
badly. ADR 0013 unpins the rank, and with the ladder as the difficulty it is
rounds won that goes flat instead. A creature that outgrows its bracket moves
into a harder one and wins the same share of what it meets. The learning
share and the rounds fought are reported.

Both asserted technique rows now pass, and the rounds-fought row explains why.
It used to read **fourteen** bracket rounds over a sixty-four month life. The
creature ran out of money around month 19, and `enter_tournament` was
inapplicable from then on. It learned every technique it knew after its last
fight. It now reads **fifty-two**. ADR 0013 holds the numbers behind that. It
covers the economy fix, the ladder re-tune, the `bypass` field that closes the
class triangle, and the per-breed kits.

The seven character rows belong to the character mode (ADR 0017). They ask
whether there is one right way to treat a creature. The harness reads all of
them on the climb order, over the sweep's sampled keywords. Each keyword is
raised on its own best drill, which is chosen on other seeds. The first three
rows vary only what the player says. The next three vary only what the player
does with a month. The last one holds each habit at full strength for a whole
life. It covers three breeds and six training plans.

Two of the character rows are thin. The least common preference between two
blanket answers reads 0.07 against 0.05. The weakest side of any habit reads
0.338 against 0.33. The liveness row for technique classes has no margin at
seed 1. It read 0.12 before the character rules and reads 0.10 with them. At
four other seeds it read 0.11 to 0.26 before, and 0.11 to 0.21 after.

The access row runs on five times the sweep's seeds. It takes a minimum over
three breeds, so one noisy cell decides it. ADR 0017 holds the numbers.

Rows marked "reported" are read off the committed snapshot and are not gates.
They move with any tuning change. They are here so that a later pass has a
starting point, not because the current value is right.

| Metric | Target range | Status |
| --- | --- | --- |
| Lifespan (months), balanced policy, run 1 | TBD | not asserted |
| Lifespan (months), spread across policies | TBD | not asserted |
| Months to first tournament win, run 1 | 1, every policy | reported, not asserted |
| Run N+1 speedup over run N (Cliff's delta, climb order, coach-then-combine) | >= +0.33 | asserted |
| Peak stat as fraction of cap, run 1 | TBD | not asserted |
| Money at end of run, as multiple of starting money | 0.1 to 10.5, median 1.6 (balanced) | reported, not asserted |
| Fraction of runs ending in bankruptcy, cautious policy | TBD | not asserted |
| Greedy policy lifespan penalty vs. balanced | TBD | not asserted |
| Fraction of balanced runs reaching rank A | 0.05 to 0.40 | asserted |
| Train/rest trade-off effect size, lifetime (Cliff's delta, train-heavy vs. rest-heavy) | <= -0.33 | asserted |
| Train/rest trade-off effect size, peak rank (Cliff's delta, train-heavy vs. rest-heavy), primary | >= +0.33 | asserted |
| Train/rest trade-off effect size, final stat total (Cliff's delta, train-heavy vs. rest-heavy), secondary | >= +0.33 | asserted |
| Ratchet generations (the climb assertion covers generations 0 to G-1) | 6 | asserted |
| Ratchet ceiling share (perfect-climb share at which "improve" becomes "hold") | 0.9 | asserted |
| Ratchet minimum lead (final stat total, median, points) | 25 | asserted |
| Ratchet decay, second half of the chain over the first (final stat total) | <= 0.5 | asserted |
| Ratchet slack (points) | 10 | asserted |
| Ratchet cap-hit fraction, any generation | <= 0.05 | asserted |
| Shrine breed uniformity (chi-square significance, hash and short samples) | 0.01 | asserted |
| Shrine floor rank | C | asserted |
| Shrine floor share (a keyword's balanced runs reaching the floor rank, minimum over keywords and over breed floor corners) | >= 0.5 | asserted |
| Shrine effect size (Cliff's delta for two keywords or two policies to count as different) | 0.33 | asserted |
| Shrine ceiling spread (share of keyword pairs differing on the climb order, balanced) | >= 0.25 | asserted |
| Shrine contrarian share (keywords whose decided best drill is not the modal one) | >= 0.2 | asserted |
| Shrine noise floor (keywords whose own even and odd seed halves differ at the effect size) | 0.06, against a 0.81 pair share | reported, not asserted |
| Technique class liveness (share of sampled keywords whose decided best stance is each class, on the climb order, minimum over classes) | >= 0.10 | asserted |
| Technique access effect size (Cliff's delta on the climb order, same stats under own vs. another breed's access, minimum over breeds of the maximum over other breeds) | >= 0.33 | asserted |
| Bracket rounds fought per life (median over sampled keywords, balanced) | 49 against a 64-month life | reported, not asserted |
| Technique learning share (share of balanced runs knowing each non-innate technique at death) | 1.0 for the three the reference breed can learn, 0.0 for the six it cannot | reported, not asserted |
| Shrine cadence preference (decided share, and contrarian share against the modal cadence) | 0.69 decided, 0.12 contrarian | reported, not asserted |
| Character effect size (Cliff's delta on the climb order for two ways to treat a creature to count as different) | 0.33 | asserted |
| Blanket answer liveness (share of keywords for which one of silence, praise, and scolding beats another, minimum over the six ordered pairs) | >= 0.05 | asserted |
| Habit plan against random answers (share of keywords the plan wins) | >= 0.25 | asserted |
| Habit plan against random answers (share of keywords the plan loses) | <= 0.05 | asserted |
| Pastimes in place of half the rests, against balanced (share of keywords they win) | >= 0.10 | asserted |
| Pastimes in place of half the rests, against balanced (median Cliff's delta) | <= +0.33 | asserted |
| Pastimes in place of all training, against balanced (median Cliff's delta) | <= -0.33 | asserted |
| Habit two-sidedness (the smaller of a habit's best and worst effect over breeds and training plans, minimum over habits) | >= 0.33 | asserted |

## What NOT to build (YAGNI)

- **No monorepo.** No pnpm workspaces, no project references, and no
  per-package tsconfigs. Directories plus dependency-cruiser are the
  boundary.
- **No big-number library** until f64 actually overflows in the harness.
- **No second renderer** until the first has played a life.
- **No LLM at runtime.** It breaks determinism, replay, and the cost model.
  The shrine is a hash.
- **No multiplayer.**
- **No save-format speculation** beyond a `version` field on state and
  content.

## Toolchain

TypeScript strict, Node 22, pnpm (no workspaces), Vitest, fast-check, zod,
pure-rand, dependency-cruiser, oxlint, oxfmt. The ranch uses Vite and
three. The plan for a React client waits for the owner (ADR 0021).
