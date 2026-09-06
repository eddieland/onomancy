import { describe, expect, it } from 'vitest';
import type { Content, Opponent, RankId, TechniqueClass, Tournament } from '@content/schema/index';
import { STAT_IDS } from '@content/schema/index';
import type { Action, State, Stats } from '@sim/index';
import { isApplicable, reduce, runTournament } from '@sim/index';
import { content, firstDrill, freshState, tuning, withCreature } from './helpers.ts';

function tournamentById(id: string): Tournament {
  const found = content.tournaments.find((tournament) => tournament.id === id);
  if (found === undefined) throw new Error(`test fixture: content has no tournament '${id}'`);
  return found;
}

/** The rank E meet: month 1, free to enter, pays 40. */
const paddock = tournamentById('paddock-trials');
/** The rank D meet: month 2, costs 20, pays 100. */
const coppice = tournamentById('coppice-circuit');
/** The rank A meet: month 0, costs 200, pays 800. */
const crown = tournamentById('crown-meet');

function everyStat(value: number): Stats {
  return Object.fromEntries(STAT_IDS.map((stat) => [stat, value])) as unknown as Stats;
}

/** Beats anything in content. */
const UNBEATABLE = everyStat(tuning.stats.cap);
/** Never acts, so the stall rule hands the round to the opponent. */
const HOPELESS = everyStat(0);

/** An opponent's style when the test is not about styles: the innate blow. */
const PLAIN: Pick<Opponent, 'techniques' | 'stance'> = { techniques: ['plain-blow'], stance: 'strike' };

function entrant(options: {
  readonly month: number;
  readonly rank: RankId;
  readonly stats: Stats;
  readonly money?: number;
}): State {
  const state = withCreature(freshState(1), { stats: options.stats, rank: options.rank });
  return { ...state, month: options.month, money: options.money ?? state.money };
}

function enter(tournament: Tournament, stance: TechniqueClass = 'strike'): Action {
  return { type: 'enter_tournament', tournament: tournament.id, stance };
}

describe('entering a tournament', () => {
  it('is the identity outside the meet’s month', () => {
    const state = entrant({ month: 0, rank: 'E', stats: UNBEATABLE });
    expect(reduce(state, enter(paddock), content)).toBe(state);
    expect(isApplicable(state, enter(paddock), content)).toBe(false);
  });

  it('is the identity below the meet’s rank', () => {
    const state = entrant({ month: coppice.monthOfYear, rank: 'E', stats: UNBEATABLE });
    expect(reduce(state, enter(coppice), content)).toBe(state);
  });

  it('is the identity without the entry fee', () => {
    const broke = entrant({
      month: coppice.monthOfYear,
      rank: 'D',
      stats: UNBEATABLE,
      money: coppice.entryFee - 1,
    });
    expect(reduce(broke, enter(coppice), content)).toBe(broke);

    const solvent = { ...broke, money: coppice.entryFee };
    expect(reduce(solvent, enter(coppice), content)).not.toBe(solvent);
  });

  it('is the identity once the regimen slot is spent', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: UNBEATABLE });
    const trained = reduce(state, { type: 'train', drill: firstDrill.id, intensity: 'normal' }, content);
    expect(reduce(trained, enter(paddock), content)).toBe(trained);
  });

  it('is the identity on a tournament content does not have', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: UNBEATABLE });
    expect(
      reduce(state, { type: 'enter_tournament', tournament: 'no-such-meet', stance: 'strike' }, content),
    ).toBe(state);
  });

  it('comes round again every year', () => {
    const later = entrant({
      month: paddock.monthOfYear + tuning.calendar.monthsPerYear,
      rank: 'E',
      stats: UNBEATABLE,
    });
    expect(isApplicable(later, enter(paddock), content)).toBe(true);
  });
});

