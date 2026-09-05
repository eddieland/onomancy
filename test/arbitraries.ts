/**
 * fast-check generators shared by the property tests. Actions are drawn from
 * the ids the committed content actually has, so a generated sequence
 * exercises the systems rather than the unknown-id branch.
 */
import fc from 'fast-check';
import type { Content } from '@content/schema/index';
import { INTENSITIES } from '@content/schema/index';
import type { Action, State, SucceedAction } from '@sim/index';
import { defaultBreedId, initialState, reduce } from '@sim/index';
import { balanced } from '@policies/index';

/**
 * `succeed` over the ids content has, the three legacies, and small
 * replacement indices. `replace` is drawn as "absent or a small integer"
 * rather than as a nullable field: `exactOptionalPropertyTypes` means an
 * explicit `undefined` is not the same thing as an omitted key, and the
 * reducer distinguishes them.
 */
function succeedArbitrary(content: Content): fc.Arbitrary<SucceedAction> {
  const breedIds = content.breeds.map((breed) => breed.id);
  const slots = content.tuning.coach.slots;
  return fc
    .record({
      legacy: fc.constantFrom('coach' as const, 'offspring' as const, 'none' as const),
      breed: fc.constantFrom(...breedIds),
      replace: fc.option(fc.integer({ min: 0, max: slots }), { nil: undefined }),
    })
    .map(({ legacy, breed, replace }): SucceedAction =>
      replace === undefined
        ? { type: 'succeed', legacy, breed }
        : { type: 'succeed', legacy, breed, replace },
    );
}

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
    succeedArbitrary(content),
    fc.constant({ type: 'advance_month' as const }),
  );
}

export function actionSequenceArbitrary(content: Content): fc.Arbitrary<Action[]> {
  return fc.array(actionArbitrary(content), { minLength: 1, maxLength: 200 });
}

/** Seeds fast-check draws from. Kept small and integral; the RNG is seeded, not random. */
export const seedArbitrary = fc.integer({ min: -100_000, max: 100_000 });

/**
 * A farm at its creature's death, optionally after a succession or two.
 *
 * Random sequences never reach one on their own: a fresh creature needs
 * hundreds of actions to die and the action arbitrary emits at most 200. The
 * properties that have to see a succession start here and append a random
 * suffix instead.
 */
export function deadFarmArbitrary(content: Content): fc.Arbitrary<State> {
  return fc
    .tuple(
      seedArbitrary,
      fc.integer({ min: 0, max: 2 }),
      fc.constantFrom('coach' as const, 'offspring' as const, 'none' as const),
    )
    .map(([seed, successions, legacy]) => {
      let state = initialState(seed, defaultBreedId(content), content);
      for (let done = 0; ; done += 1) {
        while (state.creature.lifespan > 0) {
          state = reduce(state, balanced(state, content), content);
        }
        if (done >= successions) return state;
        const full = legacy === 'coach' && state.coaches.length >= content.tuning.coach.slots;
        state = reduce(
          state,
          full
            ? { type: 'succeed', legacy: 'coach', breed: state.creature.breed, replace: 0 }
            : { type: 'succeed', legacy, breed: state.creature.breed },
          content,
        );
      }
    });
}
