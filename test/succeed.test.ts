import { describe, expect, it } from 'vitest';
import { STAT_IDS } from '@content/schema/index';
import type { Action, State } from '@sim/index';
import { creatureAge, isApplicable, offspringStats, reduce, statTotal } from '@sim/index';
import {
  content,
  defaultBreed,
  deadFarm,
  flatCoach,
  flatStats,
  freshState,
  tuning,
  withCreature,
  withFarm,
} from './helpers.ts';

const otherBreed = content.breeds[1];
if (otherBreed === undefined) throw new Error('content has fewer than two breeds');

/** A dead creature with a trained stat block, without spending a lifetime on it. */
function dead(seed = 1, stats = flatStats(200)): State {
  return withCreature(freshState(seed), { lifespan: 0, stats, fatigue: 30, stress: 20, rank: 'B' });
}

const asCoach: Action = { type: 'succeed', legacy: 'coach', breed: defaultBreed.id };
const asOffspring: Action = { type: 'succeed', legacy: 'offspring', breed: defaultBreed.id };
const released: Action = { type: 'succeed', legacy: 'none', breed: defaultBreed.id };

describe('succession is applicable only on a dead creature', () => {
  it('is the identity while the creature lives', () => {
    const alive = freshState(1);
    for (const action of [asCoach, asOffspring, released]) {
      expect(isApplicable(alive, action, content)).toBe(false);
      expect(reduce(alive, action, content)).toBe(alive);
    }
  });

  it('is the identity for a breed content does not have', () => {
    const state = dead();
    const unknown: Action = { type: 'succeed', legacy: 'none', breed: 'no-such-breed' };
    expect(reduce(state, unknown, content)).toBe(state);
  });

  it('is the identity on a full roster with no replacement named', () => {
    const full = withFarm(dead(), { coaches: [flatCoach(10), flatCoach(20)] });
    expect(full.coaches).toHaveLength(tuning.coach.slots);
    expect(reduce(full, asCoach, content)).toBe(full);
  });

  it('is the identity for a replacement index the roster does not have', () => {
    const one = withFarm(dead(), { coaches: [flatCoach(10)] });
    const past: Action = { type: 'succeed', legacy: 'coach', breed: defaultBreed.id, replace: 1 };
    const negative: Action = { type: 'succeed', legacy: 'coach', breed: defaultBreed.id, replace: -1 };
    expect(reduce(one, past, content)).toBe(one);
    expect(reduce(one, negative, content)).toBe(one);
  });

  it('is the identity when replace is given with a legacy that has no roster', () => {
    const state = withFarm(dead(), { coaches: [flatCoach(10)] });
    for (const legacy of ['offspring', 'none'] as const) {
      const action: Action = { type: 'succeed', legacy, breed: defaultBreed.id, replace: 0 };
      expect(reduce(state, action, content)).toBe(state);
    }
  });

  it('agrees with isApplicable on every one of those', () => {
    const state = withFarm(dead(), { coaches: [flatCoach(10)] });
    const cases: Action[] = [
      asCoach,
      asOffspring,
      released,
      { type: 'succeed', legacy: 'coach', breed: defaultBreed.id, replace: 0 },
      { type: 'succeed', legacy: 'coach', breed: defaultBreed.id, replace: 5 },
      { type: 'succeed', legacy: 'none', breed: 'no-such-breed' },
    ];
    for (const action of cases) {
      expect(reduce(state, action, content) === state).toBe(!isApplicable(state, action, content));
    }
  });
});

describe('the successor', () => {
  it('is a plain newborn under legacy none', () => {
    const before = dead();
    const after = reduce(before, released, content);

    expect(after.creature.stats).toEqual({ ...defaultBreed.baseStats });
    expect(after.creature.lifespan).toBe(defaultBreed.lifespanMonths);
    expect(after.creature.fatigue).toBe(0);
    expect(after.creature.stress).toBe(0);
    expect(after.creature.fullness).toBe(tuning.fullness.initial);
    expect(after.creature.weight).toBe(defaultBreed.baseWeight);
    expect(after.creature.rank).toBe('E');
    expect(after.generation).toBe(before.generation + 1);
    expect(after.coaches).toBe(before.coaches);
  });

  it('carries the inherited surplus under legacy offspring', () => {
    const before = dead();
    const after = reduce(before, asOffspring, content);

    expect(after.creature.stats).toEqual(
      offspringStats(before.creature.stats, defaultBreed, defaultBreed, tuning),
    );
    expect(statTotal(after.creature.stats)).toBeGreaterThan(statTotal(defaultBreed.baseStats));
    expect(after.coaches).toEqual([]);
  });

  it("takes the named breed's lifespan and weight across a cross-breed combine", () => {
    const before = dead();
    const cross: Action = { type: 'succeed', legacy: 'offspring', breed: otherBreed.id };
    const after = reduce(before, cross, content);

    expect(after.creature.breed).toBe(otherBreed.id);
    expect(after.creature.lifespan).toBe(otherBreed.lifespanMonths);
    expect(after.creature.weight).toBe(otherBreed.baseWeight);
    expect(after.creature.stats).toEqual(
      offspringStats(before.creature.stats, defaultBreed, otherBreed, tuning),
    );
  });

  it('is a newborn under legacy coach: the retiree teaches, it does not breed', () => {
    const after = reduce(dead(), asCoach, content);
    expect(after.creature.stats).toEqual({ ...defaultBreed.baseStats });
  });
});

