/**
 * Monthly regimen: stat gains. Stats never exceed the cap in tuning.
 *
 * The gain for one stat is
 *
 *   floor(gain x intensity x affinity x penalty x jitter / scale^4)
 *
 * with the four multipliers in `tuning.scale` units. `jitter` is drawn once
 * per action, not once per stat, so a lucky month is lucky across the board
 * and the RNG advances exactly one step per `train`.
 */
import type { Breed, Drill, Intensity, StatId, Tuning } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import { clamp, idiv } from '../math.ts';
import type { RngState } from '../rng.ts';
import { nextInt } from '../rng.ts';
import type { Creature, Stats } from '../state.ts';

export interface TrainingOutcome {
  readonly stats: Stats;
  readonly rng: RngState;
}

/**
 * `trainingPenaltyMultiplier` once fatigue reaches its threshold, a full
 * `scale` (no change) below it. Training tired is training badly.
 */
export function fatiguePenalty(fatigue: number, tuning: Tuning): number {
  return fatigue >= tuning.fatigue.trainingPenaltyThreshold
    ? tuning.fatigue.trainingPenaltyMultiplier
    : tuning.scale;
}

/** The stats after one drill, and the RNG state left behind by its one draw. */
export function trainStats(
  creature: Creature,
  breed: Breed,
  drill: Drill,
  intensity: Intensity,
  tuning: Tuning,
  rng: RngState,
): TrainingOutcome {
  const { scale } = tuning;
  const [jitter, nextRng] = nextInt(rng, scale - tuning.training.jitter, scale + tuning.training.jitter);

  const gainMultiplier = tuning.intensity[intensity].gain;
  const penalty = fatiguePenalty(creature.fatigue, tuning);
  const denominator = scale * scale * scale * scale;

  const stats: Record<StatId, number> = { ...creature.stats };
  for (const stat of STAT_IDS) {
    const base = drill.gains[stat];
    if (base === 0) continue;
    const numerator = base * gainMultiplier * breed.affinity[stat] * penalty * jitter;
    stats[stat] = clamp(creature.stats[stat] + idiv(numerator, denominator), 0, tuning.stats.cap);
  }

  return { stats, rng: nextRng };
}
