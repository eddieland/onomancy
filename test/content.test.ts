import { describe, expect, it } from 'vitest';
import { crossCheck, loadContent } from '@content/validate';
import {
  breedsFileSchema,
  foodsFileSchema,
  nextRank,
  RANK_IDS,
  rankIndex,
  STAT_IDS,
  tournamentSchema,
  tournamentsFileSchema,
  trainingFileSchema,
  tuningSchema,
} from '@content/schema/index';
import breedsData from '@content/data/breeds.json';
import tournamentsData from '@content/data/tournaments.json';
import tuningData from '@content/data/tuning.json';

describe('content', () => {
  it('loads the committed data', () => {
    const content = loadContent();
    expect(content.breeds).toHaveLength(3);
    expect(content.drills).toHaveLength(4);
    expect(content.foods).toHaveLength(3);
    expect(content.tournaments).toHaveLength(content.tuning.calendar.monthsPerYear);
    expect(content.tuning.version).toBe(4);
  });

  it('exposes exactly six stats on every breed and drill', () => {
    const content = loadContent();
    expect(STAT_IDS).toHaveLength(6);
    for (const breed of content.breeds) {
      expect(Object.keys(breed.baseStats).sort()).toEqual([...STAT_IDS].sort());
      expect(Object.keys(breed.affinity).sort()).toEqual([...STAT_IDS].sort());
    }
    for (const drill of content.drills) {
      expect(Object.keys(drill.gains).sort()).toEqual([...STAT_IDS].sort());
    }
  });

  it('reads every tuning key the sim uses', () => {
    const { tuning } = loadContent();
    expect(Object.keys(tuning.intensity).sort()).toEqual(['hard', 'light', 'normal']);
    expect(tuning.scale).toBeGreaterThan(0);
    expect(tuning.stats.cap).toBeGreaterThan(0);
    expect(tuning.mistreatment.fatigue.threshold).toBeGreaterThan(0);
    expect(tuning.calendar.monthsPerYear).toBeGreaterThan(0);
    expect(tuning.money.boundPerMonth).toBeGreaterThan(0);
    expect(tuning.battle.tempo.threshold).toBeGreaterThan(0);
    expect(tuning.battle.maxActions).toBeGreaterThan(0);
    expect(tuning.coach.slots).toBeGreaterThan(0);
    expect(tuning.coach.perPoint).toBeGreaterThanOrEqual(0);
    expect(tuning.combine.inheritance).toBeLessThan(tuning.scale);
    expect(tuning.shrine.base.spread).toBeGreaterThanOrEqual(0);
    expect(tuning.shrine.affinity.spread).toBeGreaterThanOrEqual(0);
    expect(tuning.shrine.lifespan.spread).toBeGreaterThanOrEqual(0);
  });

  it('rejects a breed missing a stat', () => {
    const broken = structuredClone(breedsData) as { breeds: { baseStats: Record<string, number> }[] };
    const first = broken.breeds[0];
    if (first === undefined) throw new Error('fixture has no breeds');
    delete first.baseStats['poise'];
    expect(() => breedsFileSchema.parse(broken)).toThrow();
  });

  it('rejects a tuning file with an extra key', () => {
    expect(() => tuningSchema.parse({ ...tuningData, wobble: 3 })).toThrow();
  });

  it('rejects a drill or food with an unknown field', () => {
    expect(() =>
      trainingFileSchema.parse({
        version: 1,
        drills: [{ id: 'x', name: 'X', gains: {}, fatigue: 1, stress: 1 }],
      }),
    ).toThrow();
    expect(() =>
      foodsFileSchema.parse({
        version: 1,
        foods: [{ id: 'x', name: 'X', fullness: 1, weight: 0, stress: 0, colour: 'red' }],
      }),
    ).toThrow();
  });

  it('rejects duplicate ids across a collection', () => {
    const content = loadContent();
    const first = content.breeds[0];
    if (first === undefined) throw new Error('content has no breeds');
    expect(() => {
      crossCheck({ ...content, breeds: [first, first] });
    }).toThrow(/duplicate breed id/);
  });

  it('rejects a drill that raises nothing', () => {
    const content = loadContent();
    const inert = {
      id: 'inert',
      name: 'Inert',
      gains: { might: 0, guard: 0, pace: 0, wit: 0, grit: 0, poise: 0 },
      fatigue: 1,
      stress: 1,
    };
    expect(() => {
      crossCheck({ ...content, drills: [inert] });
    }).toThrow(/raises no stat/);
  });
});

