import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { StatId } from '@content/schema/index';
import { STAT_IDS } from '@content/schema/index';
import type { Stats } from '@sim/index';
import type { Combatant } from '@sim/systems/battle';
import {
  damageAgainst,
  effectiveStats,
  hitChance,
  hitPoints,
  resolveBattle,
} from '@sim/systems/battle';
import type { RngState } from '@sim/rng';
import { nextInt, seedRng } from '@sim/rng';
import { tuning } from './helpers.ts';

const { battle, scale } = tuning;

/** A stat block: 25 everywhere unless the test says otherwise. */
function stats(patch: Partial<Record<StatId, number>> = {}): Stats {
  const base: Record<StatId, number> = {
    might: 25,
    guard: 25,
    pace: 25,
    wit: 25,
    grit: 25,
    poise: 25,
  };
  return { ...base, ...patch };
}

function fresh(patch: Partial<Record<StatId, number>> = {}): Combatant {
  return { stats: stats(patch), fatigue: 0 };
}

/**
 * How many hit rolls separate two RNG states, or -1 if more than a battle's
 * worth. The resolver reports no action count, so this is how a test reads
 * one: an action is one draw and nothing else draws.
 */
function drawsBetween(start: RngState, end: RngState): number {
  let state = start;
  for (let draws = 0; draws <= battle.maxActions; draws += 1) {
    if (JSON.stringify(state) === JSON.stringify(end)) return draws;
    state = nextInt(state, 0, scale - 1)[1];
  }
  return -1;
}

/** A seed whose very first roll lands, so "who acted first" is decidable. */
function seedThatHits(): number {
  for (let seed = 1; seed < 1000; seed += 1) {
    const [draw] = nextInt(seedRng(seed), 0, scale - 1);
    if (draw < battle.hit.max) return seed;
  }
  throw new Error('test fixture: no seed rolls a hit');
}

describe('effective stats', () => {
  it('penalises every stat at the ring threshold and nothing below it', () => {
    const raw = stats({ might: 80, guard: 60, pace: 40, wit: 70, grit: 90, poise: 50 });
    const rested = effectiveStats({ stats: raw, fatigue: battle.fatiguePenalty.threshold - 1 }, tuning);
    const tired = effectiveStats({ stats: raw, fatigue: battle.fatiguePenalty.threshold }, tuning);

    expect(rested).toEqual(raw);
    for (const stat of STAT_IDS) {
      expect(tired[stat]).toBeLessThanOrEqual(rested[stat]);
    }
  });

  it('is computed from the block alone, so an opponent is never tired', () => {
    expect(effectiveStats({ stats: stats(), fatigue: 0 }, tuning)).toEqual(stats());
  });
});

describe('derived battle values', () => {
  it('reads hit points off grit', () => {
    expect(hitPoints(stats({ grit: 0 }), tuning)).toBe(battle.hp.base);
    expect(hitPoints(stats({ grit: 100 }), tuning)).toBeGreaterThan(hitPoints(stats({ grit: 10 }), tuning));
  });

  it('floors damage against a guard wall', () => {
    expect(damageAgainst(stats({ might: 10 }), stats({ guard: 999 }), tuning)).toBe(battle.damage.min);
    expect(damageAgainst(stats({ might: 999 }), stats({ guard: 0 }), tuning)).toBeGreaterThan(battle.damage.min);
  });

  it('clamps hit chance at both ends', () => {
    expect(hitChance(stats({ wit: 999 }), stats({ poise: 0 }), tuning)).toBe(battle.hit.max);
    expect(hitChance(stats({ wit: 0 }), stats({ poise: 999 }), tuning)).toBe(battle.hit.min);
    expect(hitChance(stats(), stats(), tuning)).toBe(battle.hit.base);
  });
});

