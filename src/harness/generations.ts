/**
 * One farm, several creatures. The unit of work behind every number in the
 * chained snapshot.
 *
 * `run.ts` measures a lifecycle; this measures a *line* of them. Everything
 * here is per creature and dated from that creature's own arrival, because
 * the farm's month counter never resets and a generation-3 creature promoted
 * in farm month 220 has not taken 220 months to do it.
 */
import type { Content, RankId } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import type { Policy } from '@policies/index.ts';
import type { State } from '@sim/index.ts';
import {
  defaultBreedId,
  initialState,
  nextRank,
  RANK_IDS,
  rankIndex,
  reduce,
  startingRank,
  statTotal,
} from '@sim/index.ts';

import { CLIMBABLE_RANKS } from './run.ts';

/** The top of the ladder: the rank a perfect climb ends at. */
const TOP_RANK: RankId = RANK_IDS[RANK_IDS.length - 1] ?? 'A';

/** Age each rank above `E` was first held, or null for one never reached. */
export type PromotionAges = Readonly<Record<string, number | null>>;

export interface GenerationResult {
  /** 0 for the farm's first creature. */
  readonly generation: number;
  /** Months this creature lived. */
  readonly lifetimeMonths: number;
  /** Highest rank held, as an ordinal. Rank never falls, so it died holding it. */
  readonly peakRank: number;
  /** Age at which the peak rank was first held. 0 for a creature that never promoted. */
  readonly monthsToPeak: number;
  /** For each rank above `E`, the age it was first held. */
  readonly promotionAge: PromotionAges;
  /** Peak rank and speed as one total order, higher is better. See `climbKey`. */
  readonly climbOrder: number;
  readonly finalStatTotal: number;
  /** The farm's purse when this creature died. It belongs to the farm, not to it. */
  readonly finalMoney: number;
  /** Farm month at this creature's death. What the money bound is read against. */
  readonly farmMonthAtDeath: number;
  /** True when any of the six stats sat at `stats.cap` at death. */
  readonly capHit: boolean;
  /** True when this creature arrived as an offspring rather than a newborn. */
  readonly offspring: boolean;
  /** Coaches seated when this creature arrived. */
  readonly coachesAtArrival: number;
  /** True when it held rank `A` no later than the calendar's floor age. */
  readonly perfectClimb: boolean;
}

/**
 * The calendar's floor on the climb for a creature arriving at farm month
 * `arrivalMonth`: the age at which it would hold the top rank if it won the
 * first meet at its own rank in every month from its arrival, at most one meet
 * a month.
 *
 * Read off the calendar, not off tuning. It is what "as fast as this ladder
 * allows" means, and once a generation sits at it the climb order cannot
 * improve however strong the creatures get.
 */
export function perfectClimbAge(arrivalMonth: number, content: Content): number {
  const monthsPerYear = content.tuning.calendar.monthsPerYear;
  // Every rank has a meet (content validation says so), so the worst case is
  // one promotion a year. The bound only keeps a broken calendar from hanging.
  const limit = RANK_IDS.length * monthsPerYear;

  let rank: RankId = startingRank();
  for (let age = 0; age <= limit; age += 1) {
    const monthOfYear = (arrivalMonth + age) % monthsPerYear;
    const meet = content.tournaments.find(
      (tournament) => tournament.rank === rank && tournament.monthOfYear === monthOfYear,
    );
    if (meet === undefined) continue;
    rank = nextRank(rank);
    if (rank === TOP_RANK) return age;
  }
  return limit;
}

/**
 * Peak rank and the age it was reached, as one integer, higher is better.
 *
 * `rank * (L + 1) - age` with `L` the longest lifespan in content, so no age
 * can ever reach across a rank boundary and the order is exactly "higher rank
 * first, then sooner". One integer rather than a pair because Cliff's delta
 * wants a scalar and the existing `stats.ts` already computes it.
 */
export function climbKey(peakRank: number, monthsToPeak: number, content: Content): number {
  const longest = Math.max(...content.breeds.map((breed) => breed.lifespanMonths));
  return peakRank * (longest + 1) - monthsToPeak;
}

/**
 * A policy that stops making progress would otherwise spin forever, and in
 * chained mode it could also stall at a succession rather than at a month.
 * Either way the reducer's identity is the exact condition.
 */
function assertProgress(before: State, after: State, policyName: string): void {
  if (before === after) {
    throw new Error(
      `harness: policy '${policyName}' emitted an action with no effect at farm month ${String(before.month)}`,
    );
  }
}

/** Drives one creature to death and measures it, dating everything from its arrival. */
function observe(
  start: State,
  policy: Policy,
  content: Content,
  offspring: boolean,
  policyName: string,
): { readonly result: GenerationResult; readonly state: State } {
  const arrivalMonth = start.month;
  const coachesAtArrival = start.coaches.length;

  // Rank is observed between reductions rather than reconstructed afterwards:
  // the state carries the rank a creature holds, not when it earned it.
  const promotionAge: Record<string, number | null> = {};
  for (const rank of CLIMBABLE_RANKS) promotionAge[rank] = null;
  let monthsToPeak = 0;

  let state = start;
  while (state.creature.lifespan > 0) {
    const next = reduce(state, policy(state, content), content);
    assertProgress(state, next, policyName);
    if (next.creature.rank !== state.creature.rank) {
      const age = next.month - arrivalMonth;
      promotionAge[next.creature.rank] = age;
      monthsToPeak = age;
    }
    state = next;
  }

  const peakRank = rankIndex(state.creature.rank);
  const topAge = promotionAge[TOP_RANK];

  return {
    result: {
      generation: state.generation,
      lifetimeMonths: state.month - arrivalMonth,
      peakRank,
      monthsToPeak,
      promotionAge,
      climbOrder: climbKey(peakRank, monthsToPeak, content),
      finalStatTotal: statTotal(state.creature.stats),
      finalMoney: state.money,
      farmMonthAtDeath: state.month,
      capHit: STAT_IDS.some((stat) => state.creature.stats[stat] >= content.tuning.stats.cap),
      offspring,
      coachesAtArrival,
      perfectClimb: topAge !== null && topAge !== undefined && topAge <= perfectClimbAge(arrivalMonth, content),
    },
    state,
  };
}

/**
 * Drives `generations` creatures on one farm under a chained policy. The last
 * creature is not succeeded: a farm stops at the death of its last creature,
 * and a succession nobody measures is a succession nobody needs.
 */
export function runFarm(
  policy: Policy,
  seed: number,
  content: Content,
  generations: number,
  policyName = 'anonymous',
): readonly GenerationResult[] {
  let state = initialState(seed, defaultBreedId(content), content);
  const results: GenerationResult[] = [];
  let offspring = false;

  for (let generation = 0; generation < generations; generation += 1) {
    const observed = observe(state, policy, content, offspring, policyName);
    results.push(observed.result);
    state = observed.state;
    if (generation === generations - 1) break;

    const succession = policy(state, content);
    const next = reduce(state, succession, content);
    assertProgress(state, next, policyName);
    offspring = succession.type === 'succeed' && succession.legacy === 'offspring';
    state = next;
  }

  return results;
}
