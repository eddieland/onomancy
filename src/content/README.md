# src/content

Content is data, not code (ADR 0003).

- `data/` holds the JSON. Breeds, techniques, tournaments, and every balance
  constant in `tuning.json`.
- `schema/` holds the zod schemas that describe that JSON.
- `validate.ts` parses `data/` against `schema/` and fails loudly.

This directory depends on nothing else in `src/`. The sim receives validated
content as an argument; it never loads files.

A balance change is a diff to `data/tuning.json` plus a harness snapshot
diff. It gets no spec and no code change.
