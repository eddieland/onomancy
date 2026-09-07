/**
 * The expected-failure list, and the four ways it refuses to hide anything.
 *
 * A waiver mechanism is only worth having if it cannot quietly grow into a
 * way of ignoring the suite. These are the properties that make it safe, and
 * they are the reason the list is allowed to exist at all (ADR 0013).
 */
import { describe, expect, it } from 'vitest';
import type { AssertionResult } from '@harness/assertions';
import type { KnownFailure } from '@harness/known-failures';
import { danglingDeclarations, judge, KNOWN_FAILURES, noWorseThan } from '@harness/known-failures';

function row(id: string, observed: number, threshold: number, passed: boolean): AssertionResult {
  return { id, observed, threshold, passed };
}

const declared: readonly KnownFailure[] = [
  { id: 'wants-higher', observed: 0, issue: '#1', why: 'a gap' },
  { id: 'wants-lower', observed: 90, issue: '#1', why: 'a gap' },
];

describe('the known-failure list', () => {
  it('accepts a declared failure that is no worse than declared', () => {
    expect(judge(row('wants-higher', 0, 100, false), declared).verdict).toBe('known');
    expect(judge(row('wants-higher', 40, 100, false), declared).verdict).toBe('known');
    expect(judge(row('wants-lower', 90, 50, false), declared).verdict).toBe('known');
    expect(judge(row('wants-lower', 60, 50, false), declared).verdict).toBe('known');
  });

  it('fails a declared failure that got worse', () => {
    // Below its threshold the row wants to rise, so falling further is worse.
    const fell = judge(row('wants-higher', -5, 100, false), declared);
    expect(fell.verdict).toBe('failed');
    expect(fell.note).toContain('got worse');

    // Above it the row wants to fall, so rising further is worse.
    expect(judge(row('wants-lower', 120, 50, false), declared).verdict).toBe('failed');
  });

  it('fails a declaration whose row now passes, so the waiver cannot outlive the bug', () => {
    const stale = judge(row('wants-higher', 500, 100, true), declared);
    expect(stale.verdict).toBe('stale');
    expect(stale.note).toContain('delete its entry');
  });

  it('fails a declaration naming a row nothing reports', () => {
    expect(danglingDeclarations(['wants-higher', 'wants-lower'], declared)).toEqual([]);
    expect(danglingDeclarations(['wants-higher'], declared).map((entry) => entry.id)).toEqual([
      'wants-lower',
    ]);
  });

  it('does not touch a row it does not name', () => {
    expect(judge(row('other', 1, 2, false), declared).verdict).toBe('failed');
    expect(judge(row('other', 3, 2, true), declared).verdict).toBe('passed');
    expect(judge(row('other', 1, 2, false), declared).note).toBeNull();
  });

  it('reads which direction is better off the bound the row missed', () => {
    expect(noWorseThan(0, 0, 100)).toBe(true);
    expect(noWorseThan(-1, 0, 100)).toBe(false);
    expect(noWorseThan(90, 90, 50)).toBe(true);
    expect(noWorseThan(91, 90, 50)).toBe(false);
  });
});

describe('the committed list', () => {
  it('names an issue and a reason for every entry', () => {
    for (const entry of KNOWN_FAILURES) {
      expect(entry.id).not.toHaveLength(0);
      expect(entry.issue).toMatch(/^#\d+$/);
      expect(entry.why.length).toBeGreaterThan(20);
    }
  });

  it('is short, because a long one means the suite has stopped being a gate', () => {
    // Not a hard design limit, a smell test. If this ever needs raising,
    // that is the conversation to have rather than the number to change.
    expect(KNOWN_FAILURES.length).toBeLessThanOrEqual(3);
  });

  it('has no duplicate ids', () => {
    const ids = KNOWN_FAILURES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
