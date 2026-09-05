import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CLIMBABLE_RANKS, runLifecycle } from '@harness/run';
import { policies, policyNames } from '@policies/index';
import { RANK_IDS } from '@sim/index';
import { content } from './helpers.ts';

const TSX = join(process.cwd(), 'node_modules', '.bin', 'tsx');
const HARNESS = join('src', 'harness', 'index.ts');
const temp = mkdtempSync(join(tmpdir(), 'onomancy-harness-'));

afterAll(() => { rmSync(temp, { recursive: true, force: true }); });

function harness(args: readonly string[]): { stdout: string; status: number } {
  try {
    return { stdout: execFileSync(TSX, [HARNESS, ...args], { encoding: 'utf8' }), status: 0 };
  } catch (error) {
    const failure = error as { stdout?: string; status?: number };
    return { stdout: failure.stdout ?? '', status: failure.status ?? 1 };
  }
}

describe('runLifecycle', () => {
  it('records the months lived and the stats at death', () => {
    for (const name of policyNames) {
      const result = runLifecycle(policies[name], 1, content, name);
      expect(result.lifetimeMonths).toBeGreaterThan(0);
      expect(result.finalStatTotal).toBeGreaterThan(0);
      expect(result.peakRank).toBeGreaterThanOrEqual(0);
      expect(result.finalMoney).toBeGreaterThanOrEqual(0);
      expect(Object.keys(result.promotionMonth).sort()).toEqual([...CLIMBABLE_RANKS].sort());
    }
  });

  it('is a function of the seed alone', () => {
    expect(runLifecycle(policies.balanced, 42, content)).toEqual(
      runLifecycle(policies.balanced, 42, content),
    );
    expect(runLifecycle(policies.balanced, 42, content)).not.toEqual(
      runLifecycle(policies.balanced, 43, content),
    );
  });

  it('records the month each promotion landed, and nothing for a rank never held', () => {
    const result = runLifecycle(policies.balanced, 42, content, 'balanced');

    // The CLI drives the same lifecycle; the two must agree month for month.
    const TSX_CLI = join('src', 'cli', 'index.ts');
    const stdout = execFileSync(TSX, [TSX_CLI, '--seed', '42', '--policy', 'balanced', '--until-death', '--json'], {
      encoding: 'utf8',
    });
    const run = JSON.parse(stdout) as {
      summary: {
        lifetimeMonths: number;
        peakRank: string;
        promotionMonth: Record<string, number | null>;
        finalMoney: number;
        finalStatTotal: number;
      };
    };

    expect(run.summary.lifetimeMonths).toBe(result.lifetimeMonths);
    expect(run.summary.peakRank).toBe(RANK_IDS[result.peakRank]);
    expect(run.summary.finalMoney).toBe(result.finalMoney);
    expect(run.summary.finalStatTotal).toBe(result.finalStatTotal);
    expect(run.summary.promotionMonth).toEqual(result.promotionMonth);

    for (const rank of CLIMBABLE_RANKS) {
      const month = result.promotionMonth[rank];
      if (month === null) continue;
      expect(month).toBeGreaterThanOrEqual(0);
      expect(month).toBeLessThanOrEqual(result.lifetimeMonths);
    }
  });

  it('rejects a policy that stops making progress', () => {
    expect(() => runLifecycle(() => ({ type: 'feed', food: 'no-such-food' }), 1, content, 'broken')).toThrow(
      /no effect/,
    );
  });
});

describe('the harness entry point', () => {
  it('writes a byte-identical snapshot on two identical runs', () => {
    const first = join(temp, 'first');
    const second = join(temp, 'second');
    // A failing design assertion still writes the file; only the exit code
    // carries the verdict, so this test reads bytes and not status.
    harness(['--runs', '50', '--out', first]);
    harness(['--runs', '50', '--out', second]);

    const read = (dir: string) => readFileSync(join(dir, 'raising-loop.json'), 'utf8');
    expect(read(second)).toBe(read(first));
  });

  it('records the run count, the tuning version, and every policy', () => {
    const out = join(temp, 'shape');
    harness(['--runs', '20', '--seed', '7', '--out', out]);
    const snapshot = JSON.parse(readFileSync(join(out, 'raising-loop.json'), 'utf8')) as {
      version: number;
      seed: number;
      runs: number;
      tuningVersion: number;
      policies: Record<string, { promotion: Record<string, unknown> }>;
      assertions: { id: string; passed: boolean }[];
    };

    expect(snapshot.version).toBe(2);
    expect(snapshot.seed).toBe(7);
    expect(snapshot.runs).toBe(20);
    for (const summaries of Object.values(snapshot.policies)) {
      expect(Object.keys(summaries.promotion).sort()).toEqual([...CLIMBABLE_RANKS].sort());
    }
    expect(snapshot.tuningVersion).toBe(content.tuning.version);
    expect(Object.keys(snapshot.policies)).toEqual([...policyNames].sort());
    expect(snapshot.assertions.map((a) => a.id)).toEqual([
      'train-heavy-lives-shorter',
      'train-heavy-climbs-higher',
      'train-heavy-ends-stronger',
      'balanced-reaches-rank-a',
      'money-stays-bounded',
    ]);
  });

  it('exits non-zero on an unknown policy', () => {
    expect(harness(['--policy', 'nope', '--runs', '5']).status).not.toBe(0);
  });

  it('matches the committed snapshot when run with its own settings', () => {
    const committed = JSON.parse(readFileSync(join('snapshots', 'raising-loop.json'), 'utf8')) as {
      seed: number;
      runs: number;
    };
    const out = join(temp, 'committed');
    harness(['--runs', String(committed.runs), '--seed', String(committed.seed), '--out', out]);
    expect(readFileSync(join(out, 'raising-loop.json'), 'utf8')).toBe(
      readFileSync(join('snapshots', 'raising-loop.json'), 'utf8'),
    );
  });
});
