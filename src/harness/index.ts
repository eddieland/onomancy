/**
 * Entry point for the balance harness. `pnpm harness --runs 5000`.
 *
 * Two modes, both on by default:
 *
 * - `single` runs every raising policy over the same seed set and writes
 *   `snapshots/raising-loop.json`. One creature per run.
 * - `chained` runs every disposition over the same seed set, each farm raising
 *   `--generations` creatures in a line under `balanced`, and writes
 *   `snapshots/generations/chained-runs.json`. This is the one that can say
 *   whether the prestige ratchet does anything.
 *
 * Each mode prints one line per design assertion and the process exits
 * non-zero if any assertion in either file failed. Snapshots are written
 * either way: a failing balance point is still a balance point, and the diff
 * is how you read it (ADR 0004).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

import type { Content } from '@content/schema/index.ts';
import { loadContent } from '@content/validate.ts';
import type { DispositionName, PolicyName } from '@policies/index.ts';
import {
  chain,
  dispositionNames,
  dispositions,
  isPolicyName,
  policies,
  policyNames,
} from '@policies/index.ts';
import { rankIndex } from '@sim/index.ts';

import type { AssertionResult, ChainedSamples, GenerationDistributions } from './assertions.ts';
import {
  chainedMoneyBoundAssertions,
  controlAssertions,
  decelerationAssertions,
  dominanceAssertions,
  moneyBoundAssertions,
  rankProgressionAssertions,
  ratchetClimbAssertions,
  tradeOffAssertions,
} from './assertions.ts';
import type { GenerationResult } from './generations.ts';
import { runFarm } from './generations.ts';
import { CLIMBABLE_RANKS, runLifecycle } from './run.ts';
import type { Summary } from './stats.ts';
import { cliffsDelta, summarize } from './stats.ts';

const SNAPSHOT_VERSION = 2;
const SNAPSHOT_FILE = 'raising-loop.json';
const CHAINED_SNAPSHOT_VERSION = 1;
const CHAINED_SNAPSHOT_FILE = join('generations', 'chained-runs.json');
const DEFAULT_RUNS = 5000;
const DEFAULT_CHAIN_RUNS = 2000;
const DEFAULT_GENERATIONS = 9;
const DEFAULT_SEED = 1;
const MILLI = 1000;

/** The raising policy every chained farm is driven by. */
const CHAINED_RAISING_POLICY: PolicyName = 'balanced';

const MODES = ['single', 'chained', 'all'] as const;
type Mode = (typeof MODES)[number];

function isMode(name: string): name is Mode {
  return (MODES as readonly string[]).includes(name);
}

/** The rank the design assertion measures reach to: the top of the ladder. */
const TOP_RANK = CLIMBABLE_RANKS[CLIMBABLE_RANKS.length - 1] ?? 'A';

interface PolicySample {
  readonly lifetimeMonths: number[];
  readonly peakRank: number[];
  readonly finalMoney: number[];
  readonly finalStatTotal: number[];
  /** Months at which each rank above `E` was first held, over the runs that got there. */
  readonly promotion: Record<string, number[]>;
  /** Worst `finalMoney - lifetimeMonths * boundPerMonth` seen under this policy. */
  readonly worstOverrun: number;
}

interface MetricSummaries {
  readonly lifetimeMonths: Summary;
  readonly peakRank: Summary;
  readonly finalMoney: Summary;
  readonly finalStatTotal: Summary;
  readonly promotion: Record<string, Summary | null>;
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
  const peakRank: number[] = [];
  const finalMoney: number[] = [];
  const finalStatTotal: number[] = [];
  const promotion: Record<string, number[]> = {};
  for (const rank of CLIMBABLE_RANKS) promotion[rank] = [];
  let worstOverrun = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < runs; i += 1) {
    const result = runLifecycle(policies[name], seed + i, content, name);
    lifetimeMonths.push(result.lifetimeMonths);
    peakRank.push(result.peakRank);
    finalMoney.push(result.finalMoney);
    finalStatTotal.push(result.finalStatTotal);

    for (const rank of CLIMBABLE_RANKS) {
      const month = result.promotionMonth[rank];
      if (month !== null && month !== undefined) promotion[rank]?.push(month);
    }

    const overrun = result.finalMoney - result.lifetimeMonths * content.tuning.money.boundPerMonth;
    if (overrun > worstOverrun) worstOverrun = overrun;
  }

  return { lifetimeMonths, peakRank, finalMoney, finalStatTotal, promotion, worstOverrun };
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

