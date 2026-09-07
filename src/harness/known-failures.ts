/**
 * Balance assertions the game knowingly does not meet yet.
 *
 * The harness is the test suite (ADR 0004), and a test suite needs to tell two
 * things apart: a row that broke, and a row that names a design target the
 * game has not reached, that a human has looked at, and that has somewhere to
 * be fixed. Without that distinction the only way to land a change that
 * measures a gap is to leave CI red, and a red `main` makes every later PR's
 * signal worthless -- the next real regression looks exactly like the one
 * everyone has learned to ignore.
 *
 * So this is an expected-failure list, with the semantics `pytest.mark.xfail`
 * has and for the same reason. It is deliberately not a way to make a row go
 * away:
 *
 * - The threshold does not move. `targets.ts` still says 100, the snapshot
 *   still records `passed: false`, and the balance table in AGENTS.md still
 *   says the row is failing and at what.
 * - A declared row that gets **worse** fails the run. The value here is the
 *   worst reading that is still accepted.
 * - A declared row that starts **passing** fails the run, so the declaration
 *   has to be deleted in the commit that fixes it. A waiver that outlives its
 *   bug is how a suite rots.
 * - A declaration naming a row the harness does not produce fails the run.
 * - Every entry names an issue. A gap nobody is tracking is a gap nobody
 *   fixes, and "there is an issue for it" is the whole of what makes this
 *   different from lowering the bar.
 *
 * Adding an entry is a human decision, not a way around a red run. If a
 * change you are making turns a row red, fix the change (ADR 0013).
 */

import type { AssertionResult } from './assertions.ts';

export interface KnownFailure {
  /** The assertion id, exactly as the harness reports it. */
  readonly id: string;
  /**
   * The worst reading still accepted: what the row read when it was declared.
   * A reading further from the threshold than this fails the run.
   */
  readonly observed: number;
  /** Where the fix is tracked. */
  readonly issue: string;
  /** One line on why the game does not meet this yet. */
  readonly why: string;
}

/**
 * The current list. Two rows, one cause: the creature goes broke around month
 * 19 of a 64-month life and never enters another meet, so it fights its whole
 * career knowing only its innate blow. Nothing about a stance or a breed's
 * access can be measured until that is fixed, and fixing it is a balance pass
 * on the ladder rather than anything the techniques change can do.
 */
export const KNOWN_FAILURES: readonly KnownFailure[] = [
  {
    id: 'no-dominant-technique-class',
    observed: 0,
    issue: '#16',
    why: 'every creature fights its whole career throwing only its innate blow, so no stance can differ from another',
  },
  {
    id: 'technique-access-differentiates-breeds',
    observed: 2,
    issue: '#16',
    why: 'the same: a technique list nothing ever throws cannot change how far a breed gets',
  },
];

/**
 * What the run should make of one assertion.
 *
 * `known` is a failure that is declared and no worse than declared. `stale` is
 * a declaration that no longer describes reality -- the row passes now, or the
 * harness does not produce it -- and it fails the run so the list stays honest.
 */
export type Verdict = 'passed' | 'known' | 'failed' | 'stale';

export interface Judgement {
  readonly verdict: Verdict;
  /** A short note for the run's output, or null when the row is unremarkable. */
  readonly note: string | null;
}

/**
 * Whether `observed` is at least as good as `declared`, for a row that is
 * currently failing.
 *
 * A failing row reports the bound it missed, so which side it missed on says
 * which direction is better: below the threshold it wants to rise, above it it
 * wants to fall. Two-sided rows report against the bound they actually missed
 * (`rankProgressionAssertions`), so this reads them correctly too.
 */
export function noWorseThan(observed: number, declared: number, threshold: number): boolean {
  if (observed < threshold) return observed >= declared;
  if (observed > threshold) return observed <= declared;
  return true;
}

/** The judgement on one assertion against the list. */
export function judge(
  assertion: AssertionResult,
  known: readonly KnownFailure[] = KNOWN_FAILURES,
): Judgement {
  const declared = known.find((entry) => entry.id === assertion.id);

  if (declared === undefined) {
    return { verdict: assertion.passed ? 'passed' : 'failed', note: null };
  }

  if (assertion.passed) {
    return {
      verdict: 'stale',
      note: `passes now; delete its entry from known-failures.ts (${declared.issue})`,
    };
  }

  if (!noWorseThan(assertion.observed, declared.observed, assertion.threshold)) {
    return {
      verdict: 'failed',
      note: `known failure got worse: ${String(assertion.observed)} against the declared ${String(declared.observed)} (${declared.issue})`,
    };
  }

  return { verdict: 'known', note: `known failure, tracked in ${declared.issue}: ${declared.why}` };
}

/**
 * Declarations naming a row that was never reported. Checked over the whole
 * run rather than per mode, because each mode only produces its own rows.
 */
export function danglingDeclarations(
  reported: readonly string[],
  known: readonly KnownFailure[] = KNOWN_FAILURES,
): readonly KnownFailure[] {
  const seen = new Set(reported);
  return known.filter((entry) => !seen.has(entry.id));
}
