/**
 * Deterministic battle resolver. Same state, same RNG, same result.
 *
 * Six stats, one job each: `might` deals damage, `guard` subtracts it,
 * `pace` buys actions, `wit` lands them, `poise` dodges them, and `grit` is
 * how much you can take. The resolver returns a winner and the RNG state it
 * left behind, and nothing else -- no log, no report, no narrative.
 *
 * Two rules hold the determinism up. Effective stats are computed once
 * before the first action, so a battle is a pure function of the two stat
 * blocks it started from. And an action is exactly one draw, so the RNG
 * advances by the action count and by nothing else.
 *
 * The vocabulary below the resolver is fixed but unused: a battle is a
 * sequence of semantic beats, not a sequence of frames. A renderer decides
 * how long a `wind_up` takes to draw; the sim only says that one happened,
 * to whom, and with what. Keep it that way -- the moment a duration or a
 * position lands in this file, replay stops being renderer-independent
 * (ADR 0001).
 */
import type { StatId, Tuning } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import { clamp, idiv } from '../math.ts';
import type { RngState } from '../rng.ts';
import { nextInt } from '../rng.ts';
import type { Stats } from '../state.ts';

/** One corner of the ring: a stat block and how tired it arrived. */
export interface Combatant {
  readonly stats: Stats;
  readonly fatigue: number;
}

/** Which corner won. Nothing else about the battle is reported. */
export type BattleWinner = 'challenger' | 'opponent';

export interface BattleOutcome {
  readonly winner: BattleWinner;
  /** The RNG state after exactly one draw per action taken. */
  readonly rng: RngState;
}

/**
 * The stats a side actually fights with: its own, penalised across the board
 * once fatigue reaches the ring's threshold. The gym has its own threshold
 * and its own multiplier; these two tune apart.
 */
export function effectiveStats(side: Combatant, tuning: Tuning): Stats {
  const { fatiguePenalty } = tuning.battle;
  if (side.fatigue < fatiguePenalty.threshold) return side.stats;

  const worn: Record<StatId, number> = { ...side.stats };
  for (const stat of STAT_IDS) {
    worn[stat] = idiv(side.stats[stat] * fatiguePenalty.multiplier, tuning.scale);
  }
  return worn;
}

/** Hit points: a flat base plus grit, weighted. */
export function hitPoints(stats: Stats, tuning: Tuning): number {
  return tuning.battle.hp.base + idiv(stats.grit * tuning.battle.hp.perGrit, tuning.scale);
}

/**
 * Damage one hit deals. Linear in might, reduced by the defender's guard,
 * with a floor: a guard wall is beaten slowly, never not at all.
 */
export function damageAgainst(attacker: Stats, defender: Stats, tuning: Tuning): number {
  const { damage } = tuning.battle;
  const weighted = attacker.might * damage.mightWeight - defender.guard * damage.guardWeight;
  if (weighted <= 0) return damage.min;
  return Math.max(damage.min, idiv(weighted, tuning.scale));
}

/** Chance to hit, in scale units: wit over the defender's poise, clamped. */
export function hitChance(attacker: Stats, defender: Stats, tuning: Tuning): number {
  const { hit } = tuning.battle;
  const lead = attacker.wit - defender.poise;
  return clamp(hit.base + lead * hit.perPointLead, hit.min, hit.max);
}

/**
 * A side as the loop sees it: everything derived up front, and the two
 * counters that move. `tempo` fills at `pace` per tick; `hp` runs down.
 */
interface Fighter {
  readonly pace: number;
  readonly damage: number;
  readonly chance: number;
  readonly maxHp: number;
  hp: number;
  tempo: number;
}

function fighterFor(own: Stats, foe: Stats, tuning: Tuning): Fighter {
  const maxHp = hitPoints(own, tuning);
  return {
    pace: own.pace,
    damage: damageAgainst(own, foe, tuning),
    chance: hitChance(own, foe, tuning),
    maxHp,
    hp: maxHp,
    tempo: 0,
  };
}

/**
 * Ticks until this side is ready to act. Ticks on which nobody acts have no
 * observable effect, so the loop jumps straight to the next one that does.
 * A side with no pace is never ready; the stall rule covers it.
 */
function ticksUntilReady(fighter: Fighter, threshold: number): number {
  if (fighter.tempo >= threshold) return 0;
  if (fighter.pace <= 0) return Number.POSITIVE_INFINITY;
  return idiv(threshold - fighter.tempo + fighter.pace - 1, fighter.pace);
}

/** One attack: who swings, who wears it, and whose win it would be. */
type Attack = readonly [Fighter, Fighter, BattleWinner];

/**
 * Who acts on this tick, in order. Both ready is the interesting case: the
 * faster side swings first, and the challenger takes an exact tie. Each side
 * acts at most once per tick however far past the threshold its tempo ran.
 */
function attacksThisTick(
  challenger: Fighter,
  opponent: Fighter,
  threshold: number,
): readonly Attack[] {
  const byChallenger: Attack = [challenger, opponent, 'challenger'];
  const byOpponent: Attack = [opponent, challenger, 'opponent'];
  const challengerReady = challenger.tempo >= threshold;
  const opponentReady = opponent.tempo >= threshold;

  if (challengerReady && opponentReady) {
    return opponent.pace > challenger.pace ? [byOpponent, byChallenger] : [byChallenger, byOpponent];
  }
  if (challengerReady) return [byChallenger];
  if (opponentReady) return [byOpponent];
  return [];
}

/** Cross-multiplied hit-point fractions. An exact tie goes to the house. */
function winnerOnPoints(challenger: Fighter, opponent: Fighter): BattleWinner {
  return challenger.hp * opponent.maxHp > opponent.hp * challenger.maxHp ? 'challenger' : 'opponent';
}

/**
 * One battle, start to finish. Pure in its four arguments: two stat blocks,
 * the tuning, and the RNG state. Reads nothing else and writes nothing.
 */
export function resolveBattle(
  challenger: Combatant,
  opponent: Combatant,
  tuning: Tuning,
  rng: RngState,
): BattleOutcome {
  const { battle } = tuning;
  const threshold = battle.tempo.threshold;
  const ours = effectiveStats(challenger, tuning);
  const theirs = effectiveStats(opponent, tuning);

  const mine = fighterFor(ours, theirs, tuning);
  const yours = fighterFor(theirs, ours, tuning);

  let winner: BattleWinner | null = null;
  let actions = 0;
  let state = rng;

  while (winner === null && actions < battle.maxActions) {
    const skip = Math.min(ticksUntilReady(mine, threshold), ticksUntilReady(yours, threshold));
    if (!Number.isFinite(skip)) break;
    mine.tempo += skip * mine.pace;
    yours.tempo += skip * yours.pace;

    const attacks = attacksThisTick(mine, yours, threshold);
    if (attacks.length === 0) break;

    for (const [attacker, defender, side] of attacks) {
      if (winner !== null || actions >= battle.maxActions) break;
      attacker.tempo -= threshold;

      const [draw, next] = nextInt(state, 0, tuning.scale - 1);
      state = next;
      actions += 1;

      if (draw < attacker.chance) {
        defender.hp -= attacker.damage;
        if (defender.hp <= 0) winner = side;
      }
    }
  }

  return { winner: winner ?? winnerOnPoints(mine, yours), rng: state };
}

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
