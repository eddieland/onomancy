/**
 * The design assertions. These are the questions the harness exists to
 * answer, and a failure here is a balance bug, not a test bug.
 */
import { cliffsDelta, summarize } from './stats.ts';
import {
  RANK_A_REACH_MAX,
  RANK_A_REACH_MIN,
  RATCHET_CAP_HIT_MAX,
  RATCHET_CEILING_SHARE,
  RATCHET_DECAY_HALF,
  RATCHET_EFFECT_SIZE,
  RATCHET_GENERATIONS,
  RATCHET_MIN_LEAD,
  RATCHET_SLACK,
  TRADE_OFF_EFFECT_SIZE,
} from './targets.ts';

/** Thousandths, the unit every share and effect size in the snapshot is in. */
const MILLI = 1000;

export interface AssertionResult {
  readonly id: string;
  readonly passed: boolean;
  /** The measured value, in the same units as `threshold`. */
  readonly observed: number;
  readonly threshold: number;
}

export interface TradeOffInput {
  /** Cliff's delta of train-heavy lifetimes against rest-heavy lifetimes. */
  readonly lifetimeDelta: number;
  /** Cliff's delta of train-heavy peak ranks against rest-heavy. Primary. */
  readonly peakRankDelta: number;
  /** Cliff's delta of train-heavy final stat totals against rest-heavy. */
  readonly statTotalDelta: number;
}

export interface MoneyBoundInput {
  /** The largest `finalMoney - lifetimeMonths * boundPerMonth` over every run. */
  readonly worstOverrun: number;
  /** `money.initial`, the whole allowance a run starts with. */
  readonly initial: number;
}

/**
 * Training and resting must be a real trade-off: train-heavy buys rank with
 * months. Asserting the sign of each delta, not just its size, is what rules
 * out one policy dominating the other -- if rest-heavy wins on both, or
 * train-heavy does, one of these fails.
 *
 * Peak rank is the primary measure. A five-value ordinal ties a lot and ties
 * count for neither side, which makes the rank assertion stricter than the
 * stat-total one, not looser (design D8).
 */
export function tradeOffAssertions(deltas: TradeOffInput): readonly AssertionResult[] {
  return [
    {
      id: 'train-heavy-lives-shorter',
      passed: deltas.lifetimeDelta <= -TRADE_OFF_EFFECT_SIZE,
      observed: deltas.lifetimeDelta,
      threshold: -TRADE_OFF_EFFECT_SIZE,
    },
    {
      id: 'train-heavy-climbs-higher',
      passed: deltas.peakRankDelta >= TRADE_OFF_EFFECT_SIZE,
      observed: deltas.peakRankDelta,
      threshold: TRADE_OFF_EFFECT_SIZE,
    },
    {
      id: 'train-heavy-ends-stronger',
      passed: deltas.statTotalDelta >= TRADE_OFF_EFFECT_SIZE,
      observed: deltas.statTotalDelta,
      threshold: TRADE_OFF_EFFECT_SIZE,
    },
  ];
}

/**
 * The ladder has to be climbable and it has to be a climb. `reach` is the
 * share of `balanced` runs whose peak rank is `A`, in thousandths; both ends
 * of the range are a failure, reported against the bound they missed.
 */
export function rankProgressionAssertions(reach: number): readonly AssertionResult[] {
  return [
    {
      id: 'balanced-reaches-rank-a',
      passed: reach >= RANK_A_REACH_MIN && reach <= RANK_A_REACH_MAX,
      observed: reach,
      threshold: reach > RANK_A_REACH_MAX ? RANK_A_REACH_MAX : RANK_A_REACH_MIN,
    },
  ];
}

/**
 * AGENTS.md invariant 4 as a harness assertion: no run's purse outruns
 * `money.initial + lifetimeMonths * money.boundPerMonth`. Reported as the
 * worst overrun against the whole starting allowance.
 */
