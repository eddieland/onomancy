# The creatures

Any word gives a creature. The breed decides its body. The word decides
everything else about it. A child must know each breed from its shadow alone.

## The twelve

Twenty body plans were drawn as shadows on one sheet. Two agents who had not
drawn them chose from the sheet, one for difference and one for charm. They
agreed on eleven. The twelfth of the first choice, a body that is all neck, had
a shadow that reads as rude. These are the twelve, with the changes that the two
asked for.

| Breed | Shadow | Moves | What it wants |
| --- | --- | --- | --- |
| Loam Strider | a loaf on four legs, with a hump of moss | plods | that nothing changes |
| Cinderstrut | tall, on two legs, with a fan on its head | struts | applause |
| Mirefox | high shoulders, and a tail as large as itself | slinks | your sandwich |
| Rollick | a ball of blunt burrs | rolls, and overshoots | to arrive first |
| Longsock | a long sock with a cuff and a loose toe | inches | to find its other half |
| Flummoth | a small round body, and crumpled wings | flutters into things | the lamp |
| Thatchback | a cottage on a snail, with a crooked chimney | slides | to be asked in |
| Hushbell | a tilted bell with two small feet under it | floats | not to be heard |
| Mulchkin | a bulb under tall leaves | tiptoes on its roots | five more minutes |
| Bedlurk | a large one with arms to the ground and one bent horn | walks on its knuckles | a smaller bed |
| Stiltskein | a ball of wool on six high knees | picks its way | to tidy up |
| Trivet | a pot on three legs, with a trunk for a spout | trots, and rattles | to sit down |

The breed that the game first called Ashvane becomes the Cinderstrut. World of
Warcraft has a family with the old name. A web search on 2026-12-24 found no
game creature with any of the other names.

The next one is chosen too: the Dawdle, long and low on six short legs. It is
already a plan, and rivals use it.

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
| `own` | the parts that only this plan has |
| `moves` | the moves that it makes in its own way |

All plans share the head, the parts, the coats, the moves, and the ways to get
about (`gaits.ts`). A shared move works on every plan, because a pose means the
same thing on each one (`pose.ts`).

`pnpm herd` shows the creatures of thirty words side by side, as the game makes
them. `pnpm herd --query 'angle=62&flat=1'` shows their shadows.
