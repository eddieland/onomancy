import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { reduce, replay } from '@sim/index';
import { actionSequenceArbitrary, seedArbitrary } from './arbitraries.ts';
import { content, freshState } from './helpers.ts';

describe('lifespan is monotonically decreasing', () => {
  it('never increases across any step of a random sequence', () => {
    fc.assert(
      fc.property(seedArbitrary, actionSequenceArbitrary(content), (seed, actions) => {
        let state = freshState(seed);
        for (const action of actions) {
          const next = reduce(state, action, content);
          expect(next.creature.lifespan).toBeLessThanOrEqual(state.creature.lifespan);
          state = next;
        }
      }),
      { numRuns: 500 },
    );
  });

  it('never exceeds the starting lifespan of the breed', () => {
    fc.assert(
      fc.property(seedArbitrary, actionSequenceArbitrary(content), (seed, actions) => {
        const start = freshState(seed);
        const end = replay(seed, actions, content);
        expect(end.creature.lifespan).toBeLessThanOrEqual(start.creature.lifespan);
        expect(end.creature.lifespan).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 500 },
    );
  });
});