export function moneyBoundAssertions(money: MoneyBoundInput): readonly AssertionResult[] {
  return [
    {
      id: 'money-stays-bounded',
      passed: money.worstOverrun <= money.initial,
      observed: money.worstOverrun,
      threshold: money.initial,
    },
  ];
}

// ---------------------------------------------------------------------------
// The chained design assertions: does the generational ratchet do what the
// design claims? Everything below takes per-generation distributions and
// nothing else, so a test can feed it synthetic ones.
// ---------------------------------------------------------------------------

/** One generation of one disposition, as the assertions need to see it. */
export interface GenerationDistributions {
  /** Peak rank and speed as one integer per creature, higher is better. */
  readonly climbOrder: readonly number[];
  readonly finalStatTotal: readonly number[];
  /** Share holding the top rank at the calendar's floor age, in thousandths. */
  readonly perfectClimb: number;
  /** Share with any stat at `stats.cap` at death, in thousandths. */
  readonly capHit: number;
}

/** Per-generation distributions, keyed by disposition name. */
export type ChainedSamples = Readonly<Record<string, readonly GenerationDistributions[]>>;

export interface ChainedMoneyBoundInput {
  /** Worst `finalMoney - farmMonthAtDeath * boundPerMonth` over every creature. */
  readonly worstOverrun: number;
  readonly initial: number;
}

/** The three dispositions that are supposed to ratchet. `no-ratchet` is the control. */
export const RATCHETING = ['always-coach', 'always-combine', 'coach-then-combine'] as const;

const CONTROL = 'no-ratchet';
const MIXED = 'coach-then-combine';
const COACH = 'always-coach';
const COMBINE = 'always-combine';

/**
 * A comparison that has to clear two thresholds at once: an effect size and a
 * median lead. `margin` is how much room the binding one has, so the caller
 * can pick the worst (or the best) generation on a single number and then
 * report the threshold that number is actually against.
 */
interface Gate {
  readonly observed: number;
  readonly threshold: number;
  readonly margin: number;
}

function gate(delta: number, lead: number): Gate {
  const deltaMargin = delta - RATCHET_EFFECT_SIZE;
  const leadMargin = lead - RATCHET_MIN_LEAD;
  return deltaMargin <= leadMargin
    ? { observed: delta, threshold: RATCHET_EFFECT_SIZE, margin: deltaMargin }
    : { observed: lead, threshold: RATCHET_MIN_LEAD, margin: leadMargin };
}

/** The tightest gate in a list, and the one an assertion reports. */
function worst(gates: readonly Gate[]): Gate {
  let tightest: Gate = { observed: 0, threshold: 0, margin: Number.POSITIVE_INFINITY };
  for (const candidate of gates) {
    if (candidate.margin < tightest.margin) tightest = candidate;
  }
  return tightest;
}

/** The loosest gate in a list: what "there exists a generation where" reports. */
function best(gates: readonly Gate[]): Gate {
  let loosest: Gate = { observed: 0, threshold: 0, margin: Number.NEGATIVE_INFINITY };
  for (const candidate of gates) {
    if (candidate.margin > loosest.margin) loosest = candidate;
  }
  return loosest;
}

function generationsOf(samples: ChainedSamples, name: string): readonly GenerationDistributions[] {
  const found = samples[name];
  if (found === undefined || found.length === 0) {
    throw new Error(`harness: the chained assertions need distributions for '${name}'`);
  }
  return found;
}

function medianStatTotal(generation: GenerationDistributions): number {
  return summarize(generation.finalStatTotal).p50;
}

/**
 * Design assertion 1: run N+1 out-climbs run N.
 *
 * Primary is the climb order -- peak rank first, then how fast -- which is the
 * request's "higher rank in fewer months" as one total order. It carries a
 * ceiling clause: once a generation reaches the calendar's floor age at the
 * top rank, the climb cannot improve and holding is the strongest statement
 * available, so the threshold drops to zero for the generation after it.
 *
 * The secondary is the final stat total, which has headroom the climb order
 * runs out of, and it is gated on a median lead as well as an effect size so
 * the assertion cannot pass on a rounding difference.
 */