describe('the roster after a succession', () => {
  it('seats the dead creature in a free slot', () => {
    const before = dead();
    const after = reduce(before, asCoach, content);

    expect(after.coaches).toHaveLength(1);
    expect(after.coaches[0]).toEqual({
      breed: before.creature.breed,
      stats: { ...before.creature.stats },
    });
  });

  it('overwrites only the named slot when the roster is full', () => {
    const first = flatCoach(10);
    const second = flatCoach(20);
    const before = withFarm(dead(), { coaches: [first, second] });
    const action: Action = { type: 'succeed', legacy: 'coach', breed: defaultBreed.id, replace: 1 };
    const after = reduce(before, action, content);

    expect(after.coaches).toHaveLength(tuning.coach.slots);
    expect(after.coaches[0]).toEqual(first);
    expect(after.coaches[1]).toEqual({ breed: before.creature.breed, stats: { ...before.creature.stats } });
  });

  it('is untouched by the other two legacies', () => {
    const before = withFarm(dead(), { coaches: [flatCoach(10)] });
    expect(reduce(before, asOffspring, content).coaches).toBe(before.coaches);
    expect(reduce(before, released, content).coaches).toBe(before.coaches);
  });

  it('freezes what it seats: later training does not move a coach', () => {
    const before = dead();
    let after = reduce(before, asCoach, content);
    const seated = structuredClone(after.coaches[0]);

    for (let month = 0; month < 6; month += 1) {
      after = reduce(after, { type: 'train', drill: 'stone-haul', intensity: 'hard' }, content);
      after = reduce(after, { type: 'advance_month' }, content);
    }
    expect(after.coaches[0]).toEqual(seated);
  });
});

describe('a succession costs nothing but a generation', () => {
  it('leaves the month, the RNG, and the ledger where they were', () => {
    for (const action of [asCoach, asOffspring, released]) {
      const before = { ...dead(), month: 40, money: 555 };
      const after = reduce(before, action, content);

      expect(after.month).toBe(before.month);
      expect(after.rng).toEqual(before.rng);
      expect(after.ledger).toEqual(before.ledger);
      expect(after.generation).toBe(before.generation + 1);
    }
  });

  it('starts the successor on its own clock', () => {
    for (const action of [asCoach, asOffspring, released]) {
      const before = { ...dead(), month: 40, arrival: 0 };
      const after = reduce(before, action, content);

      expect(after.arrival).toBe(before.month);
      expect(creatureAge(after)).toBe(0);
    }
  });

  it('gives the successor the same stake every generation, rich parent or broke', () => {
    // The purse used to carry over, and a creature that spent its winnings
    // stranded its successor below the entry fees (ADR 0009).
    for (const money of [0, 55, 5000]) {
      const after = reduce({ ...dead(), money }, asCoach, content);
      expect(after.money).toBe(tuning.money.initial);
    }
  });

  it('does not revive the creature it replaced', () => {
    const before = deadFarm(42);
    expect(before.creature.lifespan).toBe(0);

    const after = reduce(before, asCoach, content);
    expect(after.generation).toBe(before.generation + 1);
    expect(after.creature.lifespan).toBe(defaultBreed.lifespanMonths);
    // The dead creature is reachable only through the roster, never as itself.
    expect(after.creature).not.toEqual(before.creature);
    expect(after.coaches[after.coaches.length - 1]?.stats).toEqual({ ...before.creature.stats });
  });

  it('leaves the successor free to live its own months', () => {
    let state = reduce(deadFarm(42), asOffspring, content);
    const arrival = state.month;
    for (let month = 0; month < 3; month += 1) {
      state = reduce(state, { type: 'advance_month' }, content);
    }
    expect(state.month).toBe(arrival + 3);
    // At least one month of lifespan per month lived; neglect costs more.
    expect(state.creature.lifespan).toBeLessThanOrEqual(defaultBreed.lifespanMonths - 3);
    expect(state.creature.lifespan).toBeGreaterThan(0);
  });

  it('round-trips through JSON and reduces identically afterwards', () => {
    const state = reduce(deadFarm(11), asCoach, content);
    const revived = JSON.parse(JSON.stringify(state)) as State;
    expect(revived).toEqual(state);

    const action: Action = { type: 'train', drill: 'puzzle-box', intensity: 'normal' };
    expect(JSON.stringify(reduce(revived, action, content))).toBe(
      JSON.stringify(reduce(state, action, content)),
    );
  });
});

describe('a coached generation trains faster than the one that taught it', () => {
  it('out-gains an uncoached successor on the same seed', () => {
    const parent = deadFarm(5);
    const drill: Action = { type: 'train', drill: 'stone-haul', intensity: 'normal' };

    const coached = reduce(reduce(parent, asCoach, content), drill, content);
    const bare = reduce(reduce(parent, released, content), drill, content);

    const gained = STAT_IDS.reduce(
      (total, stat) => total + (coached.creature.stats[stat] - bare.creature.stats[stat]),
      0,
    );
    expect(gained).toBeGreaterThan(0);
  });
});