/** A rank nobody reached has no distribution to summarize, and says so. */
function promotionSummaries(taken: PolicySample): Record<string, Summary | null> {
  const summaries: Record<string, Summary | null> = {};
  for (const rank of CLIMBABLE_RANKS) {
    const months = taken.promotion[rank] ?? [];
    summaries[rank] = months.length === 0 ? null : summarize(months);
  }
  return summaries;
}

function summarizePolicy(taken: PolicySample): MetricSummaries {
  return {
    lifetimeMonths: summarize(taken.lifetimeMonths),
    peakRank: summarize(taken.peakRank),
    finalMoney: summarize(taken.finalMoney),
    finalStatTotal: summarize(taken.finalStatTotal),
    promotion: promotionSummaries(taken),
  };
}

/** Share of runs whose peak rank is the top of the ladder, in thousandths. */
function reachedTopRank(taken: PolicySample): number {
  const top = rankIndex(TOP_RANK);
  const reached = taken.peakRank.filter((rank) => rank >= top).length;
  return Math.trunc((reached * MILLI) / taken.peakRank.length);
}

/** Keys are written in a fixed order so the diff reads the same way every time. */
function buildSnapshot(
  seed: number,
  runs: number,
  content: Content,
  samples: ReadonlyMap<PolicyName, PolicySample>,
): Snapshot {
  const summaries: Record<string, MetricSummaries> = {};
  for (const name of [...samples.keys()].sort()) {
    const taken = samples.get(name);
    if (taken === undefined) continue;
    summaries[name] = summarizePolicy(taken);
  }

  const trainHeavy = samples.get('train-heavy');
  const restHeavy = samples.get('rest-heavy');
  const balanced = samples.get('balanced');
  if (trainHeavy === undefined || restHeavy === undefined || balanced === undefined) {
    throw new Error('harness: the design assertions need all three policies');
  }

  const deltas = {
    lifetimeDelta: cliffsDelta(trainHeavy.lifetimeMonths, restHeavy.lifetimeMonths),
    peakRankDelta: cliffsDelta(trainHeavy.peakRank, restHeavy.peakRank),
    statTotalDelta: cliffsDelta(trainHeavy.finalStatTotal, restHeavy.finalStatTotal),
  };

  const worstOverrun = Math.max(...[...samples.values()].map((taken) => taken.worstOverrun));

  return {
    version: SNAPSHOT_VERSION,
    seed,
    runs,
    tuningVersion: content.tuning.version,
    policies: summaries,
    comparisons: {
      // Cliff's delta of train-heavy against rest-heavy, in thousandths.
      'train-heavy-vs-rest-heavy': {
        lifetimeMonths: deltas.lifetimeDelta,
        peakRank: deltas.peakRankDelta,
        finalStatTotal: deltas.statTotalDelta,
      },
    },
    assertions: [
      ...tradeOffAssertions(deltas),
      ...rankProgressionAssertions(reachedTopRank(balanced)),
      ...moneyBoundAssertions({ worstOverrun, initial: content.tuning.money.initial }),
    ],
  };
}

// ---------------------------------------------------------------------------
// Chained mode: one farm, several creatures, one disposition.
// ---------------------------------------------------------------------------

/** One generation of one disposition, as sampled. Arrays, one entry per farm. */
interface GenerationSample {
  readonly lifetimeMonths: number[];
  readonly peakRank: number[];
  readonly monthsToPeak: number[];
  readonly monthsBeyondFloor: number[];
  readonly climbOrder: number[];
  readonly finalStatTotal: number[];
  readonly finalMoney: number[];
  readonly coachesAtArrival: number[];
  /** Ages at which each rank above `E` was first held, over the creatures that got there. */
  readonly promotion: Record<string, number[]>;
  offspring: number;
  capHit: number;
  perfectClimb: number;
}

interface DispositionSample {
  readonly generations: GenerationSample[];
  /** Worst `finalMoney - farmMonthAtDeath * boundPerMonth` over every creature. */
  worstOverrun: number;
}

