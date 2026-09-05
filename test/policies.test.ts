import { describe, expect, it } from 'vitest';
import { isApplicable, reduce } from '@sim/index';
import { policies, policyNames } from '@policies/index';
import { content, freshState } from './helpers.ts';

/**
 * The same content with the ladder taken away. The cadence is defined over
 * the months the ladder leaves alone, so this is how a test reads a cadence
 * without the calendar interleaved into it.
 */
const noLadder = { ...content, tournaments: [] };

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
        expect(['train', 'rest', 'enter_tournament']).toContain(regimen.type);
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
    const trainingMonths = (name: (typeof policyNames)[number], world: typeof content) => {
      let state = freshState(1);
      let months = 0;
      let trained = 0;
      while (months < 24) {
        const action = policies[name](state, world);
        if (action.type === 'train') trained += 1;
        if (action.type === 'advance_month') months += 1;
        state = reduce(state, action, world);
      }
      return trained;
    };

    // With no ladder to interrupt it, the cadence is the whole story.
    expect(trainingMonths('train-heavy', noLadder)).toBe(18);
    expect(trainingMonths('balanced', noLadder)).toBe(12);
    expect(trainingMonths('rest-heavy', noLadder)).toBe(6);

    // With one, the ordering survives: a meet costs every policy the same month.
    expect(trainingMonths('train-heavy', content)).toBeGreaterThan(trainingMonths('balanced', content));
    expect(trainingMonths('balanced', content)).toBeGreaterThan(trainingMonths('rest-heavy', content));
  });
});

describe('policies work the ladder', () => {
  it('enters the meet at its own rank instead of training or resting', () => {
    for (const name of policyNames) {
      let state = freshState(3);
      let competed = 0;

      while (state.creature.lifespan > 0) {
        const action = policies[name](state, content);
        if (action.type === 'enter_tournament') {
          const meet = content.tournaments.find((t) => t.id === action.tournament);
          expect(meet?.rank).toBe(state.creature.rank);
          expect(meet?.monthOfYear).toBe(state.month % content.tuning.calendar.monthsPerYear);
          competed += 1;
        }
        state = reduce(state, action, content);
      }

      expect(competed).toBeGreaterThan(0);
      expect(state.creature.rank).not.toBe('E');
    }
  });

  it('takes a meet over the cadence action whenever it can pay', () => {
    for (const name of policyNames) {
      let state = freshState(5);
      while (state.month < 1) state = reduce(state, policies[name](state, content), content);

      // Month 1 is the rank E meet and a newborn is rank E with the fee in hand.
      expect(state.month).toBe(1);
      expect(policies[name](state, content)).toEqual({
        type: 'enter_tournament',
        tournament: 'paddock-trials',
      });
    }
  });

  it('never enters below its own rank', () => {
    for (const name of policyNames) {
      let state = freshState(9);
      while (state.creature.lifespan > 0) {
        const action = policies[name](state, content);
        if (action.type === 'enter_tournament') {
          const meet = content.tournaments.find((t) => t.id === action.tournament);
          expect(meet?.rank).toBe(state.creature.rank);
        }
        state = reduce(state, action, content);
      }
    }
  });
});
