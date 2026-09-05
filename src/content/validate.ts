/**
 * Loads every file in ./data, parses it against ./schema, and returns typed
 * content or throws. This is the one place content meets code.
 *
 * Schemas are strict objects, so an unknown key is an error. Anything zod
 * cannot express -- cross-references between files -- is checked here.
 */
import breedsData from './data/breeds.json';
import trainingData from './data/training.json';
import foodsData from './data/foods.json';
import tuningData from './data/tuning.json';

import { breedsFileSchema } from './schema/breed.ts';
import { trainingFileSchema } from './schema/training.ts';
import { foodsFileSchema } from './schema/food.ts';
import { tuningSchema } from './schema/tuning.ts';
import { STAT_IDS } from './schema/stats.ts';
import type { Content } from './schema/index.ts';

class ContentError extends Error {
  constructor(message: string) {
    super(`content: ${message}`);
    this.name = 'ContentError';
  }
}

function duplicates(ids: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) dupes.add(id);
    seen.add(id);
  }
  return [...dupes];
}

/**
 * Checks that hold across files, or that zod would only express awkwardly.
 * Shape and range checks belong in the schemas, not here. Exported so tests
 * can feed it content that must not be committed.
 */
export function crossCheck(content: Content): void {
  const collections = [
    ['breed', content.breeds.map((b) => b.id)],
    ['drill', content.drills.map((d) => d.id)],
    ['food', content.foods.map((f) => f.id)],
  ] as const;

  for (const [kind, ids] of collections) {
    const dupes = duplicates(ids);
    if (dupes.length > 0) throw new ContentError(`duplicate ${kind} id: ${dupes.join(', ')}`);
  }

  for (const drill of content.drills) {
    const total = STAT_IDS.reduce((sum, stat) => sum + drill.gains[stat], 0);
    if (total === 0) throw new ContentError(`drill '${drill.id}' raises no stat`);
  }

  const { tuning } = content;
  if (tuning.fullness.initial > tuning.fullness.cap) {
    throw new ContentError('fullness.initial exceeds fullness.cap');
  }
  if (tuning.fatigue.trainingPenaltyThreshold > tuning.fatigue.cap) {
    throw new ContentError('fatigue.trainingPenaltyThreshold is unreachable above fatigue.cap');
  }
  if (tuning.fatigue.trainingPenaltyMultiplier > tuning.scale) {
    throw new ContentError('fatigue.trainingPenaltyMultiplier must be a penalty, not a bonus');
  }
  if (tuning.training.jitter >= tuning.scale) {
    throw new ContentError('training.jitter must be smaller than scale');
  }
  for (const breed of content.breeds) {
    if (breed.baseWeight > tuning.weight.cap) {
      throw new ContentError(`breed '${breed.id}' starts above weight.cap`);
    }
    for (const stat of STAT_IDS) {
      if (breed.baseStats[stat] > tuning.stats.cap) {
        throw new ContentError(`breed '${breed.id}' starts above stats.cap on ${stat}`);
      }
    }
  }
}

/** Parses the committed content. Throws on anything it cannot vouch for. */
export function loadContent(): Content {
  const content: Content = {
    breeds: breedsFileSchema.parse(breedsData).breeds,
    drills: trainingFileSchema.parse(trainingData).drills,
    foods: foodsFileSchema.parse(foodsData).foods,
    tuning: tuningSchema.parse(tuningData),
  };
  crossCheck(content);
  return content;
}
