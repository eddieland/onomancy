/**
 * The composed content bundle. `Content` is what the sim receives as its
 * third argument; it never loads a file itself.
 */
import type { Breed } from './breed.ts';
import type { Drill } from './training.ts';
import type { Food } from './food.ts';
import type { Tournament } from './tournament.ts';
import type { Tuning } from './tuning.ts';

export interface Content {
  readonly breeds: readonly Breed[];
  readonly drills: readonly Drill[];
  readonly foods: readonly Food[];
  readonly tournaments: readonly Tournament[];
  readonly tuning: Tuning;
}

export { breedSchema, breedsFileSchema } from './breed.ts';
export { drillSchema, trainingFileSchema } from './training.ts';
export { foodSchema, foodsFileSchema } from './food.ts';
export { opponentSchema, tournamentSchema, tournamentsFileSchema } from './tournament.ts';
export { RANK_IDS, nextRank, rankIndex, rankSchema } from './rank.ts';
export { tuningSchema, INTENSITIES } from './tuning.ts';
export { STAT_IDS, statBlockSchema, affinityBlockSchema } from './stats.ts';

export type { Breed } from './breed.ts';
export type { Drill } from './training.ts';
export type { Food } from './food.ts';
export type { Opponent, Tournament } from './tournament.ts';
export type { RankId } from './rank.ts';
export type { Tuning, Intensity } from './tuning.ts';
export type { StatId, StatBlock, AffinityBlock } from './stats.ts';
