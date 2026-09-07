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
 *
 * "Already happened" means to *this creature*, not on this farm. Every phase
 * here is measured from `state.arrival`, so a generation-3 creature starts its
 * rotation on the same drill the first one did. Phasing off the farm clock is
 * what made the chained control drift 17 points and cost the ratchet its climb
 * assertion (ADR 0009); with the farm's first creature arriving in month 0 the
 * two readings coincide, which is why the single-lifecycle snapshot did not
 * move when this was fixed.
 */
import type { Content, Intensity, TechniqueClass, Tournament } from '@content/schema/index.ts';
import type { Action, State } from '@sim/index.ts';
import { creatureAge, isApplicable } from '@sim/index.ts';

export interface Cadence {
  /** Length of the repeating pattern, in months. */
  readonly period: number;
  /** Phases within the period spent resting. Everything else is training. */
  readonly restPhases: readonly number[];
  /**
   * Index in content order of the one drill to train. Absent means the
   * rotation: every drill in turn, which is what the three cadence policies
   * do. Present makes the policy a focus policy, which is how the sweep asks
   * whether two keywords want to be trained differently.
   */
  readonly drill?: number;
  /**
   * The class every meet is entered in. Absent means `strike`, the innate
   * class and the one a creature that learned nothing fights in whatever it
   * names -- so `strike` is the closest thing to neutral a required payload
   * has, and it is what the reference policies use. Present makes the policy
   * a stance policy, which is how the sweep asks whether every class is live
   * (design D6, D13).
   */
  readonly stance?: TechniqueClass;
}

const TRAINING_INTENSITY: Intensity = 'normal';

/** The stance a policy enters in when its cadence names none. */
export const REFERENCE_STANCE: TechniqueClass = 'strike';

/**
 * The meet this month, if this creature has one: the first tournament in
 * content order at its own rank that `reduce` would actually accept. Policies
 * never enter below their rank -- winning down the ladder pays but does not
 * promote, and it would spend the month either way.
 */
function meetThisMonth(state: State, content: Content, stance: TechniqueClass): Tournament | undefined {
  return content.tournaments.find(
    (tournament) =>
      tournament.rank === state.creature.rank &&
      isApplicable(state, { type: 'enter_tournament', tournament: tournament.id, stance }, content),
  );
}

/**
 * Months of *this creature's* life that the ladder claimed at this rank. The
 * calendar repeats every year, so the whole years are arithmetic; only the
 * part-year tail needs walking, and it is shorter than a year.
 *
 * Counting from the creature's arrival rather than from farm month 0 is what
 * keeps the phase per creature. A creature arriving mid-year is not credited
 * with the meets its predecessors sat.
 */
function meetsBefore(state: State, content: Content): number {
  const monthsPerYear = content.tuning.calendar.monthsPerYear;
  const own = content.tournaments.filter((t) => t.rank === state.creature.rank);
  const months = new Set(own.map((t) => t.monthOfYear));

  const age = creatureAge(state);
  const wholeYears = Math.floor(age / monthsPerYear);

  let tail = 0;
  for (let month = state.arrival + wholeYears * monthsPerYear; month < state.month; month += 1) {
    if (months.has(month % monthsPerYear)) tail += 1;
  }
  return wholeYears * months.size + tail;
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
  const stance = cadence.stance ?? REFERENCE_STANCE;
  return (state: State, content: Content): Action => {
    if (state.ledger.regimen === 'none') {
      const meet = meetThisMonth(state, content, stance);
      if (meet !== undefined) return { type: 'enter_tournament', tournament: meet.id, stance };

      const phase = creatureAge(state) - meetsBefore(state, content);
      if (isRestMonth(cadence, phase)) return { type: 'rest' };
      const index = cadence.drill ?? trainingsBefore(cadence, phase) % content.drills.length;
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
