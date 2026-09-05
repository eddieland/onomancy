# test

Unit and property tests (Vitest + fast-check). Path aliases from
`tsconfig.json` resolve here via `vitest.config.ts`.

Keep in mind: unit tests will never tell us the economy is broken. The
balance harness in `src/harness` is the real test suite. Tests here guard
mechanics and invariants (replay determinism, monotone lifespan, stat caps),
not balance.
