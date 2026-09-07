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
  initialState,
  isAlive,
  newborn,
  startingRank,
  statTotal,
} from './state.ts';
// The shrine. The frozen digest and the content-driven reading are both here
// so the harness, the CLI, and the tests read the same function the reducer
// does rather than reimplementing it.
export { LANE_MAX, SHRINE_VERSION, keywordDigest } from './hash.ts';
export { consultShrine, laneCount, lanes, readOrigin } from './systems/shrine.ts';
// The ratchet's derived numbers. Exported so a disposition policy and the CLI
// read the same coach bonus the trainer does, rather than reimplementing it.
export { coachBonus, contribution, contributionTotal } from './systems/coaching.ts';
export { offspringStats } from './systems/combine.ts';
export { narrateBattle, resolveBattle } from './systems/battle.ts';
export { narrateTournament, runTournament } from './systems/tournament.ts';
// Techniques: what a creature knows, what training taught it, and what comes
// out in the ring. Exported so the harness, the CLI, and the tests read the
// same three rules the reducer and the resolver do.
export { innateTechniques, learnTechniques, selectTechnique } from './systems/techniques.ts';

// The ladder and the technique classes are content, re-exported here so a
// caller that already has the sim does not need a second import to order two
// ranks or to name a stance.
export { RANK_IDS, TECHNIQUE_CLASSES, nextRank, rankIndex } from '@content/schema/index.ts';
export type { RankId, Technique, TechniqueClass } from '@content/schema/index.ts';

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
export type { Coach, Creature, Ledger, Origin, Regimen, State, Stats, TournamentResult } from './state.ts';
export type { Digest } from './hash.ts';
export type { RngState } from './rng.ts';
export type { BattleNarration, BattleOutcome, BattleWinner, Combatant } from './systems/battle.ts';

// The log. `narrateBattle` and `narrateTournament` above are its only
// producers; no field of `State` holds one (ADR 0011).
export type {
  BattleEvent,
  BattleLog,
  BattleSide,
  BattleSink,
  FatigueEvent,
  ImpactEvent,
  ImpactOutcome,
  ReactionEvent,
  ReactionOutcome,
  WindUpEvent,
} from './systems/battle.ts';