describe('resolving a battle', () => {
  it('gives the faster side the first action, and the knockout', () => {
    const rng = seedRng(seedThatHits());
    // Both sides one-shot each other and almost never miss, so the winner is
    // whoever swings first -- and that is the side with the higher pace.
    const lethal = { might: 999, guard: 0, grit: 0, wit: 999, poise: 0 };
    const quick: Combatant = { stats: stats({ ...lethal, pace: 50 }), fatigue: 0 };
    const slow: Combatant = { stats: stats({ ...lethal, pace: 25 }), fatigue: 0 };

    const outcome = resolveBattle(quick, slow, tuning, rng);
    expect(outcome.winner).toBe('challenger');
    // One action, one draw: a certain-looking hit still rolls for it.
    expect(drawsBetween(rng, outcome.rng)).toBe(1);

    expect(resolveBattle(slow, quick, tuning, rng).winner).toBe('opponent');
  });

  it('lets the faster side act more often over a long battle', () => {
    // Nobody can be knocked out inside `maxActions`, so the battle is called
    // on hit points and the side that acted more often is ahead.
    const tough = { might: 25, guard: 25, grit: 999, wit: 25, poise: 25 };
    const quick: Combatant = { stats: stats({ ...tough, pace: 50 }), fatigue: 0 };
    const slow: Combatant = { stats: stats({ ...tough, pace: 25 }), fatigue: 0 };
    const rng = seedRng(7);

    const outcome = resolveBattle(quick, slow, tuning, rng);
    expect(outcome.winner).toBe('challenger');
    expect(drawsBetween(rng, outcome.rng)).toBe(battle.maxActions);
  });

  it('gives a stalled battle to the opponent on an exact tie', () => {
    const still: Combatant = { stats: stats({ pace: 0 }), fatigue: 0 };
    const rng = seedRng(3);

    const outcome = resolveBattle(still, still, tuning, rng);
    expect(outcome.winner).toBe('opponent');
    // Nobody ever acts, so nothing is drawn.
    expect(drawsBetween(rng, outcome.rng)).toBe(0);
  });

  it('lets a fatigued challenger lose a battle its fresh twin wins', () => {
    const rng = seedRng(11);
    const build = stats({ might: 60, guard: 40, pace: 40, wit: 60, grit: 40, poise: 40 });
    const foe: Combatant = { stats: stats({ might: 50, guard: 40, pace: 38, wit: 50, grit: 40, poise: 40 }), fatigue: 0 };

    const rested = resolveBattle({ stats: build, fatigue: 0 }, foe, tuning, rng);
    const tired = resolveBattle(
      { stats: build, fatigue: battle.fatiguePenalty.threshold },
      foe,
      tuning,
      rng,
    );

    expect(rested.winner).toBe('challenger');
    expect(tired.winner).toBe('opponent');
  });

  it('spends the same draws on the same inputs', () => {
    const rng = seedRng(5);
    const first = resolveBattle(fresh(), fresh({ might: 40 }), tuning, rng);
    const second = resolveBattle(fresh(), fresh({ might: 40 }), tuning, rng);
    expect(second).toEqual(first);
  });
});

describe('battle resolution is a pure function of its inputs', () => {
  const statArbitrary = fc.record(
    Object.fromEntries(STAT_IDS.map((stat) => [stat, fc.integer({ min: 0, max: tuning.stats.cap })])),
  ) as fc.Arbitrary<Stats>;

  const combatantArbitrary: fc.Arbitrary<Combatant> = fc.record({
    stats: statArbitrary,
    fatigue: fc.integer({ min: 0, max: tuning.fatigue.cap }),
  });

  it('returns the same winner and RNG state, advancing one draw per action', () => {
    fc.assert(
      fc.property(
        combatantArbitrary,
        combatantArbitrary,
        fc.integer({ min: -100_000, max: 100_000 }),
        (challenger, opponent, seed) => {
          const rng = seedRng(seed);
          const first = resolveBattle(challenger, opponent, tuning, rng);
          const second = resolveBattle(challenger, opponent, tuning, rng);

          expect(second).toEqual(first);

          const draws = drawsBetween(rng, first.rng);
          expect(draws).toBeGreaterThanOrEqual(0);
          expect(draws).toBeLessThanOrEqual(battle.maxActions);
        },
      ),
      { numRuns: 1000 },
    );
  });
});
