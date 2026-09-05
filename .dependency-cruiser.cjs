/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  // -------------------------------------------------------------------------
  // Module boundaries. These are the single-package substitute for workspace
  // packages (ADR 0006). Directory names are the boundary; this file is the
  // enforcement. Layering, top to bottom:
  //
  //   web  ->  cli  ->  harness  ->  policies  ->  sim  ->  content
  //
  // Lower layers never import from higher ones. `sim` imports only `content`
  // and pure-rand. `web` sees `sim` only through its public barrel.
  // -------------------------------------------------------------------------
  forbidden: [
    {
      name: 'sim-imports-only-content',
      severity: 'error',
      comment:
        'src/sim is the pure core. It may import from src/sim, src/content, and pure-rand. Nothing else (ADR 0001).',
      from: { path: '^src/sim/' },
      to: {
        // pnpm resolves packages through node_modules/.pnpm/<pkg>@<ver>/node_modules/<pkg>/,
        // so match the package segment anywhere under node_modules.
        pathNot: ['^src/sim/', '^src/content/', '/node_modules/pure-rand/'],
      },
    },
    {
      name: 'sim-no-node-builtins',
      severity: 'error',
      comment: 'No I/O, no clock, no environment in the sim. Everything is an input (ADR 0001).',
      from: { path: '^src/sim/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'sim-no-json-except-content',
      severity: 'error',
      comment: 'The sim receives content as an argument; it does not load files.',
      from: { path: '^src/sim/' },
      to: { path: '\\.json$', pathNot: '^src/content/data/' },
    },
    {
      name: 'content-imports-only-content',
      severity: 'error',
      comment: 'src/content is data plus zod schemas. It depends on nothing in the game.',
      from: { path: '^src/content/' },
      to: { path: '^src/', pathNot: '^src/content/' },
    },
    {
      name: 'policies-below-harness',
      severity: 'error',
      comment: 'Policies are scripted players. They see sim and content, not the harness, cli, or web.',
      from: { path: '^src/policies/' },
      to: { path: ['^src/harness/', '^src/cli/', '^src/web/'] },
    },
    {
      name: 'harness-below-cli',
      severity: 'error',
      comment: 'The harness never imports the cli or the web client.',
      from: { path: '^src/harness/' },
      to: { path: ['^src/cli/', '^src/web/'] },
    },
    {
      name: 'cli-never-imports-web',
      severity: 'error',
      comment: 'The cli is the headless entry point; it must run without a browser.',
      from: { path: '^src/cli/' },
      to: { path: '^src/web/' },
    },
    {
      name: 'web-no-sim-internals',
      severity: 'error',
      comment:
        'The web client is a thin client. It may import the sim only through src/sim/index.ts, never systems/, reduce, state, or rng directly. No game logic in src/web.',
      from: { path: '^src/web/' },
      to: { path: '^src/sim/', pathNot: '^src/sim/index\\.ts$' },
    },
    {
      name: 'web-no-harness-or-policies',
      severity: 'error',
      comment: 'The harness and scripted policies are tooling, not client code.',
      from: { path: '^src/web/' },
      to: { path: ['^src/harness/', '^src/policies/'] },
    },
    {
      name: 'nothing-imports-web',
      severity: 'error',
      comment: 'src/web is a leaf. Nothing depends on it.',
      from: { path: '^src/', pathNot: '^src/web/' },
      to: { path: '^src/web/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Cycles make the reducer order-dependent and the boundaries meaningless.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-test-files-in-src-graph',
      severity: 'error',
      comment: 'Production modules must not import test files.',
      from: { path: '^src/', pathNot: '\\.test\\.ts$' },
      to: { path: '\\.test\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      // dependency-cruiser ignores package `exports` maps by default, and
      // pure-rand 8 exposes only subpath exports. Honour them.
      exportsFields: ['exports'],
      conditionNames: ['import', 'module', 'types', 'node', 'default'],
      extensions: ['.ts', '.tsx', '.d.ts', '.js', '.mjs', '.cjs', '.json'],
    },
    reporterOptions: {
      dot: { collapsePattern: 'node_modules/(?:@[^/]+/[^/]+|[^/]+)' },
      text: { highlightFocused: true },
    },
  },
};
