# test

Unit and property tests (Vitest + fast-check). Path aliases from
`tsconfig.json` resolve here via `vitest.config.ts`.

`helpers.ts` and `arbitraries.ts` are shared fixtures, not test files: the
committed content is the fixture, and there is no mock sim.

Keep in mind: unit tests will never tell us the economy is broken. The
balance harness in `src/harness` is the real test suite. Tests here guard
mechanics and invariants (replay determinism, monotone lifespan, stat caps),
not balance.
