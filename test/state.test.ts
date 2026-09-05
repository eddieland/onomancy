import { describe, expect, it } from 'vitest';
import { STAT_IDS } from '@content/schema/index';
import { initialState, isAlive, reduce, statTotal } from '@sim/index';
import { seedRng } from '@sim/rng';
import { content, defaultBreed, freshState, tuning } from './helpers.ts';

describe('initial state', () => {
  it('comes from the breed and the seed alone', () => {
    const state = initialState(4, defaultBreed.id, content);

    expect(state.creature.stats).toEqual(defaultBreed.baseStats);
    expect(state.creature.lifespan).toBe(defaultBreed.lifespanMonths);
    expect(state.creature.fatigue).toBe(0);
    expect(state.creature.stress).toBe(0);
    expect(state.creature.fullness).toBe(tuning.fullness.initial);
    expect(state.creature.weight).toBe(defaultBreed.baseWeight);
    expect(state.creature.rank).toBe('E');
    expect(state.money).toBe(tuning.money.initial);
    expect(state.month).toBe(0);
    expect(state.arrival).toBe(0);
    expect(state.generation).toBe(0);
    expect(state.coaches).toEqual([]);
    expect(state.ledger).toEqual({ regimen: 'none', fed: false, tournament: null });
    expect(state.rng).toEqual(seedRng(4));
    expect(isAlive(state)).toBe(true);
  });

  it('rejects a breed content does not have', () => {
    expect(() => initialState(1, 'no-such-breed', content)).toThrow(/unknown breed/);
  });

  it('sums the six stats', () => {
    const state = freshState();
    const expected = STAT_IDS.reduce((total, stat) => total + defaultBreed.baseStats[stat], 0);
    expect(statTotal(state.creature.stats)).toBe(expected);
  });
});

describe('serialization', () => {
  it('round-trips through JSON and reduces identically', () => {
    let state = freshState(11);
    for (let month = 0; month < 5; month += 1) {
      state = reduce(state, { type: 'train', drill: 'stone-haul', intensity: 'hard' }, content);
      state = reduce(state, { type: 'feed', food: 'honeycake' }, content);
      state = reduce(state, { type: 'advance_month' }, content);
    }

    const revived = JSON.parse(JSON.stringify(state)) as typeof state;
    expect(revived).toEqual(state);

    const action = { type: 'train', drill: 'puzzle-box', intensity: 'normal' } as const;
    expect(JSON.stringify(reduce(revived, action, content))).toBe(
      JSON.stringify(reduce(state, action, content)),
    );
  });
});
