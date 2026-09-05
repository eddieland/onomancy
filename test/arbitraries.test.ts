import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { actionArbitrary, deadFarmArbitrary } from './arbitraries.ts';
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
      'succeed',
      'train',
    ]);
  });

  it('names only breeds content has, with a replacement index or none', () => {
    const ids = new Set(content.breeds.map((breed) => breed.id));
    fc.assert(
      fc.property(actionArbitrary(content), (action) => {
        if (action.type !== 'succeed') return;
        expect(ids.has(action.breed)).toBe(true);
        expect(['coach', 'offspring', 'none']).toContain(action.legacy);
        if (action.replace !== undefined) expect(Number.isInteger(action.replace)).toBe(true);
      }),
      { numRuns: 500 },
    );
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

describe('the dead-farm arbitrary', () => {
  it('always yields a farm whose creature is dead', () => {
    fc.assert(
      fc.property(deadFarmArbitrary(content), (state) => {
        expect(state.creature.lifespan).toBe(0);
        expect(state.month).toBeGreaterThan(0);
      }),
      { numRuns: 30 },
    );
  });

  it('reaches farms with a roster and farms without one', () => {
    const generations = new Set<number>();
    fc.assert(
      fc.property(deadFarmArbitrary(content), (state) => {
        generations.add(state.generation);
        expect(state.coaches.length).toBeLessThanOrEqual(content.tuning.coach.slots);
      }),
      { numRuns: 60 },
    );
    expect(generations.size).toBeGreaterThan(1);
  });
});
