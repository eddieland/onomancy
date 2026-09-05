/**
 * Headless entry point. `pnpm sim --seed 42 --policy balanced --until-death`.
 *
 * Dispatches actions and prints state, month by month. No game logic lives
 * here: every number on the page came out of `reduce`.
 */
import { parseArgs } from 'node:util';

import { loadContent } from '@content/validate.ts';
import type { Content, RankId, StatId } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import { isPolicyName, policies, policyNames } from '@policies/index.ts';
import type { Policy } from '@policies/index.ts';
import type { Regimen, State, TournamentResult } from '@sim/index.ts';
import { defaultBreedId, initialState, RANK_IDS, reduce, statTotal } from '@sim/index.ts';

/** Every rank a creature can be promoted to: the ladder minus its bottom rung. */
const CLIMBABLE_RANKS: readonly RankId[] = RANK_IDS.slice(1);

interface MonthRecord {
  readonly month: number;
  readonly regimen: Regimen;
  readonly tournament: TournamentResult | null;
  readonly food: string | null;
  readonly stats: Record<StatId, number>;
  readonly fatigue: number;
  readonly stress: number;
  readonly fullness: number;
  readonly weight: number;
  readonly lifespan: number;
  readonly rank: RankId;
  readonly money: number;
}

interface Summary {
  readonly lifetimeMonths: number;
  readonly peakRank: RankId;
  /** Month each rank above `E` was first held, or null for one never reached. */
  readonly promotionMonth: Readonly<Record<string, number | null>>;
  readonly finalMoney: number;
  readonly finalStatTotal: number;
}

interface Lifecycle {
  readonly seed: number;
  readonly policy: string;
  readonly breed: string;
  readonly months: readonly MonthRecord[];
  readonly summary: Summary;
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
    tournament: before.ledger.tournament,
    food,
    stats: { ...after.creature.stats },
    fatigue: after.creature.fatigue,
    stress: after.creature.stress,
    fullness: after.creature.fullness,
    weight: after.creature.weight,
    lifespan: after.creature.lifespan,
    rank: after.creature.rank,
    money: after.money,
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

  // Rank is watched between reductions: the state says which rank a creature
  // holds, never the month it earned it.
  const promotionMonth: Record<string, number | null> = {};
  for (const rank of CLIMBABLE_RANKS) promotionMonth[rank] = null;

  while (state.creature.lifespan > 0 && state.month < maxMonths) {
    const action = policy(state, content);
    if (action.type === 'feed') food = action.food;

    const next = reduce(state, action, content);
    if (next === state) {
      throw new Error(`sim: policy stalled at month ${String(state.month)}`);
    }
    if (next.creature.rank !== state.creature.rank) {
      promotionMonth[next.creature.rank] = next.month;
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
    summary: {
      lifetimeMonths: state.month,
      peakRank: state.creature.rank,
      promotionMonth,
      finalMoney: state.money,
      finalStatTotal: statTotal(state.creature.stats),
    },
  };
}

/** `won 2` / `lost 1` / `-`: the result and how far the bracket got. */
function formatResult(result: TournamentResult | null): string {
  if (result === null) return '-';
  return `${result.won ? 'won' : 'lost'} ${String(result.roundsWon)}`;
}

function formatMonth(record: MonthRecord): string {
  const stats = STAT_IDS.map((stat) => `${stat} ${String(record.stats[stat]).padStart(3)}`).join('  ');
  return [
    `month ${String(record.month).padStart(3)}`,
    record.regimen.padEnd(7),
    formatResult(record.tournament).padEnd(6),
    (record.food ?? '-').padEnd(12),
    stats,
    `fat ${String(record.fatigue).padStart(3)}`,
    `str ${String(record.stress).padStart(3)}`,
    `ful ${String(record.fullness).padStart(3)}`,
    `wgt ${String(record.weight).padStart(3)}`,
    `life ${String(record.lifespan).padStart(3)}`,
    `rank ${record.rank}`,
    `money ${String(record.money).padStart(5)}`,
  ].join('  ');
}

function formatSummary(summary: Summary): string {
  const promotions = CLIMBABLE_RANKS.map(
    (rank) => `${rank} ${summary.promotionMonth[rank] === null ? '-' : String(summary.promotionMonth[rank])}`,
  ).join(' ');
  return [
    `summary: lifetimeMonths ${String(summary.lifetimeMonths)}`,
    `peakRank ${summary.peakRank}`,
    `promoted ${promotions}`,
    `finalMoney ${String(summary.finalMoney)}`,
    `finalStatTotal ${String(summary.finalStatTotal)}`,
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

  const content = loadContent();

  // --until-death wins if both are given.
  const maxMonths = values['until-death']
    ? Number.POSITIVE_INFINITY
    : years * content.tuning.calendar.monthsPerYear;

  const lifecycle = drive(policies[values.policy], values.policy, seed, maxMonths, content);

  if (values.json) {
    console.log(JSON.stringify(lifecycle, null, 2));
    return 0;
  }

  console.log(`seed ${String(lifecycle.seed)}  policy ${lifecycle.policy}  breed ${lifecycle.breed}`);
  for (const record of lifecycle.months) {
    console.log(formatMonth(record));
  }
  console.log(formatSummary(lifecycle.summary));
  return 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
