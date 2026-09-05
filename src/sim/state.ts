/**
 * The State type: plain, serializable, versioned data. Includes the RNG state
 * so replay is total.
 *
 * Nothing here is a class and nothing holds a reference to content. A state
 * is exactly what `JSON.stringify` says it is.
 */
import type { Content, RankId, StatId } from '@content/schema/index.ts';
import { RANK_IDS, STAT_IDS } from '@content/schema/index.ts';
import type { RngState } from './rng.ts';
import { seedRng } from './rng.ts';

/** Bumped when the shape changes in a way a saved state would notice. */
export const STATE_VERSION = 2;

export type Stats = Readonly<Record<StatId, number>>;

/** What the player did with this month. Cleared by `advance_month`. */
export type Regimen = 'none' | 'train' | 'rest' | 'compete';

/** How this month's tournament went. Transient: the ledger clears it. */
export interface TournamentResult {
  readonly id: string;
  readonly roundsWon: number;
  readonly won: boolean;
}

export interface Ledger {
  readonly regimen: Regimen;
  readonly fed: boolean;
  readonly tournament: TournamentResult | null;
}

export interface Creature {
  readonly breed: string;
  readonly stats: Stats;
  readonly fatigue: number;
  readonly stress: number;
  readonly fullness: number;
  readonly weight: number;
  /** Months left to live. Only ever spent. */
  readonly lifespan: number;
  /** Position on the ladder. Only ever climbed. */
  readonly rank: RankId;
}

export interface State {
  readonly version: number;
  readonly seed: number;
  readonly rng: RngState;
  /** Months elapsed since the creature arrived. */
  readonly month: number;
  /** The farm's purse. Belongs to the farm, not the creature. */
  readonly money: number;
  readonly creature: Creature;
  readonly ledger: Ledger;
}

/** Aliveness is derived, never stored. */
export function isAlive(state: State): boolean {
  return state.creature.lifespan > 0;
}

/** Sum of the six stats. The harness's strength metric. */
export function statTotal(stats: Stats): number {
  return STAT_IDS.reduce((total, stat) => total + stats[stat], 0);
}

/**
 * The breed a run starts from when the caller does not name one: first in
 * content order. Content order is the content author's decision.
 */
export function defaultBreedId(content: Content): string {
  const first = content.breeds[0];
  if (first === undefined) throw new Error('sim: content has no breeds');
  return first.id;
}

export function findBreed(content: Content, breedId: string) {
  return content.breeds.find((breed) => breed.id === breedId);
}

export function findDrill(content: Content, drillId: string) {
  return content.drills.find((drill) => drill.id === drillId);
}

export function findFood(content: Content, foodId: string) {
  return content.foods.find((food) => food.id === foodId);
}

export function findTournament(content: Content, tournamentId: string) {
  return content.tournaments.find((tournament) => tournament.id === tournamentId);
}

/** The rank every creature starts at: the bottom of the ladder. */
export function startingRank(): RankId {
  return RANK_IDS[0];
}

/**
 * A newborn creature of `breedId` under `seed`. The RNG state is derived from
 * the seed alone, so two runs of the same seed start bit-identical.
 */
export function initialState(seed: number, breedId: string, content: Content): State {
  const breed = findBreed(content, breedId);
  if (breed === undefined) throw new Error(`sim: unknown breed '${breedId}'`);

  return {
    version: STATE_VERSION,
    seed,
    rng: seedRng(seed),
    month: 0,
    money: content.tuning.money.initial,
    creature: {
      breed: breed.id,
      stats: { ...breed.baseStats },
      fatigue: 0,
      stress: 0,
      fullness: content.tuning.fullness.initial,
      weight: breed.baseWeight,
      lifespan: breed.lifespanMonths,
      rank: startingRank(),
    },
    ledger: { regimen: 'none', fed: false, tournament: null },
  };
}
