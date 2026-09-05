import { describe, expect, it } from 'vitest';
import { climbKey, perfectClimbAge, runFarm } from '@harness/generations';
import { chain, dispositionNames, dispositions, policies } from '@policies/index';
import { content, tuning } from './helpers.ts';

const GENERATIONS = 4;

function farm(name: (typeof dispositionNames)[number], seed = 1, generations = GENERATIONS) {
  return runFarm(chain(policies.balanced, dispositions[name]), seed, content, generations, name);
}

describe('the perfect-climb age', () => {
  it('follows the calendar from a year boundary', () => {
    // The committed calendar runs E in month-of-year 1, D in 2, C in 3, B in 4,
    // and promotion is by winning at your own rank, so winning B is what makes A.
    expect(perfectClimbAge(0, content)).toBe(4);
    expect(perfectClimbAge(tuning.calendar.monthsPerYear, content)).toBe(4);
    expect(perfectClimbAge(tuning.calendar.monthsPerYear * 6, content)).toBe(4);
  });

  it('grows when a creature arrives out of phase with the ladder', () => {
    // Arriving in month-of-year 9 means waiting for the next year's E meet.
    expect(perfectClimbAge(9, content)).toBeGreaterThan(perfectClimbAge(0, content));
  });

  it('is a function of the arrival month modulo the calendar year', () => {
    const monthsPerYear = tuning.calendar.monthsPerYear;
    for (let month = 0; month < monthsPerYear; month += 1) {
      expect(perfectClimbAge(month + monthsPerYear * 4, content)).toBe(perfectClimbAge(month, content));
    }
  });
});

describe('the climb order', () => {
  it('ranks a higher peak above a faster one', () => {
    // b peaked at A after 20 months, a peaked at B after 3. b climbed better.
    const a = climbKey(3, 3, content);
    const b = climbKey(4, 20, content);
    expect(b).toBeGreaterThan(a);
  });

  it('breaks a tie in rank on the earlier age', () => {
    expect(climbKey(4, 4, content)).toBeGreaterThan(climbKey(4, 7, content));
  });

  it('cannot let an age reach across a rank boundary', () => {
    const longest = Math.max(...content.breeds.map((breed) => breed.lifespanMonths));
    expect(climbKey(2, 0, content)).toBeGreaterThan(climbKey(1, 0, content));
    expect(climbKey(2, longest, content)).toBeGreaterThan(climbKey(1, 0, content));
  });
});

describe('runFarm', () => {
  it('returns one record per generation, numbered from zero', () => {
    for (const name of dispositionNames) {
      const line = farm(name);
      expect(line).toHaveLength(GENERATIONS);
      expect(line.map((record) => record.generation)).toEqual([0, 1, 2, 3]);
    }
  });

  it('is a function of the seed alone', () => {
    expect(farm('coach-then-combine', 42)).toEqual(farm('coach-then-combine', 42));
    expect(farm('coach-then-combine', 42)).not.toEqual(farm('coach-then-combine', 43));
  });

  it('dates ages from each creature its own arrival, not from the farm clock', () => {
    const line = farm('no-ratchet');
    let arrival = 0;
    for (const record of line) {
      expect(record.farmMonthAtDeath).toBe(arrival + record.lifetimeMonths);
      expect(record.monthsToPeak).toBeLessThanOrEqual(record.lifetimeMonths);
      for (const age of Object.values(record.promotionAge)) {
        if (age === null) continue;
        expect(age).toBeGreaterThanOrEqual(0);
        expect(age).toBeLessThanOrEqual(record.lifetimeMonths);
      }
      arrival = record.farmMonthAtDeath;
    }
    // Every generation but the first starts well past farm month 0.
    expect(line[1]?.farmMonthAtDeath).toBeGreaterThan(line[0]?.lifetimeMonths ?? 0);
  });

  it('records the roster as it stood when each creature arrived', () => {
    expect(farm('no-ratchet').map((r) => r.coachesAtArrival)).toEqual([0, 0, 0, 0]);
    expect(farm('always-coach').map((r) => r.coachesAtArrival)).toEqual([0, 1, 2, 2]);
    expect(farm('coach-then-combine').map((r) => r.coachesAtArrival)).toEqual([0, 1, 1, 1]);
    expect(farm('always-combine').map((r) => r.coachesAtArrival)).toEqual([0, 0, 0, 0]);
  });

  it('marks the offspring and only the offspring', () => {
    expect(farm('always-combine').map((r) => r.offspring)).toEqual([false, true, true, true]);
    expect(farm('coach-then-combine').map((r) => r.offspring)).toEqual([false, false, true, true]);
    expect(farm('always-coach').map((r) => r.offspring)).toEqual([false, false, false, false]);
    expect(farm('no-ratchet').map((r) => r.offspring)).toEqual([false, false, false, false]);
  });

  it('agrees with the climb key it reports', () => {
    for (const record of farm('coach-then-combine')) {
      expect(record.climbOrder).toBe(climbKey(record.peakRank, record.monthsToPeak, content));
    }
  });

  it('never calls perfect a climb that never reached the top rank', () => {
    for (const name of dispositionNames) {
      for (const record of farm(name)) {
        if (record.perfectClimb) expect(record.promotionAge['A']).not.toBeNull();
      }
    }
  });

  it('rejects a policy that stops making progress', () => {
    expect(() => runFarm(() => ({ type: 'rest' }), 1, content, 2, 'broken')).toThrow(/no effect/);
  });
});
