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
  defaultBreedId,
  initialState,
  isAlive,
  statTotal,
} from './state.ts';

export type {
  Action,
  AdvanceMonthAction,
  FeedAction,
  RestAction,
  TrainAction,
} from './actions.ts';
export type { Creature, Ledger, Regimen, State, Stats } from './state.ts';
export type { RngState } from './rng.ts';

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