describe('the rank ladder', () => {
  it('runs E to A with no demotion step', () => {
    expect([...RANK_IDS]).toEqual(['E', 'D', 'C', 'B', 'A']);
    expect(RANK_IDS.map(rankIndex)).toEqual([0, 1, 2, 3, 4]);
    expect(RANK_IDS.map(nextRank)).toEqual(['D', 'C', 'B', 'A', 'A']);
  });
});

describe('tournament content', () => {
  const shipped = tournamentsData.tournaments[0];
  if (shipped === undefined) throw new Error('fixture has no tournaments');

  it('parses the committed file against its schema', () => {
    expect(() => tournamentsFileSchema.parse(tournamentsData)).not.toThrow();
  });

  it('parses a valid tournament', () => {
    const parsed = tournamentSchema.parse(structuredClone(shipped));
    expect(parsed.opponents.length).toBeGreaterThan(0);
    expect(RANK_IDS).toContain(parsed.rank);
  });

  it('rejects an opponent missing a stat', () => {
    const broken = structuredClone(shipped) as { opponents: { stats: Record<string, number> }[] };
    const first = broken.opponents[0];
    if (first === undefined) throw new Error('fixture has no opponents');
    delete first.stats['poise'];
    expect(() => tournamentSchema.parse(broken)).toThrow();
  });

  it('rejects an opponent that would never act', () => {
    const still = structuredClone(shipped) as { opponents: { stats: Record<string, number> }[] };
    const first = still.opponents[0];
    if (first === undefined) throw new Error('fixture has no opponents');
    first.stats['pace'] = 0;
    expect(() => tournamentSchema.parse(still)).toThrow();
  });

  it('gives every rank a tournament and every prize a ceiling', () => {
    const content = loadContent();
    for (const rank of RANK_IDS) {
      expect(content.tournaments.some((t) => t.rank === rank)).toBe(true);
    }
    for (const tournament of content.tournaments) {
      expect(tournament.prize).toBeLessThanOrEqual(content.tuning.money.boundPerMonth);
      expect(tournament.monthOfYear).toBeLessThan(content.tuning.calendar.monthsPerYear);
    }
  });

  it('rejects a ladder with a rank nothing can be promoted to', () => {
    const content = loadContent();
    const withoutB = content.tournaments.filter((t) => t.rank !== 'B');
    expect(() => {
      crossCheck({ ...content, tournaments: withoutB });
    }).toThrow(/rank 'B' has no tournament/);
  });

  it('rejects a meet outside the calendar and a prize above the money bound', () => {
    const content = loadContent();
    const first = content.tournaments[0];
    if (first === undefined) throw new Error('content has no tournaments');
    const offCalendar = { ...first, monthOfYear: content.tuning.calendar.monthsPerYear };
    expect(() => {
      crossCheck({ ...content, tournaments: [offCalendar] });
    }).toThrow(/falls on month/);

    const overpaid = { ...first, prize: content.tuning.money.boundPerMonth + 1 };
    expect(() => {
      crossCheck({ ...content, tournaments: [overpaid] });
    }).toThrow(/money.boundPerMonth/);
  });

  it('rejects one bracket listing the same opponent twice', () => {
    const content = loadContent();
    const first = content.tournaments[0];
    const opponent = first?.opponents[0];
    if (first === undefined || opponent === undefined) throw new Error('content has no opponents');
    const doubled = { ...first, opponents: [opponent, opponent] };
    expect(() => {
      crossCheck({ ...content, tournaments: [doubled] });
    }).toThrow(/twice/);
  });
});

describe('the ratchet blocks', () => {
  it('ships a coach block and a combine block that converges', () => {
    const { tuning } = loadContent();
    expect(tuning.coach.slots).toBeGreaterThanOrEqual(1);
    expect(tuning.coach.perStatCap).toBeLessThanOrEqual(tuning.coach.totalCap);
    expect(tuning.coach.totalCap).toBeLessThanOrEqual(tuning.scale);
    expect(tuning.combine.inheritance).toBeLessThan(tuning.scale);
  });

  it('rejects a file missing the combine block', () => {
    const { combine: _combine, ...withoutCombine } = tuningData;
    expect(() => tuningSchema.parse(withoutCombine)).toThrow();
  });

  it('rejects a file missing the coach block', () => {
    const { coach: _coach, ...withoutCoach } = tuningData;
    expect(() => tuningSchema.parse(withoutCoach)).toThrow();
  });

  it('rejects a roster with no slots', () => {
    expect(() => tuningSchema.parse({ ...tuningData, coach: { ...tuningData.coach, slots: 0 } })).toThrow();
  });

  it('rejects an inheritance fraction that would compound', () => {
    const content = loadContent();
    const tuning = { ...content.tuning, combine: { inheritance: content.tuning.scale } };
    expect(() => {
      crossCheck({ ...content, tuning });
    }).toThrow(/combine.inheritance/);
  });

  it('rejects a coach cap above scale, or a per-coach cap above the total', () => {
    const content = loadContent();
    const oversized = {
      ...content.tuning,
      coach: { ...content.tuning.coach, totalCap: content.tuning.scale + 1 },
    };
    expect(() => {
      crossCheck({ ...content, tuning: oversized });
    }).toThrow(/coach.totalCap/);

    const lopsided = {
      ...content.tuning,
      coach: { ...content.tuning.coach, perStatCap: content.tuning.coach.totalCap + 1 },
    };
    expect(() => {
      crossCheck({ ...content, tuning: lopsided });
    }).toThrow(/coach.perStatCap/);
  });
});

