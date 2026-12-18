# src/web

The thin client. Today it is a plain page, and the React client is not started.

The plain page shows `renderText` and one button per move the portal
enumerates. It carries no style, because the brief below does not exist yet.
It makes the game playable in a browser until the React client replaces it.

| File | Responsibility |
| --- | --- |
| `index.ts` | The shrine form, the moves, and the text render. |
| `seed.ts` | The one clock read. It draws a seed when the URL names none. |
| `storage.ts` | The portal's save, in and out of `localStorage`. |

The URL carries `seed` and `keyword`, so an address reproduces a farm's origin.
A reload keeps the farm when the stored save has the same origin.

The portal half of roadmap item 9 has landed underneath this directory. It covers
the session, the save, the canonical keyword, and every move with the sim's
reason. It also covers the views, the text renderer, and six curated scenes
with a golden each. The game is playable by hand, through `pnpm sim --play`.

What is missing is the brief. A human writes four things into the feel section
of [`docs/design.md`](../../docs/design.md) before the React client starts:

- a palette of four to six named values
- two typefaces with roles
- a layout concept
- the one memorable element

Those four become the `@theme` tokens, and nothing else decides them. An agent
must not fill that section in. An agent cannot see a screen (ADR 0005). Every
value it chose would be a default with a justification attached. This
client has to be somebody's.

When the React client exists, it will use Vite, React, and Tailwind. It will import the sim
through `src/sim/index.ts` for types. It will take every value it renders from
`src/portal`. It will contain no game logic, and it will never construct an
action. Every move on screen is one the portal enumerated
([ADR 0014](../../docs/decisions/0014-the-client-is-a-portal.md)). The client
dispatches moves and renders views. That is all.
