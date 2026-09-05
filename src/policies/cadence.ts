/**
 * The shared skeleton of every policy in this directory: a fixed train/rest
 * cadence, one feed, one month, repeat.
 *
 * Cadences are policy definitions, not balance constants, so the numbers live
 * here as literals rather than in `tuning.json` (design.md D7).
 *
 * Drills are chosen by how many training months have already happened, not by
 * the month number. Indexing by month would alias: `train-heavy` rests every
 * fourth month, so `month % 4` would hand it the same three drills forever and
 * never the fourth.
 */
import type { Content, Intensity } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';

export interface Cadence {
  /** Length of the repeating pattern, in months. */
  readonly period: number;
  /** Phases within the period spent resting. Everything else is training. */
  readonly restPhases: readonly number[];
}

const TRAINING_INTENSITY: Intensity = 'normal';

function isRestMonth(cadence: Cadence, month: number): boolean {
  return cadence.restPhases.includes(month % cadence.period);
}

/** How many training months happened strictly before `month`. */
function trainingsBefore(cadence: Cadence, month: number): number {
  const perPeriod = cadence.period - cadence.restPhases.length;
  const completed = Math.floor(month / cadence.period);
  let withinCurrent = 0;
  for (let phase = 0; phase < month % cadence.period; phase += 1) {
    if (!cadence.restPhases.includes(phase)) withinCurrent += 1;
  }
  return completed * perPeriod + withinCurrent;
}

/**
 * Builds a policy: spend the regimen slot, then the feed slot, then end the
 * month. The state's own ledger says which of the three is next, so a policy
 * needs no memory and never emits an action `reduce` would ignore.
 */
export function cadencePolicy(cadence: Cadence) {
  return (state: State, content: Content): Action => {
    if (state.ledger.regimen === 'none') {
      if (isRestMonth(cadence, state.month)) return { type: 'rest' };
      const index = trainingsBefore(cadence, state.month) % content.drills.length;
      const drill = content.drills[index];
      // Content guarantees at least one drill; resting is the honest fallback.
      if (drill === undefined) return { type: 'rest' };
      return { type: 'train', drill: drill.id, intensity: TRAINING_INTENSITY };
    }

    if (!state.ledger.fed) {
      const food = content.foods[0];
      if (food !== undefined) return { type: 'feed', food: food.id };
    }

    return { type: 'advance_month' };
  };
}