interface GenerationSummaries {
  readonly count: number;
  readonly lifetimeMonths: Summary;
  readonly peakRank: Summary;
  readonly monthsToPeak: Summary;
  /** Months past the calendar's floor for that peak rank. 0 is a perfect climb. */
  readonly monthsBeyondFloor: Summary;
  readonly finalStatTotal: Summary;
  readonly finalMoney: Summary;
  readonly coachesAtArrival: Summary;
  readonly promotion: Record<string, Summary | null>;
  /** Thousandths of this generation that arrived as an offspring. */
  readonly offspring: number;
  /** Thousandths with any stat at `stats.cap` at death. */
  readonly capHit: number;
  /** Thousandths that held the top rank no later than the calendar's floor age. */
  readonly perfectClimb: number;
}

/** One generation against the one before it, under the same disposition. */
interface Increment {
  readonly generation: number;
  readonly climbOrder: number;
  readonly finalStatTotal: number;
  readonly medianStatTotalDiff: number;
}

/** One disposition against another, generation by generation. */
interface Comparison {
  readonly generation: number;
  readonly climbOrder: number;
  readonly finalStatTotal: number;
  readonly medianStatTotalDiff: number;
}

interface ChainedSnapshot {
  readonly version: number;
  readonly seed: number;
  readonly chainRuns: number;
  readonly generations: number;
  readonly raisingPolicy: string;
  readonly tuningVersion: number;
  readonly dispositions: Record<
    string,
    { readonly generations: readonly GenerationSummaries[]; readonly increments: readonly Increment[] }
  >;
  readonly comparisons: Record<string, readonly Comparison[]>;
  readonly assertions: readonly AssertionResult[];
}

function emptyGenerationSample(): GenerationSample {
  const promotion: Record<string, number[]> = {};
  for (const rank of CLIMBABLE_RANKS) promotion[rank] = [];
  return {
    lifetimeMonths: [],
    peakRank: [],
    monthsToPeak: [],
    monthsBeyondFloor: [],
    climbOrder: [],
    finalStatTotal: [],
    finalMoney: [],
    coachesAtArrival: [],
    promotion,
    offspring: 0,
    capHit: 0,
    perfectClimb: 0,
  };
}

function record(into: GenerationSample, result: GenerationResult): void {
  into.lifetimeMonths.push(result.lifetimeMonths);
  into.peakRank.push(result.peakRank);
  into.monthsToPeak.push(result.monthsToPeak);
  into.monthsBeyondFloor.push(result.monthsBeyondFloor);
  into.climbOrder.push(result.climbOrder);
  into.finalStatTotal.push(result.finalStatTotal);
  into.finalMoney.push(result.finalMoney);
  into.coachesAtArrival.push(result.coachesAtArrival);
  for (const rank of CLIMBABLE_RANKS) {
    const age = result.promotionAge[rank];
    if (age !== null && age !== undefined) into.promotion[rank]?.push(age);
  }
  if (result.offspring) into.offspring += 1;
  if (result.capHit) into.capHit += 1;
  if (result.perfectClimb) into.perfectClimb += 1;
}

/**
 * `chainRuns` farms under one disposition, on seeds `seed + i`. Every
 * disposition gets the same seed set, so a comparison between two of them
 * isolates the disposition and nothing else.
 */
function sampleChained(
  name: DispositionName,
  seed: number,
  chainRuns: number,
  generations: number,
  content: Content,
): DispositionSample {
  const policy = chain(policies[CHAINED_RAISING_POLICY], dispositions[name]);
  const perGeneration = Array.from({ length: generations }, emptyGenerationSample);
  let worstOverrun = Number.NEGATIVE_INFINITY;

  for (let run = 0; run < chainRuns; run += 1) {
    for (const result of runFarm(policy, seed + run, content, generations, name)) {
      const into = perGeneration[result.generation];
      if (into === undefined) continue;
      record(into, result);

      const overrun = result.finalMoney - result.farmMonthAtDeath * content.tuning.money.boundPerMonth;
      if (overrun > worstOverrun) worstOverrun = overrun;
    }
  }

  return { generations: perGeneration, worstOverrun };
}

function share(count: number, total: number): number {
  return total === 0 ? 0 : Math.trunc((count * MILLI) / total);
}

