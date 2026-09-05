/**
 * Entry point for the balance harness. `pnpm harness --runs 5000`.
 *
 * Runs every policy over the same seed set, writes `snapshots/raising-loop.json`,
 * prints one line per design assertion, and exits non-zero if any of them
 * failed. The snapshot is written either way: a failing balance point is
 * still a balance point, and the diff is how you read it (ADR 0004).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

import type { Content } from '@content/schema/index.ts';
import { loadContent } from '@content/validate.ts';
import type { PolicyName } from '@policies/index.ts';
import { isPolicyName, policies, policyNames } from '@policies/index.ts';

import type { AssertionResult } from './assertions.ts';
import { tradeOffAssertions } from './assertions.ts';
import { runLifecycle } from './run.ts';
import type { Summary } from './stats.ts';
import { cliffsDelta, summarize } from './stats.ts';

const SNAPSHOT_VERSION = 1;
const SNAPSHOT_FILE = 'raising-loop.json';
const DEFAULT_RUNS = 5000;
const DEFAULT_SEED = 1;

interface PolicySample {
  readonly lifetimeMonths: number[];
  readonly finalStatTotal: number[];
}

interface MetricSummaries {
  readonly lifetimeMonths: Summary;
  readonly finalStatTotal: Summary;
}

interface Snapshot {
  readonly version: number;
  readonly seed: number;
  readonly runs: number;
  readonly tuningVersion: number;
  readonly policies: Record<string, MetricSummaries>;
  readonly comparisons: Record<string, Record<string, number>>;
  readonly assertions: readonly AssertionResult[];
}

function sample(name: PolicyName, seed: number, runs: number, content: Content): PolicySample {
  const lifetimeMonths: number[] = [];
  const finalStatTotal: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const result = runLifecycle(policies[name], seed + i, content, name);
    lifetimeMonths.push(result.lifetimeMonths);
    finalStatTotal.push(result.finalStatTotal);
  }
  return { lifetimeMonths, finalStatTotal };
}

function positiveInt(raw: string, label: string): number {
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`harness: --${label} must be a positive integer, got '${raw}'`);
  }
  return value;
}

function integer(raw: string, label: string): number {
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new Error(`harness: --${label} must be an integer, got '${raw}'`);
  }
  return value;
}

/** Keys are written in a fixed order so the diff reads the same way every time. */
function buildSnapshot(
  seed: number,
  runs: number,
  tuningVersion: number,
  samples: ReadonlyMap<PolicyName, PolicySample>,
): Snapshot {
  const summaries: Record<string, MetricSummaries> = {};
  for (const name of [...samples.keys()].sort()) {
    const taken = samples.get(name);
    if (taken === undefined) continue;
    summaries[name] = {
      lifetimeMonths: summarize(taken.lifetimeMonths),
      finalStatTotal: summarize(taken.finalStatTotal),
    };
  }

  const trainHeavy = samples.get('train-heavy');
  const restHeavy = samples.get('rest-heavy');
  if (trainHeavy === undefined || restHeavy === undefined) {
    throw new Error('harness: the design assertion needs both train-heavy and rest-heavy');
  }

  const deltas = {
    lifetimeDelta: cliffsDelta(trainHeavy.lifetimeMonths, restHeavy.lifetimeMonths),
    statTotalDelta: cliffsDelta(trainHeavy.finalStatTotal, restHeavy.finalStatTotal),
  };

  return {
    version: SNAPSHOT_VERSION,
    seed,
    runs,
    tuningVersion,
    policies: summaries,
    comparisons: {
      // Cliff's delta of train-heavy against rest-heavy, in thousandths.
      'train-heavy-vs-rest-heavy': {
        lifetimeMonths: deltas.lifetimeDelta,
        finalStatTotal: deltas.statTotalDelta,
      },
    },
    assertions: tradeOffAssertions(deltas),
  };
}

function writeSnapshot(path: string, snapshot: Snapshot): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
}

function main(): number {
  const { values } = parseArgs({
    options: {
      policy: { type: 'string', default: 'all' },
      runs: { type: 'string', default: String(DEFAULT_RUNS) },
      seed: { type: 'string', default: String(DEFAULT_SEED) },
      out: { type: 'string', default: 'snapshots' },
    },
  });

  const runs = positiveInt(values.runs, 'runs');
  const seed = integer(values.seed, 'seed');
  const content = loadContent();

  if (values.policy !== 'all' && !isPolicyName(values.policy)) {
    console.error(`harness: unknown policy '${values.policy}'. Available: ${policyNames.join(', ')}`);
    return 1;
  }

  const selected: readonly PolicyName[] = values.policy === 'all' ? policyNames : [values.policy];

  const samples = new Map<PolicyName, PolicySample>();
  for (const name of selected) {
    samples.set(name, sample(name, seed, runs, content));
  }

  // A subset run is for eyeballing one policy; it cannot answer the design
  // assertion, so it prints and leaves the committed snapshot alone.
  if (values.policy !== 'all') {
    for (const [name, taken] of samples) {
      console.log(
        JSON.stringify(
          {
            policy: name,
            lifetimeMonths: summarize(taken.lifetimeMonths),
            finalStatTotal: summarize(taken.finalStatTotal),
          },
          null,
          2,
        ),
      );
    }
    return 0;
  }

  const snapshot = buildSnapshot(seed, runs, content.tuning.version, samples);
  const path = join(values.out, SNAPSHOT_FILE);
  writeSnapshot(path, snapshot);

  console.log(`harness: ${String(runs)} runs per policy, seed ${String(seed)} -> ${path}`);
  for (const assertion of snapshot.assertions) {
    console.log(
      `  ${assertion.id}: passed: ${String(assertion.passed)} (observed ${String(assertion.observed)}, threshold ${String(assertion.threshold)})`,
    );
  }

  return snapshot.assertions.every((assertion) => assertion.passed) ? 0 : 1;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
