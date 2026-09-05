import { describe, expect, it } from 'vitest';
import { isApplicable, reduce } from '@sim/index';
import { policies, policyNames } from '@policies/index';
import { content, freshState } from './helpers.ts';

describe('policies are pure and deterministic', () => {
  it('returns deeply equal actions for deeply equal states', () => {
    for (const name of policyNames) {
      const a = freshState(5);
      const b = JSON.parse(JSON.stringify(a)) as typeof a;
      expect(policies[name](a, content)).toEqual(policies[name](b, content));
    }
  });

  it('never emits an action the reducer would ignore', () => {
    for (const name of policyNames) {
      for (const seed of [1, 42, 1000]) {
        let state = freshState(seed);
        while (state.creature.lifespan > 0) {
          const action = policies[name](state, content);
          expect(isApplicable(state, action, content)).toBe(true);
          const next = reduce(state, action, content);
          expect(next).not.toBe(state);
          state = next;
        }
        expect(state.month).toBeGreaterThan(0);
      }
    }
  });

  it('rotates through every drill in content order', () => {
    for (const name of policyNames) {
      const used = new Set<string>();
      let state = freshState(1);
      while (state.creature.lifespan > 0) {
        const action = policies[name](state, content);
        if (action.type === 'train') used.add(action.drill);
        state = reduce(state, action, content);
      }
      expect([...used].sort()).toEqual(content.drills.map((drill) => drill.id).sort());
    }
  });

  it('spends one regimen slot and one feed slot per month', () => {
    for (const name of policyNames) {
      let state = freshState(2);
      for (let month = 0; month < 12; month += 1) {
        const regimen = policies[name](state, content);
        expect(regimen.type === 'train' || regimen.type === 'rest').toBe(true);
        state = reduce(state, regimen, content);

        const meal = policies[name](state, content);
        expect(meal.type).toBe('feed');
        state = reduce(state, meal, content);

        const clock = policies[name](state, content);
        expect(clock.type).toBe('advance_month');
        state = reduce(state, clock, content);
      }
      expect(state.month).toBe(12);
    }
  });

  it('differ only in cadence: train-heavy trains most, rest-heavy least', () => {
    const trainingMonths = (name: (typeof policyNames)[number]) => {
      let state = freshState(1);
      let months = 0;
      let trained = 0;
      while (months < 24) {
        const action = policies[name](state, content);
        if (action.type === 'train') trained += 1;
        if (action.type === 'advance_month') months += 1;
        state = reduce(state, action, content);
      }
      return trained;
    };

    expect(trainingMonths('train-heavy')).toBe(18);
    expect(trainingMonths('balanced')).toBe(12);
    expect(trainingMonths('rest-heavy')).toBe(6);
  });
});
