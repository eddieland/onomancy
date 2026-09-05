/**
 * Assertion thresholds, mirrored from the balance targets table in AGENTS.md.
 *
 * That table is the source of truth. If you change a number here, change the
 * row there in the same commit -- and expect to regenerate the snapshot.
 *
 * These are test targets, not balance constants, which is why they are here
 * and not in `tuning.json` (design.md D7).
 */

/**
 * Minimum Cliff's delta, in thousandths, for train-heavy and rest-heavy to
 * count as meaningfully different on a metric. 330 is the conventional
 * "medium" effect size.
 */
export const TRADE_OFF_EFFECT_SIZE = 330;

/**
 * The share of `balanced` runs whose peak rank is `A`, in thousandths. Two
 * sided on purpose: a floor alone would pass a ladder every run climbs, and
 * "reachable but not guaranteed" is the design claim being asserted.
 */
export const RANK_A_REACH_MIN = 50;
export const RANK_A_REACH_MAX = 400;

// ---------------------------------------------------------------------------
// The generational ratchet. Same rule as above: the AGENTS.md balance targets
// table is the source of truth and these mirror it.
// ---------------------------------------------------------------------------

/**
 * Minimum Cliff's delta, in thousandths, for one generation to count as
 * out-climbing the one before it. Equal to `TRADE_OFF_EFFECT_SIZE` today and
 * separate so the two can move apart: they measure different claims.
 */
export const RATCHET_EFFECT_SIZE = 330;

/** Generations the climb assertion covers: 0 through `RATCHET_GENERATIONS - 1`. */
export const RATCHET_GENERATIONS = 6;

/**
 * Perfect-climb share, in thousandths, at which "improve" becomes "hold". Once
 * this much of a generation reaches the top rank at the calendar's floor age,
 * the climb order has no room left and the next generation can only match it.
 */
export const RATCHET_CEILING_SHARE = 900;

/**
 * Minimum median lead in final stat total, in points, for one distribution to
 * count as ahead of another. Stat totals have a standard deviation near 15, so
 * a 10-point shift is already a medium Cliff's delta; without this floor the
 * crossing assertions would pass on a rounding difference.
 */
export const RATCHET_MIN_LEAD = 25;

/**
 * Ceiling on the second half of a chain's median gain as a share of the first
 * half's, in thousandths. This is the deceleration the design claims: a
 * monotone approach to a ceiling, not a compounding curve.
 */
export const RATCHET_DECAY_HALF = 500;

/** Slack in stat points on the deceleration and no-regression comparisons. */
export const RATCHET_SLACK = 10;

/**
 * Ceiling on the share of a generation with any stat at `stats.cap`, in
 * thousandths. A curve that is flat because the clamp caught it has not
 * decelerated, and this is what tells the two apart.
 */
export const RATCHET_CAP_HIT_MAX = 50;
