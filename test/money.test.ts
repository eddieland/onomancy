import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { State } from '@sim/index';
import { reduce } from '@sim/index';
import { actionSequenceArbitrary, seedArbitrary } from './arbitraries.ts';
import { content, freshState, tuning } from './helpers.ts';

/** AGENTS.md invariant 4, as a curve: the purse cannot outrun the calendar. */
function expectBounded(state: State): void {
  expect(state.money).toBeGreaterThanOrEqual(0);
  expect(state.money).toBeLessThanOrEqual(tuning.money.initial + state.month * tuning.money.boundPerMonth);
}

describe('money is bounded', () => {
  it('holds after every action of a random sequence', () => {
    fc.assert(
      fc.property(seedArbitrary, actionSequenceArbitrary(content), (seed, actions) => {
        let state = freshState(seed);
        expectBounded(state);
        for (const action of actions) {
          state = reduce(state, action, content);
          expectBounded(state);
        }
      }),
      { numRuns: 500 },
    );
  });

  it('starts at the tuned initial purse', () => {
    expect(freshState(1).money).toBe(tuning.money.initial);
  });
});
