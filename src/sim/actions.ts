/**
 * The Action union. Everything that can happen to the game is one of these,
 * including the passage of time.
 *
 * `isApplicable` is the same predicate `reduce` uses to decide whether an
 * action is the identity. It is exported so policies and the CLI can avoid
 * emitting no-ops rather than discovering them afterwards.
 */
import type { Content, Intensity } from '@content/schema/index.ts';
import type { State } from './state.ts';
import { findDrill, findFood, isAlive } from './state.ts';

export interface TrainAction {
  readonly type: 'train';
  readonly drill: string;
  readonly intensity: Intensity;
}

export interface RestAction {
  readonly type: 'rest';
}

export interface FeedAction {
  readonly type: 'feed';
  readonly food: string;
}

export interface AdvanceMonthAction {
  readonly type: 'advance_month';
}

export type Action = TrainAction | RestAction | FeedAction | AdvanceMonthAction;

/**
 * False when `reduce` would return the input state untouched: the creature is
 * dead, the month's regimen or feed slot is already spent, or the action names
 * something content does not have.
 */
export function isApplicable(state: State, action: Action, content: Content): boolean {
  if (!isAlive(state)) return false;

  switch (action.type) {
    case 'train':
      return state.ledger.regimen === 'none' && findDrill(content, action.drill) !== undefined;
    case 'rest':
      return state.ledger.regimen === 'none';
    case 'feed':
      return !state.ledger.fed && findFood(content, action.food) !== undefined;
    case 'advance_month':
      return true;
  }
}
