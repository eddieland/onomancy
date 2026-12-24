# The creatures

Any word gives a creature. The breed gives it one of a few body plans. The word
decides everything else about it.

## How a creature is made

`Looks` (`src/stage/looks/looks.ts`) is plain data. It names a plan, the parts
on it, a coat, a palette, a temper, and a voice. `src/ranch/animal.ts` makes it
from the breed and the word.

A plan is one file in `src/stage/creature/plans/`. It holds:

| Field | What it says |
| --- | --- |
| `build` | where the bones are, and how the clay sits on them, up to the neck |
| `manner` | how it walks, sits, bows, and turns its head |
| `figure` | which side is its belly, how its hair lies, and the sizes of its face |
| `addParts` | the parts that only this plan has |
| `moves` | the moves that it makes in its own way |

All plans share the head, the parts, the coats, the moves, and the ways to walk
(`gaits.ts`). A shared move works on every plan, because a pose means the
same thing on each one (`pose.ts`).

`pnpm herd` shows the creatures of thirty words side by side, as the game makes
them. `pnpm herd --query 'angle=62&flat=1'` shows their shadows.

## To add a plan

1. Write `src/stage/creature/plans/<id>.ts`, and put it in `PLAN`
   (`src/stage/creature/plans.ts`).
2. Name it in `src/stage/looks/looks.ts`: `PlanId`, `PLANS`, `PARTS`,
   `PLAN_NAMES`, and the comment at the top. `PARTS` says which ears, horns,
   tails, backs, and mouths suit it.
3. Give it to a breed in `src/ranch/cast.json`.
4. Say how many feet it has in `test/stage-creature.test.ts`. When it can slide,
   add it to the walking test in `test/stage-alive.test.ts`.
5. Look at it: `pnpm shot 'lab.html?view=sheet&words=…'` for the body, and
   `view=alive&plan=<id>&act=nap,eat,play` or `&walk=1` for how it moves.

`src/stage/looks/words.ts` can tie a word to it, for the lab and for the game.
