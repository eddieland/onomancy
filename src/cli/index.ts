/**
 * Headless entry point. `pnpm sim --seed 42 --policy greedy --years 6`.
 *
 * Placeholder. Parses arguments and exits non-zero until the sim exists.
 */
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    policy: { type: 'string', default: 'balanced' },
    years: { type: 'string', default: '6' },
    json: { type: 'boolean', default: false },
  },
});

console.error(
  `onomancy sim: not implemented yet (seed=${values.seed}, policy=${values.policy}, years=${values.years}, json=${String(values.json)})`,
);
process.exitCode = 1;
