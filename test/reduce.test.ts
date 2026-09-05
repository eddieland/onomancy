import { describe, expect, it } from 'vitest';
import type { Action } from '@sim/index';
import { isApplicable, reduce } from '@sim/index';
import { content, firstDrill, firstFood, freshState, withCreature } from './helpers.ts';

const train: Action = { type: 'train', drill: firstDrill.id, intensity: 'normal' };
const rest: Action = { type: 'rest' };
const feed: Action = { type: 'feed', food: firstFood.id };
const advance: Action = { type: 'advance_month' };

describe('the reducer is total', () => {
  it('returns the input state when a second regimen action lands in one month', () => {
    const trained = reduce(freshState(), train, content);
    expect(trained.ledger.regimen).toBe('train');
    expect(reduce(trained, rest, content)).toBe(trained);
    expect(reduce(trained, train, content)).toBe(trained);

    const rested = reduce(freshState(), rest, content);
    expect(reduce(rested, train, content)).toBe(rested);
    expect(reduce(rested, rest, content)).toBe(rested);
  });

  it('returns the input state on a second feed', () => {
    const fed = reduce(freshState(), feed, content);
    expect(fed.ledger.fed).toBe(true);
    expect(reduce(fed, feed, content)).toBe(fed);
  });

  it('returns the input state on an id content does not have', () => {
    const state = freshState();
    expect(reduce(state, { type: 'train', drill: 'no-such-drill', intensity: 'normal' }, content)).toBe(state);
    expect(reduce(state, { type: 'feed', food: 'no-such-food' }, content)).toBe(state);
  });

  it('agrees with isApplicable', () => {
    const state = freshState();
    const cases: Action[] = [
      train,
      rest,
      feed,
      advance,
      { type: 'train', drill: 'no-such-drill', intensity: 'normal' },
      { type: 'feed', food: 'no-such-food' },
    ];
    for (const action of cases) {
      const applicable = isApplicable(state, action, content);
      expect(reduce(state, action, content) === state).toBe(!applicable);
    }
  });
});

describe('death is absorbing', () => {
  const dead = withCreature(freshState(), { lifespan: 0 });

  it('makes every action the identity', () => {
    for (const action of [train, rest, feed, advance]) {
      expect(reduce(dead, action, content)).toBe(dead);
      expect(isApplicable(dead, action, content)).toBe(false);
    }
  });

  it('does not advance the month', () => {
    expect(reduce(dead, advance, content).month).toBe(dead.month);
  });
});

describe('the month ledger', () => {
  it('resets when the month advances', () => {
    let state = reduce(freshState(), train, content);
    state = reduce(state, feed, content);
    expect(state.ledger).toEqual({ regimen: 'train', fed: true, tournament: null });

    const next = reduce(state, advance, content);
    expect(next.ledger).toEqual({ regimen: 'none', fed: false, tournament: null });
    expect(next.month).toBe(state.month + 1);
  });

  it('lets an idle month pass with no regimen at all', () => {
    const state = freshState();
    const next = reduce(state, advance, content);
    expect(next.month).toBe(1);
    expect(next.ledger.regimen).toBe('none');
    expect(next.creature.stats).toEqual(state.creature.stats);
  });
});
