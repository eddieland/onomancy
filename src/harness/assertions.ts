/**
 * The design assertions. These are the questions the harness exists to
 * answer, and a failure here is a balance bug, not a test bug.
 */
import { RANK_A_REACH_MAX, RANK_A_REACH_MIN, TRADE_OFF_EFFECT_SIZE } from './targets.ts';

export interface AssertionResult {
  readonly id: string;
  readonly passed: boolean;
  /** The measured value, in the same units as `threshold`. */
  readonly observed: number;
  readonly threshold: number;
}

export interface TradeOffInput {
  /** Cliff's delta of train-heavy lifetimes against rest-heavy lifetimes. */
  readonly lifetimeDelta: number;
  /** Cliff's delta of train-heavy peak ranks against rest-heavy. Primary. */
  readonly peakRankDelta: number;
  /** Cliff's delta of train-heavy final stat totals against rest-heavy. */
  readonly statTotalDelta: number;
}

export interface MoneyBoundInput {
  /** The largest `finalMoney - lifetimeMonths * boundPerMonth` over every run. */
  readonly worstOverrun: number;
  /** `money.initial`, the whole allowance a run starts with. */
  readonly initial: number;
}

/**
 * Training and resting must be a real trade-off: train-heavy buys rank with
 * months. Asserting the sign of each delta, not just its size, is what rules
 * out one policy dominating the other -- if rest-heavy wins on both, or
 * train-heavy does, one of these fails.
 *
 * Peak rank is the primary measure. A five-value ordinal ties a lot and ties
 * count for neither side, which makes the rank assertion stricter than the
 * stat-total one, not looser (design D8).
 */
export function tradeOffAssertions(deltas: TradeOffInput): readonly AssertionResult[] {
  return [
    {
      id: 'train-heavy-lives-shorter',
      passed: deltas.lifetimeDelta <= -TRADE_OFF_EFFECT_SIZE,
      observed: deltas.lifetimeDelta,
      threshold: -TRADE_OFF_EFFECT_SIZE,
    },
    {
      id: 'train-heavy-climbs-higher',
      passed: deltas.peakRankDelta >= TRADE_OFF_EFFECT_SIZE,
      observed: deltas.peakRankDelta,
      threshold: TRADE_OFF_EFFECT_SIZE,
    },
    {
      id: 'train-heavy-ends-stronger',
      passed: deltas.statTotalDelta >= TRADE_OFF_EFFECT_SIZE,
      observed: deltas.statTotalDelta,
      threshold: TRADE_OFF_EFFECT_SIZE,
    },
  ];
}

/**
 * The ladder has to be climbable and it has to be a climb. `reach` is the
 * share of `balanced` runs whose peak rank is `A`, in thousandths; both ends
 * of the range are a failure, reported against the bound they missed.
 */
export function rankProgressionAssertions(reach: number): readonly AssertionResult[] {
  return [
    {
      id: 'balanced-reaches-rank-a',
      passed: reach >= RANK_A_REACH_MIN && reach <= RANK_A_REACH_MAX,
      observed: reach,
      threshold: reach > RANK_A_REACH_MAX ? RANK_A_REACH_MAX : RANK_A_REACH_MIN,
    },
  ];
}

/**
 * AGENTS.md invariant 4 as a harness assertion: no run's purse outruns
 * `money.initial + lifetimeMonths * money.boundPerMonth`. Reported as the
 * worst overrun against the whole starting allowance.
 */
export function moneyBoundAssertions(money: MoneyBoundInput): readonly AssertionResult[] {
  return [
    {
      id: 'money-stays-bounded',
      passed: money.worstOverrun <= money.initial,
      observed: money.worstOverrun,
      threshold: money.initial,
    },
  ];
}
