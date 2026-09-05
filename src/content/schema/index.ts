/**
 * The composed content bundle. `Content` is what the sim receives as its
 * third argument; it never loads a file itself.
 */
import type { Breed } from './breed.ts';
import type { Drill } from './training.ts';
import type { Food } from './food.ts';
import type { Tuning } from './tuning.ts';

export interface Content {
  readonly breeds: readonly Breed[];
  readonly drills: readonly Drill[];
  readonly foods: readonly Food[];
  readonly tuning: Tuning;
}

export { breedSchema, breedsFileSchema } from './breed.ts';
export { drillSchema, trainingFileSchema } from './training.ts';
export { foodSchema, foodsFileSchema } from './food.ts';
export { tuningSchema, INTENSITIES } from './tuning.ts';
export { STAT_IDS, statBlockSchema, affinityBlockSchema } from './stats.ts';

export type { Breed } from './breed.ts';
export type { Drill } from './training.ts';
export type { Food } from './food.ts';
export type { Tuning, Intensity } from './tuning.ts';
export type { StatId, StatBlock, AffinityBlock } from './stats.ts';
