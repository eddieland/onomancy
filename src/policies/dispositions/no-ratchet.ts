/**
 * The control. Retires with nothing kept, so every creature starts from its
 * breed's base stats and the generation index is the only thing that moved.
 *
 * The chained harness asserts this one is flat. A drifting control means
 * something other than the ratchet changes outcomes across generations -- a
 * calendar phase shift, say, the day lifetimes stop dividing the year -- and
 * every other chained assertion is confounded until it is explained.
 */
import type { Content } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { defaultBreedId } from '@sim/index.ts';

export function noRatchet(_state: State, content: Content): Action {
  return { type: 'succeed', legacy: 'none', breed: defaultBreedId(content) };
}
