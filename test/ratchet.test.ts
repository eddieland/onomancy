import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { STAT_IDS } from '@content/schema/index';
import type { Coach, State } from '@sim/index';
import { coachBonus, reduce, statTotal } from '@sim/index';
import { actionSequenceArbitrary, deadFarmArbitrary, seedArbitrary } from './arbitraries.ts';
import { content, freshState, tuning } from './helpers.ts';

/** A coach entry as a comparable string. Deep equality, cheap to keep around. */
function fingerprint(coach: Coach): string {
  return JSON.stringify([coach.breed, coach.stats]);
}

/**
 * AGENTS.md invariant 7. The ratchet is bounded by construction -- a capped
 * roster, a capped bonus, an inheritance fraction below 1 -- and these are the
 * properties that say so over states the reducer can actually reach.
 */
describe('the ratchet is bounded', () => {
  function expectBounded(state: State): void {
    expect(state.coaches.length).toBeLessThanOrEqual(tuning.coach.slots);
    const bonus = coachBonus(state.coaches, tuning);
    for (const stat of STAT_IDS) {
      expect(bonus[stat]).toBeGreaterThanOrEqual(0);
      expect(bonus[stat]).toBeLessThanOrEqual(tuning.coach.totalCap);
    }
  }

  it('holds the roster and the bonus after every action of a random sequence', () => {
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

  it('holds them from a dead farm, where successions actually land', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), actionSequenceArbitrary(content), (start, actions) => {
        let state = start;
        expectBounded(state);
        for (const action of actions) {
          state = reduce(state, action, content);
          expectBounded(state);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('never lets an offspring keep the whole surplus it was born from', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), fc.constantFrom(...content.breeds), (parent, breed) => {
        const parentBreed = content.breeds.find((b) => b.id === parent.creature.breed);
        if (parentBreed === undefined) throw new Error('content lost a breed');

        const child = reduce(
          parent,
          { type: 'succeed', legacy: 'offspring', breed: breed.id },
          content,
        );

        for (const stat of STAT_IDS) {
          const surplus = Math.max(0, parent.creature.stats[stat] - parentBreed.baseStats[stat]);
          const inherited = child.creature.stats[stat] - breed.baseStats[stat];
          expect(inherited).toBeLessThanOrEqual(surplus);
          if (surplus > 0) expect(inherited).toBeLessThan(surplus);
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('coach entries are immutable once written', () => {
  it('holds across an arbitrary sequence, except where replace names the slot', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), actionSequenceArbitrary(content), (start, actions) => {
        let state = start;
        let seen = state.coaches.map(fingerprint);

        for (const action of actions) {
          const next = reduce(state, action, content);
          const after = next.coaches.map(fingerprint);

          // Entries survive unless this very action replaced one of them.
          const replaced =
            action.type === 'succeed' && action.legacy === 'coach' ? action.replace : undefined;
          for (let slot = 0; slot < seen.length; slot += 1) {
            if (slot === replaced) continue;
            expect(after[slot]).toBe(seen[slot]);
          }
          expect(after.length).toBeGreaterThanOrEqual(seen.length);

          seen = after;
          state = next;
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe('a succession keeps the farm and replaces only the creature', () => {
  it('leaves month and the RNG alone, resets the purse, and moves generation by one', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), actionSequenceArbitrary(content), (start, actions) => {
        let state = start;
        for (const action of actions) {
          const next = reduce(state, action, content);
          if (next.generation !== state.generation) {
            expect(next.generation).toBe(state.generation + 1);
            expect(next.month).toBe(state.month);
            expect(next.arrival).toBe(state.month);
            expect(next.money).toBe(tuning.money.initial);
            expect(next.rng).toEqual(state.rng);
            expect(next.ledger).toEqual(state.ledger);
          }
          state = next;
        }
      }),
      { numRuns: 200 },
    );
  });

  it('never seats a successor weaker than a plain newborn of its breed', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), actionSequenceArbitrary(content), (start, actions) => {
        let state = start;
        for (const action of actions) {
          const next = reduce(state, action, content);
          if (next.generation !== state.generation) {
            const breed = content.breeds.find((b) => b.id === next.creature.breed);
            if (breed === undefined) throw new Error('content lost a breed');
            expect(statTotal(next.creature.stats)).toBeGreaterThanOrEqual(statTotal(breed.baseStats));
          }
          state = next;
        }
      }),
      { numRuns: 200 },
    );
  });
});
