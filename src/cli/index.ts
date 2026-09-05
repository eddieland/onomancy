/**
 * Headless entry point. `pnpm sim --seed 42 --policy balanced --until-death`.
 *
 * Dispatches actions and prints state, month by month. No game logic lives
 * here: every number on the page came out of `reduce`.
 */
import { parseArgs } from 'node:util';

import { loadContent } from '@content/validate.ts';
import type { Content, StatId } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import { isPolicyName, policies, policyNames } from '@policies/index.ts';
import type { Policy } from '@policies/index.ts';
import type { Regimen, State } from '@sim/index.ts';
import { defaultBreedId, initialState, reduce, statTotal } from '@sim/index.ts';

const MONTHS_PER_YEAR = 12;

interface MonthRecord {
  readonly month: number;
  readonly regimen: Regimen;
  readonly food: string | null;
  readonly stats: Record<StatId, number>;
  readonly fatigue: number;
  readonly stress: number;
  readonly fullness: number;
  readonly weight: number;
  readonly lifespan: number;
}

interface Lifecycle {
  readonly seed: number;
  readonly policy: string;
  readonly breed: string;
  readonly months: readonly MonthRecord[];
  readonly summary: { readonly lifetimeMonths: number; readonly finalStatTotal: number };
}

/**
 * One finished month: what was done with it, taken from the ledger before it
 * turned over, and the creature it left behind, taken from after. Reporting
 * the creature post-aging is what makes the last line of a run read
 * `lifespan 0`.
 */
function snapshotMonth(before: State, after: State, food: string | null): MonthRecord {
  return {
    month: before.month,
    regimen: before.ledger.regimen,
    food,
    stats: { ...after.creature.stats },
    fatigue: after.creature.fatigue,
    stress: after.creature.stress,
    fullness: after.creature.fullness,
    weight: after.creature.weight,
    lifespan: after.creature.lifespan,
  };
}

/**
 * Runs the policy month by month, recording the state at each month's end --
 * after the regimen and the meal, before the calendar turns over -- so the
 * printed line describes the month it is labelled with.
 */
function drive(
  policy: Policy,
  policyName: string,
  seed: number,
  maxMonths: number,
  content: Content,
): Lifecycle {
  const breed = defaultBreedId(content);
  let state = initialState(seed, breed, content);
  const months: MonthRecord[] = [];
  let food: string | null = null;

  while (state.creature.lifespan > 0 && state.month < maxMonths) {
    const action = policy(state, content);
    if (action.type === 'feed') food = action.food;

    const next = reduce(state, action, content);
    if (next === state) {
      throw new Error(`sim: policy stalled at month ${String(state.month)}`);
    }

    if (action.type === 'advance_month') {
      months.push(snapshotMonth(state, next, food));
      food = null;
    }
    state = next;
  }

  return {
    seed,
    policy: policyName,
    breed,
    months,
    summary: { lifetimeMonths: state.month, finalStatTotal: statTotal(state.creature.stats) },
  };
}

function formatMonth(record: MonthRecord): string {
  const stats = STAT_IDS.map((stat) => `${stat} ${String(record.stats[stat]).padStart(3)}`).join('  ');
  return [
    `month ${String(record.month).padStart(3)}`,
    record.regimen.padEnd(5),
    (record.food ?? '-').padEnd(12),
    stats,
    `fat ${String(record.fatigue).padStart(3)}`,
    `str ${String(record.stress).padStart(3)}`,
    `ful ${String(record.fullness).padStart(3)}`,
    `wgt ${String(record.weight).padStart(3)}`,
    `life ${String(record.lifespan).padStart(3)}`,
  ].join('  ');
}

function integer(raw: string, label: string): number {
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new Error(`sim: --${label} must be an integer, got '${raw}'`);
  }
  return value;
}

function main(): number {
  const { values } = parseArgs({
    options: {
      seed: { type: 'string', default: '1' },
      policy: { type: 'string', default: 'balanced' },
      years: { type: 'string', default: '6' },
      'until-death': { type: 'boolean', default: false },
      json: { type: 'boolean', default: false },
    },
  });

  if (!isPolicyName(values.policy)) {
    console.error(`sim: unknown policy '${values.policy}'. Available: ${policyNames.join(', ')}`);
    return 1;
  }

  const seed = integer(values.seed, 'seed');
  const years = integer(values.years, 'years');
  if (years <= 0) throw new Error(`sim: --years must be positive, got '${values.years}'`);

  // --until-death wins if both are given.
  const maxMonths = values['until-death'] ? Number.POSITIVE_INFINITY : years * MONTHS_PER_YEAR;

  const content = loadContent();
  const lifecycle = drive(policies[values.policy], values.policy, seed, maxMonths, content);

  if (values.json) {
    console.log(JSON.stringify(lifecycle, null, 2));
    return 0;
  }

  console.log(`seed ${String(lifecycle.seed)}  policy ${lifecycle.policy}  breed ${lifecycle.breed}`);
  for (const record of lifecycle.months) {
    console.log(formatMonth(record));
  }
  console.log(
    `summary: lifetimeMonths ${String(lifecycle.summary.lifetimeMonths)}  finalStatTotal ${String(lifecycle.summary.finalStatTotal)}`,
  );
  return 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
