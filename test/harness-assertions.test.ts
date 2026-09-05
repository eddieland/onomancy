import { describe, expect, it } from 'vitest';
import type { TradeOffInput } from '@harness/assertions';
import { moneyBoundAssertions, rankProgressionAssertions, tradeOffAssertions } from '@harness/assertions';
import { RANK_A_REACH_MAX, RANK_A_REACH_MIN, TRADE_OFF_EFFECT_SIZE } from '@harness/targets';

const tau = TRADE_OFF_EFFECT_SIZE;

function verdicts(deltas: TradeOffInput) {
  return Object.fromEntries(tradeOffAssertions(deltas).map((a) => [a.id, a.passed]));
}

function reach(value: number): boolean {
  const [assertion] = rankProgressionAssertions(value);
  if (assertion === undefined) throw new Error('no rank progression assertion');
  return assertion.passed;
}

describe('the train/rest design assertion', () => {
  it('passes when train-heavy is shorter-lived, higher-ranked, and stronger', () => {
    expect(verdicts({ lifetimeDelta: -tau, peakRankDelta: tau, statTotalDelta: tau })).toEqual({
      'train-heavy-lives-shorter': true,
      'train-heavy-climbs-higher': true,
      'train-heavy-ends-stronger': true,
    });
  });

  it('fails the rank assertion when rest-heavy dominates on rank', () => {
    // Rest-heavy both outlives and out-climbs train-heavy.
    expect(verdicts({ lifetimeDelta: -1000, peakRankDelta: -1000, statTotalDelta: 1000 })).toEqual({
      'train-heavy-lives-shorter': true,
      'train-heavy-climbs-higher': false,
      'train-heavy-ends-stronger': true,
    });
  });

  it('fails the lifetime assertion when train-heavy dominates', () => {
    expect(verdicts({ lifetimeDelta: 1000, peakRankDelta: 1000, statTotalDelta: 1000 })).toEqual({
      'train-heavy-lives-shorter': false,
      'train-heavy-climbs-higher': true,
      'train-heavy-ends-stronger': true,
    });
  });

  it('fails when the policies are indistinguishable on rank', () => {
    expect(verdicts({ lifetimeDelta: -1000, peakRankDelta: tau - 1, statTotalDelta: 1000 })).toEqual({
      'train-heavy-lives-shorter': true,
      'train-heavy-climbs-higher': false,
      'train-heavy-ends-stronger': true,
    });
    expect(verdicts({ lifetimeDelta: 0, peakRankDelta: 0, statTotalDelta: 0 })).toEqual({
      'train-heavy-lives-shorter': false,
      'train-heavy-climbs-higher': false,
      'train-heavy-ends-stronger': false,
    });
  });

  it('reports what it measured against what it wanted', () => {
    expect(tradeOffAssertions({ lifetimeDelta: -800, peakRankDelta: 500, statTotalDelta: 600 })).toEqual([
      { id: 'train-heavy-lives-shorter', passed: true, observed: -800, threshold: -tau },
      { id: 'train-heavy-climbs-higher', passed: true, observed: 500, threshold: tau },
      { id: 'train-heavy-ends-stronger', passed: true, observed: 600, threshold: tau },
    ]);
  });
});

describe('the rank progression assertion', () => {
  it('fails when the ladder is unreachable', () => {
    expect(reach(0)).toBe(false);
    expect(reach(RANK_A_REACH_MIN - 1)).toBe(false);
  });

  it('fails when the ladder is guaranteed', () => {
    expect(reach(1000)).toBe(false);
    expect(reach(RANK_A_REACH_MAX + 1)).toBe(false);
  });

  it('passes across the whole intended range, ends included', () => {
    for (const value of [RANK_A_REACH_MIN, 200, RANK_A_REACH_MAX]) {
      expect(reach(value)).toBe(true);
    }
  });

  it('reports the bound it missed', () => {
    expect(rankProgressionAssertions(0)).toEqual([
      { id: 'balanced-reaches-rank-a', passed: false, observed: 0, threshold: RANK_A_REACH_MIN },
    ]);
    expect(rankProgressionAssertions(1000)).toEqual([
      { id: 'balanced-reaches-rank-a', passed: false, observed: 1000, threshold: RANK_A_REACH_MAX },
    ]);
  });
});

describe('the money bound assertion', () => {
  it('passes while no run outruns the curve by more than its starting purse', () => {
    expect(moneyBoundAssertions({ worstOverrun: -5000, initial: 100 })).toEqual([
      { id: 'money-stays-bounded', passed: true, observed: -5000, threshold: 100 },
    ]);
    expect(moneyBoundAssertions({ worstOverrun: 100, initial: 100 })[0]?.passed).toBe(true);
  });

  it('fails on a run that outruns it', () => {
    expect(moneyBoundAssertions({ worstOverrun: 101, initial: 100 })[0]?.passed).toBe(false);
  });
});
