import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { actionArbitrary } from './arbitraries.ts';
import { content } from './helpers.ts';

describe('the action arbitrary', () => {
  it('generates every member of the action union', () => {
    const seen = new Set<string>();
    fc.assert(
      fc.property(actionArbitrary(content), (action) => {
        seen.add(action.type);
      }),
      { numRuns: 500 },
    );

    expect([...seen].sort()).toEqual([
      'advance_month',
      'enter_tournament',
      'feed',
      'rest',
      'train',
    ]);
  });

  it('names only tournaments content has', () => {
    const ids = new Set(content.tournaments.map((tournament) => tournament.id));
    fc.assert(
      fc.property(actionArbitrary(content), (action) => {
        if (action.type === 'enter_tournament') expect(ids.has(action.tournament)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});
