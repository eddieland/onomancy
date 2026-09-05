# src/content/schema

Zod schemas for everything in `../data`. One file per data file:
`breed.ts`, `training.ts`, `food.ts`, `tuning.ts`. `stats.ts` holds the six
stat ids and the two per-stat block shapes they all share; `index.ts`
composes the four into `Content`.

Schemas are the contract between content authors and the sim. Types used by
the sim are inferred from these schemas, not written by hand.

Every object is a `strictObject`, so an unknown key fails validation rather
than being silently dropped. Cross-file checks that zod cannot express live
in `../validate.ts`.
