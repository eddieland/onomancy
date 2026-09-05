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