describe('running a tournament', () => {
  it('charges the fee and stops at the first loss', () => {
    const state = entrant({ month: coppice.monthOfYear, rank: 'D', stats: HOPELESS });
    const after = reduce(state, enter(coppice), content);

    expect(after.money).toBe(state.money - coppice.entryFee);
    expect(after.ledger.tournament).toEqual({ id: coppice.id, stance: 'strike', roundsWon: 0, won: false });
    expect(after.ledger.regimen).toBe('compete');
    expect(after.creature.rank).toBe('D');
    expect(after.creature.fatigue).toBe(tuning.battle.cost.fatigue);
    expect(after.creature.stress).toBe(tuning.battle.cost.stress);
  });

  it('charges one battle per round fought', () => {
    // Two pushovers and a wall: the bracket ends in the third round.
    const pushover = { might: 0, guard: 0, pace: 1, wit: 0, grit: 0, poise: 0 };
    const bracket: Tournament = {
      ...paddock,
      opponents: [
        { id: 'first-heat', name: 'First Heat', stats: pushover, ...PLAIN },
        { id: 'second-heat', name: 'Second Heat', stats: pushover, ...PLAIN },
        { id: 'the-wall', name: 'The Wall', stats: everyStat(tuning.stats.cap), ...PLAIN },
      ],
    };

    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: everyStat(60) });
    const after = runTournament(state, bracket, 'strike', content);

    expect(after.ledger.tournament).toEqual({ id: bracket.id, stance: 'strike', roundsWon: 2, won: false });
    expect(after.creature.fatigue).toBe(3 * tuning.battle.cost.fatigue);
    expect(after.creature.stress).toBe(3 * tuning.battle.cost.stress);
  });

  it('clamps the meter costs at their caps', () => {
    const state = withCreature(entrant({ month: paddock.monthOfYear, rank: 'E', stats: HOPELESS }), {
      fatigue: tuning.fatigue.cap,
      stress: tuning.stress.cap,
    });
    const after = reduce(state, enter(paddock), content);

    expect(after.creature.fatigue).toBe(tuning.fatigue.cap);
    expect(after.creature.stress).toBe(tuning.stress.cap);
  });

  it('writes meters and never stats, condition, lifespan, or the month', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: UNBEATABLE });
    const after = reduce(state, enter(paddock), content);

    expect(after.creature.stats).toEqual(state.creature.stats);
    expect(after.creature.lifespan).toBe(state.creature.lifespan);
    expect(after.creature.fullness).toBe(state.creature.fullness);
    expect(after.creature.weight).toBe(state.creature.weight);
    expect(after.month).toBe(state.month);
  });
});

describe('prize and promotion', () => {
  it('promotes a winner at its own rank', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: UNBEATABLE });
    const after = reduce(state, enter(paddock), content);

    expect(after.ledger.tournament?.won).toBe(true);
    expect(after.ledger.tournament?.roundsWon).toBe(paddock.opponents.length);
    expect(after.creature.rank).toBe('D');
    expect(after.money - state.money).toBe(paddock.prize - paddock.entryFee);
  });

  it('pays but does not promote below the creature’s rank', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'C', stats: UNBEATABLE });
    const after = reduce(state, enter(paddock), content);

    expect(after.creature.rank).toBe('C');
    expect(after.money - state.money).toBe(paddock.prize - paddock.entryFee);
  });

  it('stops at rank A', () => {
    const state = entrant({
      month: crown.monthOfYear,
      rank: 'A',
      stats: UNBEATABLE,
      money: crown.entryFee,
    });
    const after = reduce(state, enter(crown), content);

    expect(after.creature.rank).toBe('A');
    expect(after.money - state.money).toBe(crown.prize - crown.entryFee);
  });
});

describe('the tournament result is transient', () => {
  it('clears with the rest of the ledger, leaving rank and money behind', () => {
    const state = entrant({ month: paddock.monthOfYear, rank: 'E', stats: UNBEATABLE });
    const competed = reduce(state, enter(paddock), content);
    const next = reduce(competed, { type: 'advance_month' }, content);

    expect(next.ledger).toEqual({ regimen: 'none', fed: false, tournament: null });
    expect(next.creature.rank).toBe(competed.creature.rank);
    expect(next.money).toBe(competed.money);
  });
});

describe('the shipped calendar', () => {
  it('gives every month of the year exactly one meet', () => {
    const byMonth = new Map<number, Content['tournaments'][number]>();
    for (const tournament of content.tournaments) {
      expect(byMonth.has(tournament.monthOfYear)).toBe(false);
      byMonth.set(tournament.monthOfYear, tournament);
    }
    expect(byMonth.size).toBe(tuning.calendar.monthsPerYear);
  });

  it('keeps the first month of a creature’s life out of reach', () => {
    // Invariant 4 is exact at month 0: a purse that grew before a month had
    // passed would break `money <= initial + month * boundPerMonth`.
    const opening = content.tournaments.filter((t) => t.monthOfYear === 0);
    for (const tournament of opening) {
      expect(tournament.rank).not.toBe('E');
    }
  });
});
