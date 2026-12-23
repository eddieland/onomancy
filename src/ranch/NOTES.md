# Prototype notes

The state of the work. Read this first when you continue it. The stack is a prototype. Nothing in it merges without the
owner.

## The stack

| Order | Branch | Holds |
| --- | --- | --- |
| 1 | `claude/ranch-stage` | `src/stage`: creatures, voices, and the ranch, from plain data. ADR 0016. |
| 2 | `claude/ranch-rules` | The creature has a say (ADR 0017), and calls from the corner (ADR 0018). |
| 3 | `claude/ranch-client` | `src/ranch`, `ranch.html`, the play tool, and the two proposals in `docs/brief/`. |

## Status

- [x] Stage: creatures from a word, their feelings, their idle life, and 31 actions
- [x] Stage: the ranch, with weather, seasons, time of day, a crowd, and a supper bowl
- [x] Stage: voices, ambience, and music. No person has listened to them.
- [x] Rules: the creature has a say
- [x] Rules: calls from the corner
- [x] Client: a life, a farewell, a succession, and a family on the ranch
- [x] One file to open: `pnpm build:ranch`
- [x] Critic rounds one and two
- [ ] Critic round three
- [ ] A person plays it
- [ ] A real phone runs it. The picture lowers its own resolution when frames run long, but nobody has measured that.

## Known limits

- A life takes about an hour at normal speed. The button "Faster" shortens it.
- The first meets, at rank E, are easy. Rank C is a wall for about a year and a half. The page now says so.
- There are three foods, so the search for a favorite is short.
- No harness policy calls from the corner. A separate simulation chose the value of `corner.edge`.
- Tastes, tempers, and the look of a word come from different sources. The hash does not know what a word means.
