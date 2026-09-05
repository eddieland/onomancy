# src/content/schema

Zod schemas for everything in `../data`. One file per data file is the
intended shape: `breed.ts`, `technique.ts`, `tournament.ts`, `tuning.ts`.

Schemas are the contract between content authors and the sim. Types used by
the sim are inferred from these schemas, not written by hand.
