/**
 * One lifecycle, start to death, under one policy. The unit of work behind
 * every number in the snapshot.
 */
import type { Content, RankId } from '@content/schema/index.ts';
import type { Policy } from '@policies/index.ts';
import type { State } from '@sim/index.ts';
import { initialState, RANK_IDS, rankIndex, reduce, statTotal } from '@sim/index.ts';

/** Every rank a creature can be promoted to: the ladder minus its bottom rung. */
export const CLIMBABLE_RANKS: readonly RankId[] = RANK_IDS.slice(1);

/** Month each rank above `E` was first held, or null for one never reached. */
export type PromotionMonths = Readonly<Record<string, number | null>>;

export interface RunResult {
  /** Months the creature lived. */
  readonly lifetimeMonths: number;
  /** Highest rank held, as an ordinal. Rank never decreases, so this is the last one. */
  readonly peakRank: number;
  /** For each rank above `E`, the month it was first held. */
  readonly promotionMonth: PromotionMonths;
  /** The purse at death. */
  readonly finalMoney: number;
  /** Sum of the six stats at death. Secondary to rank. */
  readonly finalStatTotal: number;
  /** The technique ids it knew at death, in the order it came to know them. */
  readonly techniquesKnown: readonly string[];
}

/**
 * A policy that stops making progress would otherwise spin forever. The
 * reducer is the identity on inapplicable actions, so "the state did not
 * change" is the exact condition, and it is a bug in the policy, not a
 * balance result.
 */
function assertProgress(before: State, after: State, policyName: string): void {
  if (before === after) {
    throw new Error(
      `harness: policy '${policyName}' emitted an action with no effect at month ${String(before.month)}`,
    );
  }
}

/** Drives `policy` from the creature `keyword` reads to until lifespan hits 0. */
export function runLifecycle(
  policy: Policy,
  seed: number,
  keyword: string,
  content: Content,
  policyName = 'anonymous',
): RunResult {
  return runLifecycleFrom(policy, initialState(seed, keyword, content), content, policyName);
}

/**
 * The same, from a state the caller already has. The sweep's corners are the
 * reason it exists: a corner is a creature no keyword reads to, so the harness
 * assembles its farm from plain data rather than asking the sim for an entry
 * point that would let any client seat any creature and make the shrine a
 * suggestion.
 */
export function runLifecycleFrom(
  policy: Policy,
  start: State,
  content: Content,
  policyName = 'anonymous',
): RunResult {
  let state = start;

  // Rank is observed between reductions rather than reconstructed afterwards:
  // the state carries the rank a creature holds, not the month it earned it.
  const promotionMonth: Record<string, number | null> = {};
  for (const rank of CLIMBABLE_RANKS) promotionMonth[rank] = null;

  while (state.creature.lifespan > 0) {
    const next = reduce(state, policy(state, content), content);
    assertProgress(state, next, policyName);
    if (next.creature.rank !== state.creature.rank) {
      promotionMonth[next.creature.rank] = next.month;
    }
    state = next;
  }

  return {
    lifetimeMonths: state.month,
    peakRank: rankIndex(state.creature.rank),
    promotionMonth,
    finalMoney: state.money,
    finalStatTotal: statTotal(state.creature.stats),
    techniquesKnown: state.creature.techniques,
  };
}
