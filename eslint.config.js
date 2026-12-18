// @ts-check
import js from '@eslint/js'
import vitest from '@vitest/eslint-plugin'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Things the sim core may never touch. Each entry is a source of
 * non-determinism or platform-dependence that would break replay
 * (see ADR 0001). Add to this list; do not remove from it.
 */
const simBannedProperties = [
    { object: 'Math', property: 'random', message: 'Use the seeded RNG from @sim/rng.' },
    { object: 'Date', property: 'now', message: 'Wall-clock time is forbidden in the sim. Time is an input.' },
    {
        object: 'performance',
        property: 'now',
        message: 'Wall-clock time is forbidden in the sim. Time is an input.',
    },
    { object: 'crypto', property: 'randomUUID', message: 'Use the seeded RNG from @sim/rng.' },
    { object: 'crypto', property: 'getRandomValues', message: 'Use the seeded RNG from @sim/rng.' },
    // Not bit-identical across JS engines; replay tests would become machine-dependent.
    { object: 'Math', property: 'pow', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'exp', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'log', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'sin', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'cos', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'tan', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
    { object: 'Math', property: 'atan2', message: 'Use integer or fixed-point math in the sim (ADR 0001).' },
]

export default tseslint.config(
    {
        ignores: [
            'node_modules/**',
            'dist/**',
            'coverage/**',
            'snapshots/**',
            'openspec/**',
            '.dependency-cruiser.cjs',
        ],
    },

    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,

    {
        languageOptions: {
            parserOptions: {
                projectService: { allowDefaultProject: ['*.js'] },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
            'no-console': 'error',
        },
    },

    // ---------------------------------------------------------------------
    // src/sim: pure, deterministic, zero I/O. These rules are the mechanical
    // half of the invariants in AGENTS.md. dependency-cruiser covers imports.
    // ---------------------------------------------------------------------
    {
        files: ['src/sim/**/*.ts'],
        rules: {
            'no-restricted-properties': ['error', ...simBannedProperties],
            'no-restricted-globals': [
                'error',
                { name: 'Date', message: 'Wall-clock time is forbidden in the sim. Time is an input.' },
                { name: 'performance', message: 'Wall-clock time is forbidden in the sim.' },
                { name: 'crypto', message: 'Use the seeded RNG from @sim/rng.' },
                { name: 'setTimeout', message: 'The sim is synchronous and tick-based.' },
                { name: 'setInterval', message: 'The sim is synchronous and tick-based.' },
                { name: 'queueMicrotask', message: 'The sim is synchronous and tick-based.' },
                { name: 'fetch', message: 'No I/O in the sim.' },
                { name: 'process', message: 'No I/O or environment access in the sim.' },
                { name: 'console', message: 'No I/O in the sim. Return data; let the caller print it.' },
            ],
            'no-restricted-syntax': [
                'error',
                { selector: 'AwaitExpression', message: 'The sim is synchronous.' },
                { selector: 'FunctionDeclaration[async=true]', message: 'The sim is synchronous.' },
                { selector: 'ArrowFunctionExpression[async=true]', message: 'The sim is synchronous.' },
                {
                    selector: 'NewExpression[callee.name="Date"]',
                    message: 'Wall-clock time is forbidden in the sim.',
                },
            ],
            // "A numeric literal in src/sim is a bug." Every balance constant
            // belongs in src/content/data/tuning.json (ADR 0003).
            '@typescript-eslint/no-magic-numbers': [
                'error',
                {
                    ignore: [-1, 0, 1, 2],
                    ignoreArrayIndexes: true,
                    ignoreEnums: true,
                    ignoreNumericLiteralTypes: true,
                    ignoreReadonlyClassProperties: true,
                    ignoreTypeIndexes: true,
                    enforceConst: true,
                    detectObjects: false,
                },
            ],
        },
    },

    // ---------------------------------------------------------------------
    // The one exception to the numeric-literal rule, scoped to exactly one
    // file. `src/sim/hash.ts` holds the frozen shrine hash, whose mixing
    // constants are the algorithm and not balance (ADR 0010). Every other
    // src/sim rule -- no I/O, no floats, no Math.pow -- still applies to it,
    // because the block above still matches it and this one turns off nothing
    // else.
    // ---------------------------------------------------------------------
    {
        files: ['src/sim/hash.ts'],
        rules: {
            '@typescript-eslint/no-magic-numbers': 'off',
        },
    },

    // ---------------------------------------------------------------------
    // src/portal: the layer both clients go through. As pure as the sim and
    // for the same reason -- it is the same code under the browser, the play
    // mode, and the tests, and a clock or a draw in it would make a scene's
    // golden a different file every run (ADR 0014).
    //
    // Not the numeric-literal rule: a renderer that pads a column to a width
    // has a number in it, and that number is not balance.
    // ---------------------------------------------------------------------
    {
        files: ['src/portal/**/*.ts'],
        rules: {
            'no-restricted-properties': [
                'error',
                { object: 'Math', property: 'random', message: 'The portal draws nothing; the sim owns the RNG.' },
                { object: 'Date', property: 'now', message: 'No wall clock in the portal. Time is an input.' },
                { object: 'performance', property: 'now', message: 'No wall clock in the portal.' },
                { object: 'crypto', property: 'randomUUID', message: 'The portal draws nothing.' },
                { object: 'crypto', property: 'getRandomValues', message: 'The portal draws nothing.' },
            ],
            'no-restricted-globals': [
                'error',
                { name: 'Date', message: 'No wall clock in the portal. Time is an input.' },
                { name: 'performance', message: 'No wall clock in the portal.' },
                { name: 'crypto', message: 'The portal draws nothing.' },
                { name: 'setTimeout', message: 'The portal is synchronous; the renderer paces (ADR 0011).' },
                { name: 'setInterval', message: 'The portal is synchronous; the renderer paces (ADR 0011).' },
                { name: 'queueMicrotask', message: 'The portal is synchronous.' },
                { name: 'fetch', message: 'No I/O in the portal.' },
                { name: 'process', message: 'No I/O or environment access in the portal.' },
                { name: 'console', message: 'No I/O in the portal. Return a string; let the client print it.' },
            ],
            'no-restricted-syntax': [
                'error',
                { selector: 'AwaitExpression', message: 'The portal is synchronous.' },
                { selector: 'FunctionDeclaration[async=true]', message: 'The portal is synchronous.' },
                { selector: 'ArrowFunctionExpression[async=true]', message: 'The portal is synchronous.' },
                { selector: 'NewExpression[callee.name="Date"]', message: 'No wall clock in the portal.' },
            ],
        },
    },

    // Everything outside the sim runs on Node and may do I/O.
    {
        files: ['src/cli/**/*.ts', 'src/harness/**/*.ts', 'tools/**/*.ts', 'test/**/*.ts'],
        languageOptions: { globals: { ...globals.node } },
        rules: {
            'no-console': 'off',
        },
    },

    // ---------------------------------------------------------------------
    // Test files, scoped to match `include` in vitest.config.ts. The suite is
    // what enforces the invariants in AGENTS.md, and a focused test reduces
    // it to a fraction of itself while every other gate still reports green.
    // Two rules, named explicitly rather than pulled from the plugin's
    // recommended preset, so a version bump cannot widen the set.
    // ---------------------------------------------------------------------
    {
        files: ['test/**/*.ts', 'src/**/*.test.ts'],
        plugins: { vitest },
        rules: {
            'vitest/no-focused-tests': 'error',
            'vitest/no-disabled-tests': 'error',
        },
    },

    // The web client runs in a browser. It must contain no game logic;
    // that rule is enforced by review and by dependency-cruiser, not here.
    {
        files: ['src/web/**/*.{ts,tsx}'],
        languageOptions: {
            globals: { ...globals.browser },
            // The project service reads tsconfig.json, which has no DOM types.
            parserOptions: { projectService: false, project: './tsconfig.web.json' },
        },
    },

    // Root config files.
    {
        files: ['*.js', '*.ts'],
        languageOptions: { globals: { ...globals.node } },
    },
    {
        files: ['**/*.js'],
        extends: [tseslint.configs.disableTypeChecked],
    },
)
