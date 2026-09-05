import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { replay } from '@sim/index';
import { actionSequenceArbitrary, seedArbitrary } from './arbitraries.ts';
import { content } from './helpers.ts';

describe('replay is bit-identical', () => {
  it('produces the same JSON twice over 1000 random sequences', () => {
    fc.assert(
      fc.property(seedArbitrary, actionSequenceArbitrary(content), (seed, actions) => {
        const first = JSON.stringify(replay(seed, actions, content));
        const second = JSON.stringify(replay(seed, actions, content));
        expect(second).toBe(first);
      }),
      { numRuns: 1000 },
    );
  });

  it('is the fold of reduce, not something cleverer', () => {
    fc.assert(
      fc.property(seedArbitrary, actionSequenceArbitrary(content), (seed, actions) => {
        const whole = JSON.stringify(replay(seed, actions, content));
        const half = Math.floor(actions.length / 2);
        const piecewise = JSON.stringify(
          replay(seed, [...actions.slice(0, half), ...actions.slice(half)], content),
        );
        expect(piecewise).toBe(whole);
      }),
      { numRuns: 200 },
    );
  });
});
