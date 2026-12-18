/**
 * replay(seed, keyword, actions) -> state. Folds reduce over an action log.
 * Must be bit-identical run to run.
 *
 * There is no cleverness here on purpose: replay is `reduce` and nothing
 * else, so anything that breaks determinism breaks a normal run too.
 */
import type { Content } from '@content/schema/index.ts'

import type { Action } from './actions.ts'
import { reduce } from './reduce.ts'
import type { State } from './state.ts'
import { initialState } from './state.ts'

/**
 * Folds an action log from the creature `keyword` reads to. Two inputs, two
 * jobs: the keyword decides who the first creature is and the seed decides
 * how its dice fall. Later creatures name their own keywords in the log.
 */
export function replay(seed: number, keyword: string, actions: readonly Action[], content: Content): State {
    return replayFrom(initialState(seed, keyword, content), actions, content)
}

/** The same fold from an arbitrary starting state. */
export function replayFrom(start: State, actions: readonly Action[], content: Content): State {
    let state = start
    for (const action of actions) {
        state = reduce(state, action, content)
    }
    return state
}