function summarizeGeneration(taken: GenerationSample): GenerationSummaries {
  const count = taken.finalStatTotal.length;
  const promotion: Record<string, Summary | null> = {};
  for (const rank of CLIMBABLE_RANKS) {
    const ages = taken.promotion[rank] ?? [];
    promotion[rank] = ages.length === 0 ? null : summarize(ages);
  }

  return {
    count,
    lifetimeMonths: summarize(taken.lifetimeMonths),
    peakRank: summarize(taken.peakRank),
    monthsToPeak: summarize(taken.monthsToPeak),
    monthsBeyondFloor: summarize(taken.monthsBeyondFloor),
    finalStatTotal: summarize(taken.finalStatTotal),
    finalMoney: summarize(taken.finalMoney),
    coachesAtArrival: summarize(taken.coachesAtArrival),
    promotion,
    offspring: share(taken.offspring, count),
    capHit: share(taken.capHit, count),
    perfectClimb: share(taken.perfectClimb, count),
  };
}

/** What the assertions see: distributions and shares, nothing else. */
function distributions(taken: DispositionSample): readonly GenerationDistributions[] {
  return taken.generations.map((generation) => ({
    climbOrder: generation.climbOrder,
    finalStatTotal: generation.finalStatTotal,
    perfectClimb: share(generation.perfectClimb, generation.finalStatTotal.length),
    capHit: share(generation.capHit, generation.finalStatTotal.length),
  }));
}

function increments(taken: DispositionSample): readonly Increment[] {
  const rows: Increment[] = [];
  for (let generation = 1; generation < taken.generations.length; generation += 1) {
    const now = taken.generations[generation];
    const before = taken.generations[generation - 1];
    if (now === undefined || before === undefined) continue;
    rows.push({
      generation,
      climbOrder: cliffsDelta(now.climbOrder, before.climbOrder),
      finalStatTotal: cliffsDelta(now.finalStatTotal, before.finalStatTotal),
      medianStatTotalDiff: summarize(now.finalStatTotal).p50 - summarize(before.finalStatTotal).p50,
    });
  }
  return rows;
}

/** The pairs the snapshot reports. The assertions read a subset of them. */
const COMPARISON_PAIRS: readonly (readonly [DispositionName, DispositionName])[] = [
  ['always-coach', 'always-combine'],
  ['coach-then-combine', 'always-coach'],
  ['coach-then-combine', 'always-combine'],
  ['always-coach', 'no-ratchet'],
  ['always-combine', 'no-ratchet'],
  ['coach-then-combine', 'no-ratchet'],
];

function compare(a: DispositionSample, b: DispositionSample): readonly Comparison[] {
  const rows: Comparison[] = [];
  const span = Math.min(a.generations.length, b.generations.length);
  for (let generation = 0; generation < span; generation += 1) {
    const left = a.generations[generation];
    const right = b.generations[generation];
    if (left === undefined || right === undefined) continue;
    rows.push({
      generation,
      climbOrder: cliffsDelta(left.climbOrder, right.climbOrder),
      finalStatTotal: cliffsDelta(left.finalStatTotal, right.finalStatTotal),
      medianStatTotalDiff: summarize(left.finalStatTotal).p50 - summarize(right.finalStatTotal).p50,
    });
  }
  return rows;
}

/** Keys are written in a fixed order so the diff reads the same way every time. */
function buildChainedSnapshot(
  seed: number,
  chainRuns: number,
  generations: number,
  content: Content,
  samples: ReadonlyMap<DispositionName, DispositionSample>,
): ChainedSnapshot {
  const perDisposition: Record<
    string,
    { generations: readonly GenerationSummaries[]; increments: readonly Increment[] }
  > = {};
  const forAssertions: Record<string, readonly GenerationDistributions[]> = {};

  for (const name of dispositionNames) {
    const taken = samples.get(name);
    if (taken === undefined) throw new Error(`harness: the chained assertions need '${name}'`);
    perDisposition[name] = {
      generations: taken.generations.map(summarizeGeneration),
      increments: increments(taken),
    };
    forAssertions[name] = distributions(taken);
  }

  const comparisons: Record<string, readonly Comparison[]> = {};
  for (const [left, right] of COMPARISON_PAIRS) {
    const a = samples.get(left);
    const b = samples.get(right);
    if (a === undefined || b === undefined) continue;
    comparisons[`${left}-vs-${right}`] = compare(a, b);
  }

  const chained: ChainedSamples = forAssertions;
  const worstOverrun = Math.max(...[...samples.values()].map((taken) => taken.worstOverrun));

  return {
    version: CHAINED_SNAPSHOT_VERSION,
    seed,
    chainRuns,
    generations,
    raisingPolicy: CHAINED_RAISING_POLICY,
    tuningVersion: content.tuning.version,
    dispositions: perDisposition,
    comparisons,
    assertions: [
      ...ratchetClimbAssertions(chained),
      ...decelerationAssertions(chained),
      ...dominanceAssertions(chained),
      ...controlAssertions(chained),
      ...chainedMoneyBoundAssertions({ worstOverrun, initial: content.tuning.money.initial }),
    ],
  };
}

