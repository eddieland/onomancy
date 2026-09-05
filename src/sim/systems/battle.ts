/**
 * Deterministic battle resolver. Same state, same RNG, same result.
 *
 * Nothing is implemented yet. What is fixed here is the vocabulary: a battle
 * is a sequence of semantic beats, not a sequence of frames. A renderer
 * decides how long a `wind_up` takes to draw; the sim only says that one
 * happened, to whom, and with what. Keep it that way -- the moment a duration
 * or a position lands in this file, replay stops being renderer-independent
 * (ADR 0001).
 */

/** Whose action a beat describes. Battles in this game are always two-sided. */
export type BattleSide = 'self' | 'opponent';

/** How an attempted technique landed. */
export type ImpactOutcome = 'clean' | 'glancing' | 'blocked' | 'evaded';

/** How the receiving side answered it. */
export type ReactionOutcome = 'staggered' | 'held' | 'countered';

export interface WindUpEvent {
  readonly beat: 'wind_up';
  readonly side: BattleSide;
  readonly technique: string;
}

export interface ImpactEvent {
  readonly beat: 'impact';
  readonly side: BattleSide;
  readonly technique: string;
  readonly outcome: ImpactOutcome;
  /** Unitless severity in tuning scale units. Not pixels, not seconds. */
  readonly magnitude: number;
}

export interface ReactionEvent {
  readonly beat: 'reaction';
  readonly side: BattleSide;
  readonly outcome: ReactionOutcome;
  readonly magnitude: number;
}

export interface FatigueEvent {
  readonly beat: 'fatigue';
  readonly side: BattleSide;
  readonly magnitude: number;
}

export type BattleEvent = WindUpEvent | ImpactEvent | ReactionEvent | FatigueEvent;

export interface BattleLog {
  readonly version: number;
  readonly events: readonly BattleEvent[];
}
