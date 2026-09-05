import { describe, expect, it } from 'vitest';
import { tradeOffAssertions } from '@harness/assertions';
import { TRADE_OFF_EFFECT_SIZE } from '@harness/targets';

const tau = TRADE_OFF_EFFECT_SIZE;

function verdicts(lifetimeDelta: number, statTotalDelta: number) {
  return Object.fromEntries(
    tradeOffAssertions({ lifetimeDelta, statTotalDelta }).map((a) => [a.id, a.passed]),
  );
}

describe('the train/rest design assertion', () => {
  it('passes when train-heavy is shorter-lived and stronger', () => {
    expect(verdicts(-tau, tau)).toEqual({
      'train-heavy-lives-shorter': true,
      'train-heavy-ends-stronger': true,
    });
  });

  it('fails the stat assertion when rest-heavy dominates', () => {
    // Rest-heavy both outlives and outgrows train-heavy.
    expect(verdicts(-1000, -1000)).toEqual({
      'train-heavy-lives-shorter': true,
      'train-heavy-ends-stronger': false,
    });
  });

  it('fails the lifetime assertion when train-heavy dominates', () => {
    expect(verdicts(1000, 1000)).toEqual({
      'train-heavy-lives-shorter': false,
      'train-heavy-ends-stronger': true,
    });
  });

  it('fails both when the policies are indistinguishable', () => {
    expect(verdicts(tau - 1, tau - 1)).toEqual({
      'train-heavy-lives-shorter': false,
      'train-heavy-ends-stronger': false,
    });
    expect(verdicts(0, 0)).toEqual({
      'train-heavy-lives-shorter': false,
      'train-heavy-ends-stronger': false,
    });
  });

  it('reports what it measured against what it wanted', () => {
    const results = tradeOffAssertions({ lifetimeDelta: -800, statTotalDelta: 600 });
    expect(results).toEqual([
      { id: 'train-heavy-lives-shorter', passed: true, observed: -800, threshold: -tau },
      { id: 'train-heavy-ends-stronger', passed: true, observed: 600, threshold: tau },
    ]);
  });
});