describe('the tuning file', () => {
  it('rejects a file with no battle block', () => {
    const { battle: _battle, ...withoutBattle } = tuningData;
    expect(() => tuningSchema.parse(withoutBattle)).toThrow();
  });

  it('rejects a file with no calendar or money block', () => {
    const { calendar: _calendar, ...withoutCalendar } = tuningData;
    expect(() => tuningSchema.parse(withoutCalendar)).toThrow();
    const { money: _money, ...withoutMoney } = tuningData;
    expect(() => tuningSchema.parse(withoutMoney)).toThrow();
  });
});

describe('the shrine block', () => {
  it('ships bands every breed clears on all four checks', () => {
    const content = loadContent();
    const { shrine, stats } = content.tuning;
    for (const breed of content.breeds) {
      for (const stat of STAT_IDS) {
        expect(breed.baseStats[stat] - shrine.base.spread).toBeGreaterThanOrEqual(0);
        expect(breed.baseStats[stat] + shrine.base.spread).toBeLessThanOrEqual(stats.cap);
        expect(breed.affinity[stat] - shrine.affinity.spread).toBeGreaterThanOrEqual(1);
      }
      expect(breed.lifespanMonths - shrine.lifespan.spread).toBeGreaterThanOrEqual(1);
    }
  });

  it('rejects a file missing the shrine block', () => {
    const { shrine: _shrine, ...withoutShrine } = tuningData;
    expect(() => tuningSchema.parse(withoutShrine)).toThrow();
  });

  it('rejects a negative spread', () => {
    expect(() =>
      tuningSchema.parse({
        ...tuningData,
        shrine: { ...tuningData.shrine, base: { spread: -1 } },
      }),
    ).toThrow();
  });

  // Ashvane's poise is the tightest base stat in content at 16, so a spread
  // above it is the first band that can read a creature below zero.
  it('rejects a base spread that can read below zero', () => {
    const content = loadContent();
    const lowest = Math.min(
      ...content.breeds.flatMap((breed) => STAT_IDS.map((stat) => breed.baseStats[stat])),
    );
    const tuning = {
      ...content.tuning,
      shrine: { ...content.tuning.shrine, base: { spread: lowest + 1 } },
    };
    expect(() => {
      crossCheck({ ...content, tuning });
    }).toThrow(/below 0/);
  });

  it('rejects a base spread that can read above the cap', () => {
    const content = loadContent();
    const first = content.breeds[0];
    if (first === undefined) throw new Error('content has no breeds');
    // A breed sitting exactly on the cap: any spread at all reads above it,
    // and none of the other three checks can fire first.
    const atTheCap = {
      ...first,
      baseStats: Object.fromEntries(
        STAT_IDS.map((stat) => [stat, content.tuning.stats.cap]),
      ) as typeof first.baseStats,
    };
    const tuning = {
      ...content.tuning,
      shrine: { ...content.tuning.shrine, base: { spread: 1 } },
    };
    expect(() => {
      crossCheck({ ...content, breeds: [atTheCap], tuning });
    }).toThrow(/above stats.cap/);
  });

  // Ashvane's poise affinity is 700: a spread of 700 reads it to exactly 0,
  // and a creature that cannot train a stat at all is not a valid reading.
  it('rejects an affinity spread that can zero a stat', () => {
    const content = loadContent();
    const tuning = {
      ...content.tuning,
      shrine: { ...content.tuning.shrine, affinity: { spread: 700 } },
    };
    expect(() => {
      crossCheck({ ...content, tuning });
    }).toThrow(/zero breed/);
  });

  // Ashvane lives 60 months: a spread of 60 reads a newborn dead on arrival.
  it('rejects a lifespan spread that can kill a newborn', () => {
    const content = loadContent();
    const tuning = {
      ...content.tuning,
      shrine: { ...content.tuning.shrine, lifespan: { spread: 60 } },
    };
    expect(() => {
      crossCheck({ ...content, tuning });
    }).toThrow(/dead on arrival/);
  });
});
