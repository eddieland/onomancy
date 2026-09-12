## 0. Prerequisites and the rule change

- [x] 0.1 Verify the ground: `pnpm check` and `pnpm harness` are green on `main` and `git diff --exit-code snapshots/` is clean, so every snapshot comparison below is against a known state; record the three snapshot file hashes in the working notes
- [x] 0.2 In its own commit, before any code: add `docs/decisions/0014-the-client-is-a-portal.md` and `docs/decisions/0015-the-canonical-keyword-is-frozen.md` (Context, Decision, Consequences; index rows in `docs/decisions/README.md`) per design D16 and D5; edit AGENTS.md's boundary rules (the portal layer and its imports, the client literal ban, the client action-literal ban, the layering line with the portal branch), replace the YAGNI entry "No web UI until the harness is green", and drop "later" from the toolchain line; verify the ADR index lists 0014 and 0015 and `pnpm specs` still passes
- [x] 0.3 Add the dependency-cruiser rules from design D3 (`portal-imports-only-sim-barrel-and-content`, `portal-no-node-builtins`, `portal-no-dom-or-react`, `nothing-below-cli-imports-portal`) and the ESLint no-I/O block for `src/portal` with an empty `src/portal/index.ts`; verify `pnpm boundaries` and `pnpm lint` pass, and that a scratch portal file importing `@sim/reduce.ts` or `node:fs` is reported before it is deleted

## 1. The sim's three queries

- [x] 1.1 In `src/sim/actions.ts`: add `InapplicableReason`, `Applicability`, and `applicability(state, action, content)` per the raising-loop delta, with the reasons as the existing clauses in their existing order, and make `isApplicable` return `.ok`; verify the fast-check property `isApplicable === applicability.ok` and `reduce` identity iff `!ok` at `numRuns: 1000`, plus the `wrong_month`-before-`rank_too_low` and `dead` scenarios
- [x] 1.2 In `src/sim/systems/techniques.ts`: add `Prospect` and `techniqueProspects(creature, content)`; verify the prospects-agree-with-learning property, the shortfall-is-the-distance scenario, and the nothing-left-to-learn scenario
- [x] 1.3 In `src/sim/systems/tournament.ts`: add `CalendarEntry` and `calendar(state, content)`; verify the calendar-agrees-with-entry property and the year-wraps scenario
- [x] 1.4 Export `applicability`, `techniqueProspects`, `calendar`, and their types from `src/sim/index.ts`; run `pnpm harness` and verify all three snapshot files are byte-identical to the hashes from 0.1, `pnpm lint` reports no new numeric literal in `src/sim`, and `src/sim/README.md` names the three queries beside the other derived values

## 2. The portal: session, save, keyword

- [x] 2.1 Add `src/portal/session.ts` (`Session`, `startSession`, `dispatch`, `undo`) per design D4; verify the dispatch-is-reduce-plus-append, inapplicable-leaves-the-session, undo-is-a-shorter-replay, and state-is-always-the-replay scenarios as unit tests and fast-check properties
- [x] 2.2 Add `src/portal/save.ts` (`SAVE_VERSION` 1, `Save`, `toSave`, `fromSave` returning the skipped count, `parseSave` on a zod schema of the action union with a compile-time mutual-assignability assertion against `Action`); verify the save round trip, the four malformed-save refusals, the other-content load with its count, and that commenting out one schema branch fails `pnpm typecheck`
- [x] 2.3 Add `src/portal/keyword.ts` (`canonicalKeyword`, `KEYWORD_CANON_VERSION` 1) and `test/fixtures/keyword-vectors.json` with the edge-whitespace, decomposed-versus-precomposed, case, empty, and interior-whitespace pairs; verify the four keyword scenarios, that the two normalisation forms hash to one digest, and that the vector test fails when a vector is edited

## 3. The portal: moves, views, text

- [x] 3.1 Add `src/portal/moves.ts` (`Move`, `moves`, `successions`) in the fixed order of design D6; verify the applicable-moves-apply property over reachable states, the content-driven count scenario against a content object built in the test, and the dead-creature scenario
- [x] 3.2 Add `src/portal/views.ts` with the month, kit, calendar, roster, meet, and succession views per the client-portal spec; verify the round-trip property, the meet-view-is-the-narration scenario, the prospects-come-from-the-sim scenario, and that no view field name or value refers to timing, position, colour, or layout (extend the vocabulary ban to `views.ts`)
- [x] 3.3 Add `src/portal/text.ts` (`renderText`, `renderMeet`) built by walking the views, and the leaf-walk helper `leaves(view)` the completeness tests share; verify the every-fact-is-on-the-page test over every scene once 4.1 lands, and byte-identical output on deeply equal states
- [x] 3.4 Add `test/client-literals.test.ts` per design D8 covering `src/portal` (the content-id, stat, rank, class, and intensity ban) and, once 7.x exists, `src/web` (the same plus the action-literal ban); verify it passes on the portal and fails when `'strike'` is inserted into `moves.ts`
- [x] 3.5 Fill `src/portal/index.ts` (the public surface: session, save, keyword, moves, views, text, scenes) and write `src/portal/README.md` (what the portal is, the fact-versus-arrangement line, the boundary, the text renderer as the reference renderer); verify `pnpm boundaries` passes and `src/cli` and `src/web` can import only the barrel

