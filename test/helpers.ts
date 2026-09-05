/** Shared fixtures. The committed content is the fixture; there is no mock sim. */
import { loadContent } from '@content/validate';
import type { Creature, State } from '@sim/index';
import { defaultBreedId, initialState } from '@sim/index';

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
