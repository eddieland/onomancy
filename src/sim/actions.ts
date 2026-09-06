/**
 * The Action union. Everything that can happen to the game is one of these,
 * including the passage of time.
 *
 * `isApplicable` is the same predicate `reduce` uses to decide whether an
 * action is the identity. It is exported so policies and the CLI can avoid
 * emitting no-ops rather than discovering them afterwards.
 */
import type { Content, Intensity, TechniqueClass } from '@content/schema/index.ts';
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

/**
 * Entering names how the creature fights as well as where. The stance is the
 * class it leads with; selection falls through to what it actually knows, so
 * a creature that learned nothing fights its innate strike whatever it names
 * (design D6).
 *
 * A payload rather than a creature field: the choice is only ever consulted
 * on entry, and a memoryless policy that wanted a stance in state would have
 * to emit a `set_stance` whenever the state disagreed with it -- the same
 * information passed a worse way.
 */
export interface EnterTournamentAction {
  readonly type: 'enter_tournament';
  readonly tournament: string;
  readonly stance: TechniqueClass;
}

export interface AdvanceMonthAction {
  readonly type: 'advance_month';
}

/** What becomes of the retiring creature. Exactly one of three, never two. */
export type Legacy = 'coach' | 'offspring' | 'none';

/**
 * Retire the dead creature and seat its successor, in one action. The
 * successor is the shrine's reading of `keyword`: breed choice at succession
 * is keyword choice, because the shrine is the only door into the game.
 * `replace` names the roster slot to overwrite and belongs only to legacy
 * `coach` with a full roster.
 */
export interface SucceedAction {
  readonly type: 'succeed';
  readonly legacy: Legacy;
  /** Any string. The shrine reads it; nothing compares it against a literal. */
  readonly keyword: string;
  readonly replace?: number;
}

export type Action =
  TrainAction | RestAction | FeedAction | EnterTournamentAction | SucceedAction | AdvanceMonthAction;

/**
 * A tournament is enterable only in its month, at or above its rank, and
 * with the fee in hand. The month check is against the calendar year, so
 * every meet comes round again as long as the creature lives.
 *
 * The stance is not checked: it is a closed enum, every value of it is a way
 * to fight, and one the creature knows no technique of simply falls through
 * to what it does know. A stance never makes an entry the identity.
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
 * Succession is the one action a dead creature admits, and the only action a
 * living one refuses (ADR 0008). `replace` is meaningful for legacy `coach`
 * alone: given anywhere else it is a mistake, not a field to ignore, so it
 * makes the action inapplicable rather than being silently dropped. The
 * keyword never makes it inapplicable.
 */
function canSucceed(state: State, action: SucceedAction, content: Content): boolean {
  if (isAlive(state)) return false;
  // Every string is a keyword, so the "unknown breed" identity case is gone.
  // What remains is content with nothing for the shrine to choose from, which
  // no loadable file can be: the guard keeps `reduce` total anyway.
  if (content.breeds.length === 0) return false;

  if (action.legacy !== 'coach') return action.replace === undefined;

  if (action.replace === undefined) return state.coaches.length < content.tuning.coach.slots;
  return Number.isInteger(action.replace) && action.replace >= 0 && action.replace < state.coaches.length;
}

/**
 * False when `reduce` would return the input state untouched: the creature is
 * dead and the action is not a succession, the month's regimen or feed slot is
 * already spent, or the action names something content does not have.
 */
export function isApplicable(state: State, action: Action, content: Content): boolean {
  if (action.type === 'succeed') return canSucceed(state, action, content);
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
