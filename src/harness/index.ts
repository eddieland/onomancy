/**
 * Entry point for the balance harness. `pnpm harness --policy greedy --runs 2000`.
 *
 * Placeholder. Parses arguments and exits non-zero until the sim exists.
 */
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    policy: { type: 'string', default: 'all' },
    runs: { type: 'string', default: '1000' },
    seed: { type: 'string', default: '1' },
    out: { type: 'string', default: 'snapshots' },
  },
});

console.error(
  `onomancy harness: not implemented yet (policy=${values.policy}, runs=${values.runs}, seed=${values.seed}, out=${values.out})`,
);
process.exitCode = 1;
