# src/content

Content is data, not code (ADR 0003).

- `data/` holds the JSON: `breeds.json`, `training.json` (drills),
  `foods.json`, `tournaments.json` (the ranked calendar and its opponents,
  each with a technique list and a stance), `techniques.json` (what a
  creature learns and fights with), and every balance constant in
  `tuning.json`.
- `schema/` holds the zod schemas that describe that JSON.
- `validate.ts` parses `data/` against `schema/` and fails loudly.

This directory depends on nothing else in `src/`. The sim receives validated
content as an argument; it never loads files.

Every number on a technique is a content field, like a drill's gains, and
none of them is a `tuning.json` key: a technique's numbers are that
technique's, not the game's. The three technique classes are the exception in
the other direction -- they are fixed in `schema/technique.ts` rather than
being content ids, because the `stance` payload, the stance policies, and the
class-liveness assertion all need a closed set the type checker can see. A
fourth class is a design decision, not a content edit.

Two rules on `techniques.json` are enforced rather than conventional, and both
are the class triangle's. An attack's `bypass` is the share of a held ward it
drives through and a ward's must be 0; and every breed must have a technique
in every class, because selection falls through, so a breed with nothing in a
class fights two of its three stances identically (ADR 0013).

A balance change is a diff to `data/tuning.json` plus a harness snapshot
diff. It gets no spec and no code change. A change to a technique field or an
opponent's style is the same kind of change and follows the same rule, with
one addition: it may move `test/fixtures/battle-log-golden.json`, and the
commit has to say so.
