# src/web

The thin client. Still empty, and the reason has changed.

It used to say "empty until the harness is green". The harness is green. The
portal half of roadmap item 9 has landed underneath this directory. It covers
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

When it exists, it will use Vite, React, and Tailwind. It will import the sim
through `src/sim/index.ts` for types. It will take every value it renders from
`src/portal`. It will contain no game logic, and it will never construct an
action. Every move on screen is one the portal enumerated
([ADR 0014](../../docs/decisions/0014-the-client-is-a-portal.md)). The client
dispatches moves and renders views. That is all.
