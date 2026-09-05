/**
 * The Action union. Everything that can happen to the game is one of these,
 * including the passage of time.
 *
 * `isApplicable` is the same predicate `reduce` uses to decide whether an
 * action is the identity. It is exported so policies and the CLI can avoid
 * emitting no-ops rather than discovering them afterwards.
 */
import type { Content, Intensity } from '@content/schema/index.ts';
import { rankIndex } from '@content/schema/index.ts';
import type { State } from './state.ts';
import { findDrill, findFood, findTournament, isAlive } from './state.ts';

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

export interface EnterTournamentAction {
  readonly type: 'enter_tournament';
  readonly tournament: string;
}

export interface AdvanceMonthAction {
  readonly type: 'advance_month';
}

export type Action =
  | TrainAction
  | RestAction
  | FeedAction
  | EnterTournamentAction
  | AdvanceMonthAction;

/**
 * A tournament is enterable only in its month, at or above its rank, and
 * with the fee in hand. The month check is against the calendar year, so
 * every meet comes round again as long as the creature lives.
 */
function canEnter(state: State, tournamentId: string, content: Content): boolean {
  if (state.ledger.regimen !== 'none') return false;

  const tournament = findTournament(content, tournamentId);
  if (tournament === undefined) return false;

  const monthOfYear = state.month % content.tuning.calendar.monthsPerYear;
  return (
    monthOfYear === tournament.monthOfYear &&
    rankIndex(state.creature.rank) >= rankIndex(tournament.rank) &&
    state.money >= tournament.entryFee
  );
}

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
    case 'enter_tournament':
      return canEnter(state, action.tournament, content);
    case 'advance_month':
      return true;
  }
}
