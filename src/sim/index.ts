/**
 * Public surface of the sim core. This is the only module in src/sim that
 * src/web is permitted to import (see .dependency-cruiser.cjs,
 * rule `web-no-sim-internals`). Re-export deliberately; keep it small.
 */
export { reduce } from './reduce.ts';
export { replay, replayFrom } from './replay.ts';
export { isApplicable } from './actions.ts';
export {
  STATE_VERSION,
  creatureAge,
  defaultBreedId,
  initialState,
  isAlive,
  newborn,
  startingRank,
  statTotal,
} from './state.ts';
// The ratchet's derived numbers. Exported so a disposition policy and the CLI
// read the same coach bonus the trainer does, rather than reimplementing it.
export { coachBonus, contribution, contributionTotal } from './systems/coaching.ts';
export { offspringStats } from './systems/combine.ts';
export { resolveBattle } from './systems/battle.ts';
export { runTournament } from './systems/tournament.ts';

// The ladder is content, re-exported here so a caller that already has the
// sim does not need a second import to order two ranks.
export { RANK_IDS, nextRank, rankIndex } from '@content/schema/index.ts';
export type { RankId } from '@content/schema/index.ts';

export type {
  Action,
  AdvanceMonthAction,
  EnterTournamentAction,
  FeedAction,
  Legacy,
  RestAction,
  SucceedAction,
  TrainAction,
} from './actions.ts';
export type { Coach, Creature, Ledger, Regimen, State, Stats, TournamentResult } from './state.ts';
export type { RngState } from './rng.ts';
export type { BattleOutcome, BattleWinner, Combatant } from './systems/battle.ts';

// Types only: nothing emits or consumes a battle event yet.
export type {
  BattleEvent,
  BattleLog,
  BattleSide,
  FatigueEvent,
  ImpactEvent,
  ImpactOutcome,
  ReactionEvent,
  ReactionOutcome,
  WindUpEvent,
} from './systems/battle.ts';