function writeSnapshot(path: string, snapshot: Snapshot): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
}

function writeChainedSnapshot(path: string, snapshot: ChainedSnapshot): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
}

/** Prints an assertion block the same way for both modes. */
function report(label: string, assertions: readonly AssertionResult[]): boolean {
  for (const assertion of assertions) {
    console.log(
      `  ${assertion.id}: passed: ${String(assertion.passed)} (observed ${String(assertion.observed)}, threshold ${String(assertion.threshold)})`,
    );
  }
  const passed = assertions.every((assertion) => assertion.passed);
  if (!passed) console.log(`  ${label}: at least one assertion failed`);
  return passed;
}

function runSingle(seed: number, runs: number, out: string, content: Content): boolean {
  const samples = new Map<PolicyName, PolicySample>();
  for (const name of policyNames) samples.set(name, sample(name, seed, runs, content));

  const snapshot = buildSnapshot(seed, runs, content, samples);
  const path = join(out, SNAPSHOT_FILE);
  writeSnapshot(path, snapshot);

  console.log(`harness: ${String(runs)} runs per policy, seed ${String(seed)} -> ${path}`);
  return report('single', snapshot.assertions);
}

function runChained(
  seed: number,
  chainRuns: number,
  generations: number,
  out: string,
  content: Content,
): boolean {
  const samples = new Map<DispositionName, DispositionSample>();
  for (const name of dispositionNames) {
    samples.set(name, sampleChained(name, seed, chainRuns, generations, content));
  }

  const snapshot = buildChainedSnapshot(seed, chainRuns, generations, content, samples);
  const path = join(out, CHAINED_SNAPSHOT_FILE);
  writeChainedSnapshot(path, snapshot);

  console.log(
    `harness: ${String(chainRuns)} farms x ${String(generations)} generations per disposition, seed ${String(seed)} -> ${path}`,
  );
  return report('chained', snapshot.assertions);
}

function main(): number {
  const { values } = parseArgs({
    options: {
      policy: { type: 'string', default: 'all' },
      mode: { type: 'string', default: 'all' },
      runs: { type: 'string', default: String(DEFAULT_RUNS) },
      'chain-runs': { type: 'string', default: String(DEFAULT_CHAIN_RUNS) },
      generations: { type: 'string', default: String(DEFAULT_GENERATIONS) },
      seed: { type: 'string', default: String(DEFAULT_SEED) },
      out: { type: 'string', default: 'snapshots' },
    },
  });

  const runs = positiveInt(values.runs, 'runs');
  const chainRuns = positiveInt(values['chain-runs'], 'chain-runs');
  const generations = positiveInt(values.generations, 'generations');
  const seed = integer(values.seed, 'seed');

  if (!isMode(values.mode)) {
    console.error(`harness: unknown mode '${values.mode}'. Available: ${MODES.join(', ')}`);
    return 1;
  }
  if (values.policy !== 'all' && !isPolicyName(values.policy)) {
    console.error(`harness: unknown policy '${values.policy}'. Available: ${policyNames.join(', ')}`);
    return 1;
  }

  const content = loadContent();

  // A subset run is for eyeballing one policy; it cannot answer the design
  // assertions, so it prints and leaves the committed snapshots alone.
  if (values.policy !== 'all') {
    const taken = sample(values.policy, seed, runs, content);
    console.log(JSON.stringify({ policy: values.policy, ...summarizePolicy(taken) }, null, 2));
    return 0;
  }

  let passed = true;
  if (values.mode !== 'chained') passed = runSingle(seed, runs, values.out, content) && passed;
  if (values.mode !== 'single')
    passed = runChained(seed, chainRuns, generations, values.out, content) && passed;

  return passed ? 0 : 1;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
