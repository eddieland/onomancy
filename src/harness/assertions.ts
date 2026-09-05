/**
 * The design assertions. These are the questions the harness exists to
 * answer, and a failure here is a balance bug, not a test bug.
 */
import { TRADE_OFF_EFFECT_SIZE } from './targets.ts';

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
  /** Cliff's delta of train-heavy final stat totals against rest-heavy. */
  readonly statTotalDelta: number;
}

/**
 * Training and resting must be a real trade-off: train-heavy buys stats with
 * months. Asserting the sign of each delta, not just its size, is what rules
 * out one policy dominating the other -- if rest-heavy wins on both, or
 * train-heavy does, one of these fails.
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
      id: 'train-heavy-ends-stronger',
      passed: deltas.statTotalDelta >= TRADE_OFF_EFFECT_SIZE,
      observed: deltas.statTotalDelta,
      threshold: TRADE_OFF_EFFECT_SIZE,
    },
  ];
}