export function ratchetClimbAssertions(samples: ChainedSamples): readonly AssertionResult[] {
  const line = generationsOf(samples, MIXED);
  const last = Math.min(RATCHET_GENERATIONS, line.length);

  const climbs: Gate[] = [];
  const strengths: Gate[] = [];

  for (let generation = 1; generation < last; generation += 1) {
    const now = line[generation];
    const before = line[generation - 1];
    if (now === undefined || before === undefined) continue;

    const climbDelta = cliffsDelta(now.climbOrder, before.climbOrder);
    const atCeiling = before.perfectClimb >= RATCHET_CEILING_SHARE;
    const threshold = atCeiling ? 0 : RATCHET_EFFECT_SIZE;
    climbs.push({ observed: climbDelta, threshold, margin: climbDelta - threshold });

    strengths.push(
      gate(
        cliffsDelta(now.finalStatTotal, before.finalStatTotal),
        medianStatTotal(now) - medianStatTotal(before),
      ),
    );
  }

  const climb = worst(climbs);
  const strength = worst(strengths);

  return [
    {
      id: 'ratchet-climbs',
      passed: climb.margin >= 0,
      observed: climb.observed,
      threshold: climb.threshold,
    },
    {
      id: 'ratchet-strengthens',
      passed: strength.margin >= 0,
      observed: strength.observed,
      threshold: strength.threshold,
    },
  ];
}

/**
 * Design assertion 2: the ratchet decelerates rather than compounding.
 *
 * Split into halves rather than checked per increment, because the shipped
 * model front-loads: one coach, then the first inheritance of a coached
 * creature, and only then a halving sequence. Halves absorb that ramp and
 * still fail anything that compounds above about 1.19 per generation.
 *
 * The cap-hit bound is what makes the rest meaningful. A curve flattened by
 * `stats.cap` has been clamped, not decelerated, and the two look identical
 * from the medians alone.
 */
export function decelerationAssertions(samples: ChainedSamples): readonly AssertionResult[] {
  let worstRegression = Number.POSITIVE_INFINITY;
  let worstLate = Number.NEGATIVE_INFINITY;
  let worstLateCeiling = 0;
  let worstCapHit = 0;

  for (const name of RATCHETING) {
    const line = generationsOf(samples, name);
    const medians = line.map(medianStatTotal);
    const half = Math.floor((line.length - 1) / 2);

    for (let generation = 1; generation < medians.length; generation += 1) {
      const step = (medians[generation] ?? 0) - (medians[generation - 1] ?? 0);
      if (step < worstRegression) worstRegression = step;
    }

    const early = (medians[half] ?? 0) - (medians[0] ?? 0);
    const late = (medians[2 * half] ?? 0) - (medians[half] ?? 0);
    const ceiling = Math.trunc((early * RATCHET_DECAY_HALF) / MILLI) + RATCHET_SLACK;
    // Compare on slack, so the tightest disposition is the one reported.
    if (late - ceiling > worstLate - worstLateCeiling) {
      worstLate = late;
      worstLateCeiling = ceiling;
    }

    for (const generation of line) {
      if (generation.capHit > worstCapHit) worstCapHit = generation.capHit;
    }
  }

  return [
    {
      id: 'ratchet-does-not-regress',
      passed: worstRegression >= -RATCHET_SLACK,
      observed: worstRegression,
      threshold: -RATCHET_SLACK,
    },
    {
      id: 'ratchet-decelerates',
      passed: worstLate <= worstLateCeiling,
      observed: worstLate,
      threshold: worstLateCeiling,
    },
    {
      id: 'ratchet-stays-under-the-cap',
      passed: worstCapHit <= RATCHET_CAP_HIT_MAX,
      observed: worstCapHit,
      threshold: RATCHET_CAP_HIT_MAX,
    },
  ];
}

