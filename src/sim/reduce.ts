/**
 * reduce(state, action) -> state. The only entry point that mutates game
 * state. Pure, total, and content-driven.
 *
 * Total means it never throws. An action that is not applicable -- the
 * creature is dead, the month's slot is spent, the id is unknown -- returns
 * the input state by reference, so a caller can detect a no-op with `===`
 * and a replay of a nonsense log still terminates (ADR 0002).
 */
import type { Content } from '@content/schema/index.ts';
import type { Action, EnterTournamentAction, FeedAction, TrainAction } from './actions.ts';
import { isApplicable } from './actions.ts';
import type { State } from './state.ts';
import { findBreed, findDrill, findFood, findTournament } from './state.ts';
import { applyAging } from './systems/aging.ts';
import { applyFeed, applyPassiveStep, applyRest, applyTrainingCost } from './systems/fatigue.ts';
import { runTournament } from './systems/tournament.ts';
import { trainStats } from './systems/training.ts';

function train(state: State, action: TrainAction, content: Content): State {
  const breed = findBreed(content, state.creature.breed);
  const drill = findDrill(content, action.drill);
  if (breed === undefined || drill === undefined) return state;

  const { tuning } = content;
  const outcome = trainStats(state.creature, breed, drill, action.intensity, tuning, state.rng);
  const worked = applyTrainingCost({ ...state.creature, stats: outcome.stats }, drill, action.intensity, tuning);

  return {
    ...state,
    rng: outcome.rng,
    creature: worked,
    ledger: { ...state.ledger, regimen: 'train' },
  };
}

function rest(state: State, content: Content): State {
  return {
    ...state,
    creature: applyRest(state.creature, content.tuning),
    ledger: { ...state.ledger, regimen: 'rest' },
  };
}

function feed(state: State, action: FeedAction, content: Content): State {
  const food = findFood(content, action.food);
  if (food === undefined) return state;

  return {
    ...state,
    creature: applyFeed(state.creature, food, content.tuning),
    ledger: { ...state.ledger, fed: true },
  };
}

function enterTournament(state: State, action: EnterTournamentAction, content: Content): State {
  const tournament = findTournament(content, action.tournament);
  if (tournament === undefined) return state;
  return runTournament(state, tournament, content);
}

/**
 * The month boundary, in the order the spec fixes: meters drift, then the
 * month is charged against lifespan, then the calendar and the ledger turn
 * over. The order matters -- mistreatment is judged on the drifted meters.
 */
function advanceMonth(state: State, content: Content): State {
  const { tuning } = content;
  const drifted = applyPassiveStep(state.creature, tuning);
  const aged = applyAging(drifted, tuning);

  return {
    ...state,
    month: state.month + 1,
    creature: aged,
    ledger: { regimen: 'none', fed: false, tournament: null },
  };
}

export function reduce(state: State, action: Action, content: Content): State {
  if (!isApplicable(state, action, content)) return state;

  switch (action.type) {
    case 'train':
      return train(state, action, content);
    case 'rest':
      return rest(state, content);
    case 'feed':
      return feed(state, action, content);
    case 'enter_tournament':
      return enterTournament(state, action, content);
    case 'advance_month':
      return advanceMonth(state, content);
  }
}
