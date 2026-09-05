/**
 * One lifecycle, start to death, under one policy. The unit of work behind
 * every number in the snapshot.
 */
import type { Content } from '@content/schema/index.ts';
import type { Policy } from '@policies/index.ts';
import type { State } from '@sim/index.ts';
import { defaultBreedId, initialState, reduce, statTotal } from '@sim/index.ts';

export interface RunResult {
  /** Months the creature lived. */
  readonly lifetimeMonths: number;
  /** Sum of the six stats at death. */
  readonly finalStatTotal: number;
}

/**
 * A policy that stops making progress would otherwise spin forever. The
 * reducer is the identity on inapplicable actions, so "the state did not
 * change" is the exact condition, and it is a bug in the policy, not a
 * balance result.
 */
function assertProgress(before: State, after: State, policyName: string): void {
  if (before === after) {
    throw new Error(
      `harness: policy '${policyName}' emitted an action with no effect at month ${String(before.month)}`,
    );
  }
}

/** Drives `policy` from a newborn of the default breed until lifespan hits 0. */
export function runLifecycle(
  policy: Policy,
  seed: number,
  content: Content,
  policyName = 'anonymous',
): RunResult {
  let state = initialState(seed, defaultBreedId(content), content);

  while (state.creature.lifespan > 0) {
    const next = reduce(state, policy(state, content), content);
    assertProgress(state, next, policyName);
    state = next;
  }

  return {
    lifetimeMonths: state.month,
    finalStatTotal: statTotal(state.creature.stats),
  };
}