/**
 * Design assertion 3: no disposition dominates.
 *
 * Not "there is no best line" -- `coach-then-combine` is a script and a script
 * is a strategy. The claim is narrower and falsifiable: each pure option leads
 * somewhere, and using both beats using either.
 */
export function dominanceAssertions(samples: ChainedSamples): readonly AssertionResult[] {
  const coach = generationsOf(samples, COACH);
  const combine = generationsOf(samples, COMBINE);
  const mixed = generationsOf(samples, MIXED);
  const span = Math.min(coach.length, combine.length, mixed.length);

  const coachLeads: Gate[] = [];
  const combineLeads: Gate[] = [];

  for (let generation = 1; generation < span; generation += 1) {
    const a = coach[generation];
    const b = combine[generation];
    if (a === undefined || b === undefined) continue;

    const delta = cliffsDelta(a.finalStatTotal, b.finalStatTotal);
    const lead = medianStatTotal(a) - medianStatTotal(b);
    coachLeads.push(gate(delta, lead));
    // Combining leading is the same comparison with the sign turned over.
    combineLeads.push(gate(-delta, -lead));
  }

  const coaching = best(coachLeads);
  const combining = best(combineLeads);

  const lastIndex = span - 1;
  const end = mixed[lastIndex];
  const endCoach = coach[lastIndex];
  const endCombine = combine[lastIndex];
  const mixedGates: Gate[] = [];
  if (end !== undefined && endCoach !== undefined && endCombine !== undefined) {
    for (const rival of [endCoach, endCombine]) {
      mixedGates.push(
        gate(
          cliffsDelta(end.finalStatTotal, rival.finalStatTotal),
          medianStatTotal(end) - medianStatTotal(rival),
        ),
      );
    }
  }
  const mixing = worst(mixedGates);

  return [
    {
      id: 'coaching-leads-somewhere',
      passed: coaching.margin >= 0,
      observed: coaching.observed,
      threshold: coaching.threshold,
    },
    {
      id: 'combining-leads-somewhere',
      passed: combining.margin >= 0,
      observed: combining.observed,
      threshold: combining.threshold,
    },
    {
      id: 'both-beat-either',
      passed: mixing.margin >= 0,
      observed: mixing.observed,
      threshold: mixing.threshold,
    },
  ];
}

/**
 * The control. `no-ratchet` keeps nothing, so nothing about a later creature
 * should differ from the first -- and if something does, the generation index
 * alone is moving outcomes and every other chained assertion is confounded
 * until that is explained.
 */
export function controlAssertions(samples: ChainedSamples): readonly AssertionResult[] {
  const line = generationsOf(samples, CONTROL);
  const first = medianStatTotal(
    line[0] ?? { climbOrder: [], finalStatTotal: [0], perfectClimb: 0, capHit: 0 },
  );

  let worstDrift = 0;
  for (const generation of line) {
    const drift = Math.abs(medianStatTotal(generation) - first);
    if (drift > worstDrift) worstDrift = drift;
  }

  return [
    {
      id: 'control-is-flat',
      passed: worstDrift <= RATCHET_SLACK,
      observed: worstDrift,
      threshold: RATCHET_SLACK,
    },
  ];
}

/**
 * Invariant 4 again, over farms rather than runs: the purse persists across
 * successions, so the curve has to be read against farm months, not against
 * the creature's own lifetime.
 */
export function chainedMoneyBoundAssertions(money: ChainedMoneyBoundInput): readonly AssertionResult[] {
  return [
    {
      id: 'chained-money-stays-bounded',
      passed: money.worstOverrun <= money.initial,
      observed: money.worstOverrun,
      threshold: money.initial,
    },
  ];
}
