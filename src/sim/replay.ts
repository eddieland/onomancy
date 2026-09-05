/**
 * replay(seed, actions) -> state. Folds reduce over an action log. Must be
 * bit-identical run to run.
 *
 * There is no cleverness here on purpose: replay is `reduce` and nothing
 * else, so anything that breaks determinism breaks a normal run too.
 */
import type { Content } from '@content/schema/index.ts';
import type { Action } from './actions.ts';
import { reduce } from './reduce.ts';
import type { State } from './state.ts';
import { defaultBreedId, initialState } from './state.ts';

/** Folds an action log from a fresh creature of the default breed. */
export function replay(seed: number, actions: readonly Action[], content: Content): State {
  return replayFrom(initialState(seed, defaultBreedId(content), content), actions, content);
}

/** The same fold from an arbitrary starting state. */
export function replayFrom(start: State, actions: readonly Action[], content: Content): State {
  let state = start;
  for (const action of actions) {
    state = reduce(state, action, content);
  }
  return state;
}
