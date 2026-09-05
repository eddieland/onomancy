/**
 * The State type: plain, serializable, versioned data. Includes the RNG state
 * so replay is total.
 *
 * Nothing here is a class and nothing holds a reference to content. A state
 * is exactly what `JSON.stringify` says it is.
 */
import type { Breed, Content, RankId, StatId } from '@content/schema/index.ts';
import { RANK_IDS, STAT_IDS } from '@content/schema/index.ts';
import type { RngState } from './rng.ts';
import { seedRng } from './rng.ts';

/** Bumped when the shape changes in a way a saved state would notice. */
export const STATE_VERSION = 4;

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

/**
 * A retired creature, kept for what it teaches. Immutable once written: the
 * stats are the ones it died holding, and nothing recomputes them (ADR 0008).
 */
export interface Coach {
  readonly breed: string;
  readonly stats: Stats;
}

export interface State {
  readonly version: number;
  readonly seed: number;
  readonly rng: RngState;
  /** Months elapsed on the farm. Never reset; a succession does not cost one. */
  readonly month: number;
  /**
   * The farm month the current creature arrived in. 0 for the first one, and
   * set to `month` by every succession.
   *
   * Its age is `month - arrival`. The farm's clock never resets, so without
   * this nothing downstream can tell a creature's own months from the farm's,
   * and anything phased off `month` silently drifts generation to generation
   * (ADR 0009).
   */
  readonly arrival: number;
  /** The farm's purse. Belongs to the farm, not the creature. */
  readonly money: number;
  /** 0 for the first creature, incremented by every `succeed`. */
  readonly generation: number;
  readonly creature: Creature;
  /** At most `coach.slots` entries, in the order they were seated. */
  readonly coaches: readonly Coach[];
  readonly ledger: Ledger;
}

/** Aliveness is derived, never stored. */
export function isAlive(state: State): boolean {
  return state.creature.lifespan > 0;
}

/**
 * Months the current creature has lived, as opposed to months the farm has
 * existed. The farm's clock runs on; a creature's starts at its succession.
 *
 * Anything that means "how long has *this* creature been at it" reads this and
 * never `state.month` (ADR 0009).
 */
export function creatureAge(state: State): number {
  return state.month - state.arrival;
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
 * A creature as it arrives: base stats, clean meters, a full lifespan, the
 * bottom of the ladder. Shared by `initialState` and every succession, so an
 * arrival is the same event whether it is the farm's first or its ninth.
 *
 * `stats` is an override rather than a second function: an offspring differs
 * from a newborn in its stats and in nothing else.
 */
export function newborn(breed: Breed, content: Content, stats: Stats = breed.baseStats): Creature {
  return {
    breed: breed.id,
    stats: { ...stats },
    fatigue: 0,
    stress: 0,
    fullness: content.tuning.fullness.initial,
    weight: breed.baseWeight,
    lifespan: breed.lifespanMonths,
    rank: startingRank(),
  };
}

/**
 * A newborn farm of `breedId` under `seed`. The RNG state is derived from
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
    arrival: 0,
    money: content.tuning.money.initial,
    generation: 0,
    creature: newborn(breed, content),
    coaches: [],
    ledger: { regimen: 'none', fed: false, tournament: null },
  };
}