## 4. Scenes and their goldens

- [x] 4.1 Add `src/portal/scenes.ts` (the zod schema, `SCENES`, `sceneSession(id, content)`) and `tools/scenes.ts` generating `src/portal/scenes.json` for the six scenes of design D11 from the reference keyword and one fixed seed; verify each scene's condition in `test/scenes.test.ts`, that two generator runs write identical files, and that the purse scene is reachable (or record it as unreachable per D11 and say so in the README)
- [x] 4.2 Commit the text goldens `test/fixtures/scenes/<id>.txt` via `toMatchFileSnapshot` for every scene, plus `renderMeet` for the meet scene; verify the golden test passes, fails when a view gains a field without regeneration, and that `test/README.md` lists the scene goldens and their regeneration rule beside the other fixtures

## 5. Play mode

- [x] 5.1 Add `src/cli/play.ts` (the command grammar of the headless-cli delta, prefix matching on ids, canonical keywords at the prompt, `save`/`load` through the portal) and `--play`, `--load` on `src/cli/index.ts`; verify the four play-mode scenarios, including the flags-exact-prompts-canonical one, with `test/play.test.ts` spawning the CLI on a fixed script against a file snapshot
- [x] 5.2 Update `src/cli/README.md` (the play mode, its commands, the flag-versus-prompt rule, and that play mode is a client of the portal while headless mode is the sim's door); verify the command table matches the parser

## 6. The portal half is done

- [x] 6.1 Verify `pnpm check` passes, `pnpm harness` leaves `snapshots/` byte-identical, `pnpm sim --play --seed 42` plays a month by hand, and update `README.md` (running it, roadmap item 9 as two halves with the first done) so the portal half can land on its own if the brief is not yet written

## 7. The brief and the client scaffold

- [ ] 7.1 **STOPPED HERE.** The gate: verify `docs/design.md`'s feel section is human-written and names a palette of four to six named values, two typefaces with roles, a layout concept, and the one memorable element; if it does not, stop here, report which of the four is missing, and do not proceed to 7.2 or choose any of them
- [ ] 7.2 Add `react`, `react-dom`, `@types/react`, `@types/react-dom`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks` at exact versions; add `index.html`, `vite.config.ts`, the `dev`, `build`, and `preview` scripts, `vite/client` types and `src/portal` to `tsconfig.web.json`, `src/**/*.tsx` and `src/web/**/*.css` to the prettier globs, and the `jsx-a11y`, `react-hooks`, JSX-`style`-ban, and `Date`-ban-except-`seed.ts` ESLint blocks; verify `pnpm build` emits `dist/`, `pnpm typecheck` and `pnpm lint` pass on a hello-world `main.tsx`, and a scratch `<img>` without `alt` fails lint
- [ ] 7.3 Write `src/web/theme.css` (`@import 'tailwindcss'`, the `@theme` block with every token from the brief, `@font-face` for the brief's faces) and bundle the faces as woff2 under `src/web/fonts/` after checking each licence permits it; verify the no-colour-outside-the-theme test passes on the empty component tree and fails when a hex literal is added to a component

## 8. The client: store, shrine, farm, moves

- [ ] 8.1 Add `src/web/store.ts` (the `useReducer` over `{ session, ui }` of design D9), `src/web/seed.ts` (`drawSeed`, the one clock read), and the URL handling for `seed`, `keyword`, and `scene`; verify unit tests that the session half calls only the portal, that `Date` anywhere but `seed.ts` fails lint, and that `?seed=42&keyword=reference` starts without drawing a seed
- [ ] 8.2 Add `Shrine.tsx` (keyword entry through `canonicalKeyword`), `Farm.tsx` (the month view, `<meter>` for meters and stats), and `Moves.tsx` (`<button>` per move, `disabled` with the reason as the accessible description, the reason-to-words map keyed by `InapplicableReason`); verify `test/client-content.test.ts` renders to static markup against a different-count content and finds one control per drill and intensity, per food, and per tournament and class, and that `test/client-literals.test.ts` now covers `src/web` and passes
- [ ] 8.3 Add `Kit.tsx`, `Calendar.tsx`, `Roster.tsx`, and `Succession.tsx` over their views, and the autosave effect with export and import through `parseSave`; verify the alternate-content render finds one kit entry per technique the breed may know and one calendar row per tournament, and a unit test that a refused import leaves the store unchanged

## 9. The client: the meet and its pacing

- [ ] 9.1 Add `src/web/pacing.ts` (`PACING`, `REDUCED`, `pace(log, table)`) and `Meet.tsx` revealing cues with transitions on `transform` and `opacity` only, `prefers-reduced-motion` selecting `REDUCED`; verify the cues-follow-the-log property, that `pace` is the only module reading a log's events, and that the meet scene renders its final frame synchronously under reduced motion
- [ ] 9.2 Add `Gallery.tsx` at the gallery route rendering every component in every state from the scenes plus hand-built fixtures (a full roster, every reason at once); verify it renders to static markup with no error against the shipped content

## 10. The browser suite and the goldens

- [ ] 10.1 Add `@playwright/test` pinned to the release whose Chromium is build 1194 and `@axe-core/playwright`; add `e2e/playwright.config.ts` per design D14 (fixed viewport, reduced motion, fixed colour scheme, animations disabled, caret hidden, platform-free snapshot paths, `vite preview` web server) and the `e2e` script; add `e2e` to `tsconfig.json`; verify `pnpm exec playwright test --list` runs without downloading a browser in the remote environment
- [ ] 10.2 Add `e2e/scenes.spec.ts` (aria golden, screenshot golden, axe with zero violations for every scene and the gallery) and commit the goldens under `e2e/goldens/` from one run in the pinned browser; verify a second run passes, a scratch markup change fails the aria golden naming the scene, and a scratch `<img>` without `alt` fails the audit
- [ ] 10.3 Add `e2e/completeness.spec.ts` (every leaf of every view of each scene occurs in the aria snapshot; one button per move with its applicability), `e2e/keyboard.spec.ts` (the keyboard-play scenario with a visible focus indicator), `e2e/storage.spec.ts` (reload keeps the farm; a bad import is refused), `e2e/network.spec.ts` (no request leaves the origin on any scene), and `e2e/motion.spec.ts` (reduced-motion tree equals the paced tree after every cue); verify all pass and that removing one view field from `Farm.tsx` fails completeness
- [ ] 10.4 Wire the gate: `check` gains `build` and `e2e` in that order, CI installs the pinned Chromium before the gates, runs the same steps in the same order, and uploads `test-results/` on failure; prettier ignores `e2e/goldens`; verify CI is green on the branch and that a run with a deliberately drifted golden uploads the diff artifact and fails

## 11. Play a life, and the docs

- [ ] 11.1 The done condition: with `pnpm dev`, a human plays one creature from the shrine to a succession through the client; record in `README.md` "Current status" that it happened, which scene the human judged weakest, and what moved in the tokens as a result (tokens only; the agent changes no component's look on its own judgment)
- [ ] 11.2 Update `src/web/README.md` (the portal, the store, the pacing table, the tokens, the goldens and their regeneration rule, the URL parameters), `README.md` (running the client, roadmap item 9 done), `test/README.md` (the client tests), and `snapshots/README.md` if the goldens' regeneration rule is documented beside the snapshots'; verify no reference to "empty until", "roadmap step 4", or "no UI" remains outside the archived changes and ADRs
- [ ] 11.3 pnpm check passes; if tuning.json changed, regenerate and commit snapshots/

## Apply notes

The portal half (0 through 6) is done and landed. `pnpm check` passes,
`pnpm harness` leaves all three snapshots byte-identical to the hashes taken
before any of it started, and `pnpm sim --play --seed 42` plays a month by
hand.

Task 7.1 is the gate, and it fails. `docs/design.md`'s feel section reads
`_TBD._` and names none of the four things the React half needs: no palette
of four to six named values, no two typefaces with roles, no layout concept,
and no memorable element. Per 7.1 the apply stops here rather than choosing
any of them, and 7.2 onward are untouched.

Two findings from the half that landed, both recorded where they were found
rather than worked around:

- **The purse scene's generator diverges from design D11.** D11 had the
  greedy driver enter every affordable meet including the ones below its
  rank. On the committed economy that is a money pump -- the rank E meets are
  free and a trained creature wins them -- so the purse never empties and the
  scene is unreachable. Chasing only the meets that would promote it empties
  the purse at month 16 of a 25-month life. `tools/scenes.ts` carries the
  reasoning.
- **`techniqueProspects` lists only what a drill teaches.** The techniques
  delta says "every technique whose `breeds` include `origin.breed` and whose
  id is not in `creature.techniques`", which on its face includes an innate
  technique a creature somehow does not know -- and such a prospect has no
  drill to name. Content validation makes `innate` and `drill` exact
  opposites and a newborn is seated with every innate technique its breed
  has, so the two readings coincide on every reachable creature.
  `src/sim/systems/techniques.ts` says so and names the divergence.
