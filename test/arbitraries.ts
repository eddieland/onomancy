/**
 * fast-check generators shared by the property tests. Actions are drawn from
 * the ids the committed content actually has, so a generated sequence
 * exercises the systems rather than the unknown-id branch.
 */
import fc from 'fast-check';
import type { Content } from '@content/schema/index';
import { INTENSITIES } from '@content/schema/index';
import type { Action } from '@sim/index';

export function actionArbitrary(content: Content): fc.Arbitrary<Action> {
  const drillIds = content.drills.map((drill) => drill.id);
  const foodIds = content.foods.map((food) => food.id);
  const tournamentIds = content.tournaments.map((tournament) => tournament.id);

  return fc.oneof(
    fc.record({
      type: fc.constant('train' as const),
      drill: fc.constantFrom(...drillIds),
      intensity: fc.constantFrom(...INTENSITIES),
    }),
    fc.constant({ type: 'rest' as const }),
    fc.record({ type: fc.constant('feed' as const), food: fc.constantFrom(...foodIds) }),
    fc.record({
      type: fc.constant('enter_tournament' as const),
      tournament: fc.constantFrom(...tournamentIds),
    }),
    fc.constant({ type: 'advance_month' as const }),
  );
}

export function actionSequenceArbitrary(content: Content): fc.Arbitrary<Action[]> {
  return fc.array(actionArbitrary(content), { minLength: 1, maxLength: 200 });
}

/** Seeds fast-check draws from. Kept small and integral; the RNG is seeded, not random. */
export const seedArbitrary = fc.integer({ min: -100_000, max: 100_000 });
