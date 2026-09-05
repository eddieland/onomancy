/** Shared fixtures. The committed content is the fixture; there is no mock sim. */
import { loadContent } from '@content/validate';
import type { Coach, Creature, Stats, State } from '@sim/index';
import { defaultBreedId, initialState, reduce } from '@sim/index';
import { STAT_IDS } from '@content/schema/index';
import { balanced } from '@policies/index';

export const content = loadContent();
export const { tuning } = content;

function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`test fixture: content has no ${what}`);
  return value;
}

export const firstDrill = required(content.drills[0], 'drills');
export const firstFood = required(content.foods[0], 'foods');
export const defaultBreed = required(content.breeds[0], 'breeds');

export function freshState(seed = 1): State {
  return initialState(seed, defaultBreedId(content), content);
}

/** A state with some creature fields overridden. Handy for edge conditions. */
export function withCreature(state: State, patch: Partial<Creature>): State {
  return { ...state, creature: { ...state.creature, ...patch } };
}

/** A state with the farm-level fields overridden: roster, generation, purse. */
export function withFarm(
  state: State,
  patch: Partial<Pick<State, 'coaches' | 'generation' | 'money'>>,
): State {
  return { ...state, ...patch };
}

/** A stat block with every stat at `value`. The simplest coach to reason about. */
export function flatStats(value: number): Stats {
  return Object.fromEntries(STAT_IDS.map((stat) => [stat, value])) as unknown as Stats;
}

/** A coach of the default breed whose six stats are all `value`. */
export function flatCoach(value: number, breed = defaultBreed.id): Coach {
  return { breed, stats: flatStats(value) };
}

/**
 * A farm at its creature's death, reached the way the harness reaches one:
 * by driving the reference policy from a seed. `successions` runs that many
 * `succeed` actions along the way, so a caller can ask for a dead farm that
 * already has a roster or an inherited creature.
 */
export function deadFarm(
  seed: number,
  successions = 0,
  legacy: 'coach' | 'offspring' | 'none' = 'coach',
): State {
  let state = freshState(seed);
  for (let done = 0; ;) {
    while (state.creature.lifespan > 0) {
      state = reduce(state, balanced(state, content), content);
    }
    if (done >= successions) return state;
    const full = legacy === 'coach' && state.coaches.length >= tuning.coach.slots;
    state = reduce(
      state,
      full
        ? { type: 'succeed', legacy: 'coach', breed: state.creature.breed, replace: 0 }
        : { type: 'succeed', legacy, breed: state.creature.breed },
      content,
    );
    done += 1;
  }
}
