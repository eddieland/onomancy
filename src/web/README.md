# src/web

Thin client. Still empty, and the reason has changed.

It used to say "empty until the harness is green". The harness is green, and
the portal half of roadmap item 9 has landed underneath this directory: the
session, the save, the canonical keyword, every move with the sim's reason,
the views, the text renderer, and six curated scenes with a golden each. The
game is playable, by hand, through `pnpm sim --play`.

What is missing is the brief. Before the React client starts, a human writes
into [`docs/design.md`](../../docs/design.md)'s feel section: a palette of
four to six named values, two typefaces with roles, a layout concept, and the
one memorable element. Those become the `@theme` tokens and nothing else
decides them. An agent must not fill that section in -- it cannot see a
screen (ADR 0005), so every value it chose would be a default with a
justification attached, and the one thing this client has to be is somebody's.

When it exists it will be Vite + React + Tailwind. It will import the sim
through `src/sim/index.ts` for types and take every value it renders from
`src/portal`, it will contain no game logic, and it will never construct an
action: every move on screen is one the portal enumerated
([ADR 0014](../../docs/decisions/0014-the-client-is-a-portal.md)). It
dispatches moves and renders views. That is all.
