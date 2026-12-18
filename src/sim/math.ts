/**
 * Integer arithmetic helpers. The sim is fixed-point: every quantity is an
 * integer and every multiplier is in `tuning.scale` units. Floating point
 * would make replay depend on the engine (ADR 0001).
 */

/**
 * Euclidean-style floor division for non-negative operands, written without
 * `Math.floor` so the intent -- exact integer arithmetic -- is on the page.
 * `b` must be positive.
 */
export function idiv(a: number, b: number): number {
    return (a - (a % b)) / b
}

/** Confines `value` to `[lo, hi]`. Every meter and stat passes through here. */
export function clamp(value: number, lo: number, hi: number): number {
    if (value < lo) {
        return lo
    }
    if (value > hi) {
        return hi
    }
    return value
}
