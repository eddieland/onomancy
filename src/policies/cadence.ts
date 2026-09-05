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
 *
 * A tournament month is not a cadence month. Competing spends the regimen
 * slot, so the cadence is run over the months the ladder leaves alone --
 * otherwise a meet would silently eat a rest and the two policies would stop
 * differing only in cadence.
 */
import type { Content, Intensity, Tournament } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { isApplicable } from '@sim/index.ts';

export interface Cadence {
  /** Length of the repeating pattern, in months. */
  readonly period: number;
  /** Phases within the period spent resting. Everything else is training. */
  readonly restPhases: readonly number[];
}

const TRAINING_INTENSITY: Intensity = 'normal';

/**
 * The meet this month, if this creature has one: the first tournament in
 * content order at its own rank that `reduce` would actually accept. Policies
 * never enter below their rank -- winning down the ladder pays but does not
 * promote, and it would spend the month either way.
 */
function meetThisMonth(state: State, content: Content): Tournament | undefined {
  return content.tournaments.find(
    (tournament) =>
      tournament.rank === state.creature.rank &&
      isApplicable(state, { type: 'enter_tournament', tournament: tournament.id }, content),
  );
}

/**
 * Months before `month` that the ladder claimed at this rank. The calendar
 * repeats every year, so this is arithmetic rather than a replay: whole years
 * times the meets in a year, plus the meets already past this year.
 */
function meetsBefore(state: State, content: Content): number {
  const monthsPerYear = content.tuning.calendar.monthsPerYear;
  const own = content.tournaments.filter((t) => t.rank === state.creature.rank);
  const years = Math.floor(state.month / monthsPerYear);
  const soFarThisYear = own.filter((t) => t.monthOfYear < state.month % monthsPerYear).length;
  return years * own.length + soFarThisYear;
}

function isRestMonth(cadence: Cadence, phase: number): boolean {
  return cadence.restPhases.includes(phase % cadence.period);
}

/** How many training months happened strictly before cadence position `phase`. */
function trainingsBefore(cadence: Cadence, phase: number): number {
  const perPeriod = cadence.period - cadence.restPhases.length;
  const completed = Math.floor(phase / cadence.period);
  let withinCurrent = 0;
  for (let step = 0; step < phase % cadence.period; step += 1) {
    if (!cadence.restPhases.includes(step)) withinCurrent += 1;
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
      const meet = meetThisMonth(state, content);
      if (meet !== undefined) return { type: 'enter_tournament', tournament: meet.id };

      const phase = state.month - meetsBefore(state, content);
      if (isRestMonth(cadence, phase)) return { type: 'rest' };
      const index = trainingsBefore(cadence, phase) % content.drills.length;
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
