/**
 * Seats one coach, then combines forever. The mixed disposition.
 *
 * One coach rather than a full roster: with equal profiles and a binding
 * `coach.totalCap`, the second slot adds nothing, and a flat generation
 * inside the first six is what the ratchet-climbs assertion forbids. The
 * two-slot roster is exercised by `always-coach` instead.
 */
import type { Content } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { defaultBreedId } from '@sim/index.ts';

export function coachThenCombine(state: State, content: Content): Action {
  const breed = defaultBreedId(content);
  if (state.coaches.length === 0) return { type: 'succeed', legacy: 'coach', breed };
  return { type: 'succeed', legacy: 'offspring', breed };
}
