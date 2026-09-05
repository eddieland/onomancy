import { describe, expect, it } from 'vitest';
import { crossCheck, loadContent } from '@content/validate';
import {
  breedsFileSchema,
  foodsFileSchema,
  STAT_IDS,
  trainingFileSchema,
  tuningSchema,
} from '@content/schema/index';
import breedsData from '@content/data/breeds.json';
import tuningData from '@content/data/tuning.json';

describe('content', () => {
  it('loads the committed data', () => {
    const content = loadContent();
    expect(content.breeds).toHaveLength(3);
    expect(content.drills).toHaveLength(4);
    expect(content.foods).toHaveLength(3);
    expect(content.tuning.version).toBe(1);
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
      trainingFileSchema.parse({ version: 1, drills: [{ id: 'x', name: 'X', gains: {}, fatigue: 1, stress: 1 }] }),
    ).toThrow();
    expect(() =>
      foodsFileSchema.parse({ version: 1, foods: [{ id: 'x', name: 'X', fullness: 1, weight: 0, stress: 0, colour: 'red' }] }),
    ).toThrow();
  });

  it('rejects duplicate ids across a collection', () => {
    const content = loadContent();
    const first = content.breeds[0];
    if (first === undefined) throw new Error('content has no breeds');
    expect(() => { crossCheck({ ...content, breeds: [first, first] }); }).toThrow(/duplicate breed id/);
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
    expect(() => { crossCheck({ ...content, drills: [inert] }); }).toThrow(/raises no stat/);
  });
});
