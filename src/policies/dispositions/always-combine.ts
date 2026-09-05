/**
 * Combines every time: each creature is the offspring of the last, and the
 * surplus converges to one lifetime of training over `1 - inheritance`.
 *
 * Never seats a coach, so its curve is inheritance alone.
 */
import type { Content } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { defaultBreedId } from '@sim/index.ts';

export function alwaysCombine(_state: State, content: Content): Action {
  return { type: 'succeed', legacy: 'offspring', breed: defaultBreedId(content) };
}
