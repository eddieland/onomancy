/**
 * Combine a retiring creature with a shrine newborn to produce offspring. The
 * other half of the prestige ratchet.
 *
 * The offspring starts at its own breed's base stats plus `combine.inheritance`
 * of the parent's *surplus* -- what the parent trained above its own breed's
 * base. Measuring the surplus against the parent's base is what lets a
 * cross-breed offspring inherit work rather than pedigree.
 *
 * Along a chain of offspring the surplus obeys `s_n = f * s_{n-1} + G`, one
 * lifetime of training `G` per generation, so it converges to `G / (1 - f)`
 * exactly when `f < 1`. Content validation rejects `f >= scale`; the stat cap
 * is a second, independent bound, and the harness's cap-hit assertion exists
 * to prove the first one did the work.
 */
import type { Breed, StatId, Tuning } from '@content/schema/index.ts';
import { STAT_IDS } from '@content/schema/index.ts';
import { clamp, idiv } from '../math.ts';
import type { Stats } from '../state.ts';

/**
 * The stats an offspring of `parent` arrives with. No RNG draw: inheritance
 * is exact, so a succession is replayable without touching the stream.
 */
export function offspringStats(
  parent: Stats,
  parentBreed: Breed,
  breed: Breed,
  tuning: Tuning,
): Stats {
  const { inheritance } = tuning.combine;
  const stats: Record<StatId, number> = {} as Record<StatId, number>;

  for (const stat of STAT_IDS) {
    const surplus = parent[stat] - parentBreed.baseStats[stat];
    const inherited = surplus > 0 ? idiv(surplus * inheritance, tuning.scale) : 0;
    stats[stat] = clamp(breed.baseStats[stat] + inherited, 0, tuning.stats.cap);
  }

  return stats;
}
