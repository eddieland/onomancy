/**
 * Scripted players for the balance harness and the CLI. A policy is a pure
 * function from state to the next action; it never reads the RNG and never
 * remembers anything the state does not already say.
 */
import type { Content } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { balanced } from './balanced.ts';
import { restHeavy } from './rest-heavy.ts';
import { trainHeavy } from './train-heavy.ts';

export type Policy = (state: State, content: Content) => Action;

/** Insertion order is the order the harness reports and the CLI lists. */
export const policies = {
  balanced,
  'rest-heavy': restHeavy,
  'train-heavy': trainHeavy,
} as const satisfies Record<string, Policy>;

export type PolicyName = keyof typeof policies;

export const policyNames = Object.keys(policies) as readonly PolicyName[];

export function isPolicyName(name: string): name is PolicyName {
  return Object.hasOwn(policies, name);
}

export { balanced, restHeavy, trainHeavy };
