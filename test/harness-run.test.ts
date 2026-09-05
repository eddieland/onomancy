import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CLIMBABLE_RANKS, runLifecycle } from '@harness/run';
import { dispositionNames, policies, policyNames } from '@policies/index';
import { RANK_IDS } from '@sim/index';
import { content } from './helpers.ts';

const TSX = join(process.cwd(), 'node_modules', '.bin', 'tsx');
const HARNESS = join('src', 'harness', 'index.ts');
const temp = mkdtempSync(join(tmpdir(), 'onomancy-harness-'));

afterAll(() => {
  rmSync(temp, { recursive: true, force: true });
});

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
    const stdout = execFileSync(
      TSX,
      [TSX_CLI, '--seed', '42', '--policy', 'balanced', '--until-death', '--json'],
      {
        encoding: 'utf8',
      },
    );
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
    harness(['--mode', 'single', '--runs', '50', '--out', first]);
    harness(['--mode', 'single', '--runs', '50', '--out', second]);

    const read = (dir: string) => readFileSync(join(dir, 'raising-loop.json'), 'utf8');
    expect(read(second)).toBe(read(first));
  });

  it('records the run count, the tuning version, and every policy', () => {
    const out = join(temp, 'shape');
    harness(['--mode', 'single', '--runs', '20', '--seed', '7', '--out', out]);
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

  it('exits non-zero on an unknown mode', () => {
    expect(harness(['--mode', 'nope', '--runs', '5']).status).not.toBe(0);
  });

  it('matches the committed snapshot when run with its own settings', () => {
    const committed = JSON.parse(readFileSync(join('snapshots', 'raising-loop.json'), 'utf8')) as {
      seed: number;
      runs: number;
    };
    const out = join(temp, 'committed');
    harness([
      '--mode',
      'single',
      '--runs',
      String(committed.runs),
      '--seed',
      String(committed.seed),
      '--out',
      out,
    ]);
    expect(readFileSync(join(out, 'raising-loop.json'), 'utf8')).toBe(
      readFileSync(join('snapshots', 'raising-loop.json'), 'utf8'),
    );
  });
});

describe('chained mode', () => {
  const CHAINED = join('generations', 'chained-runs.json');

  it('leaves the chained snapshot alone in single mode', () => {
    const out = join(temp, 'single-only');
    harness(['--mode', 'single', '--runs', '20', '--out', out]);
    expect(existsSync(join(out, 'raising-loop.json'))).toBe(true);
    expect(existsSync(join(out, CHAINED))).toBe(false);
  });

  it('leaves the single snapshot alone in chained mode', () => {
    const out = join(temp, 'chained-only');
    harness(['--mode', 'chained', '--chain-runs', '4', '--generations', '3', '--out', out]);
    expect(existsSync(join(out, CHAINED))).toBe(true);
    expect(existsSync(join(out, 'raising-loop.json'))).toBe(false);
  });

  it('writes both files in the default mode', () => {
    const out = join(temp, 'both');
    harness(['--runs', '20', '--chain-runs', '4', '--generations', '3', '--out', out]);
    expect(existsSync(join(out, 'raising-loop.json'))).toBe(true);
    expect(existsSync(join(out, CHAINED))).toBe(true);
  });

  it('writes a byte-identical chained snapshot on two identical runs', () => {
    const args = ['--mode', 'chained', '--chain-runs', '6', '--generations', '4'];
    const first = join(temp, 'chained-first');
    const second = join(temp, 'chained-second');
    harness([...args, '--out', first]);
    harness([...args, '--out', second]);
    expect(readFileSync(join(second, CHAINED), 'utf8')).toBe(readFileSync(join(first, CHAINED), 'utf8'));
  });

  it('records every disposition, every comparison, and every assertion', () => {
    const out = join(temp, 'chained-shape');
    harness(['--mode', 'chained', '--chain-runs', '5', '--generations', '4', '--seed', '3', '--out', out]);
    const snapshot = JSON.parse(readFileSync(join(out, CHAINED), 'utf8')) as {
      version: number;
      seed: number;
      chainRuns: number;
      generations: number;
      raisingPolicy: string;
      tuningVersion: number;
      dispositions: Record<
        string,
        { generations: { count: number; offspring: number }[]; increments: unknown[] }
      >;
      comparisons: Record<string, unknown[]>;
      assertions: { id: string; passed: boolean }[];
    };

    expect(snapshot.version).toBe(1);
    expect(snapshot.seed).toBe(3);
    expect(snapshot.chainRuns).toBe(5);
    expect(snapshot.generations).toBe(4);
    expect(snapshot.raisingPolicy).toBe('balanced');
    expect(snapshot.tuningVersion).toBe(content.tuning.version);
    expect(Object.keys(snapshot.dispositions)).toEqual([...dispositionNames]);

    for (const [name, taken] of Object.entries(snapshot.dispositions)) {
      expect(taken.generations).toHaveLength(4);
      expect(taken.increments).toHaveLength(3);
      for (const generation of taken.generations) expect(generation.count).toBe(5);
      // Only the combining dispositions ever seat an offspring, and never at
      // generation 0: the farm's first creature comes from the shrine.
      expect(taken.generations[0]?.offspring).toBe(0);
      if (name === 'always-combine') expect(taken.generations[1]?.offspring).toBe(1000);
      if (name === 'no-ratchet' || name === 'always-coach') {
        expect(taken.generations.every((g) => g.offspring === 0)).toBe(true);
      }
    }

    expect(Object.keys(snapshot.comparisons)).toEqual([
      'always-coach-vs-always-combine',
      'coach-then-combine-vs-always-coach',
      'coach-then-combine-vs-always-combine',
      'always-coach-vs-no-ratchet',
      'always-combine-vs-no-ratchet',
      'coach-then-combine-vs-no-ratchet',
    ]);

    expect(snapshot.assertions.map((a) => a.id)).toEqual([
      'ratchet-climbs',
      'ratchet-strengthens',
      'ratchet-does-not-regress',
      'ratchet-decelerates',
      'ratchet-stays-under-the-cap',
      'coaching-leads-somewhere',
      'combining-leads-somewhere',
      'both-beat-either',
      'control-is-flat',
      'chained-money-stays-bounded',
    ]);
  });

  it('matches the committed chained snapshot when run with its own settings', () => {
    const committed = JSON.parse(
      readFileSync(join('snapshots', 'generations', 'chained-runs.json'), 'utf8'),
    ) as {
      seed: number;
      chainRuns: number;
      generations: number;
    };
    const out = join(temp, 'chained-committed');
    harness([
      '--mode',
      'chained',
      '--chain-runs',
      String(committed.chainRuns),
      '--generations',
      String(committed.generations),
      '--seed',
      String(committed.seed),
      '--out',
      out,
    ]);
    expect(readFileSync(join(out, CHAINED), 'utf8')).toBe(
      readFileSync(join('snapshots', 'generations', 'chained-runs.json'), 'utf8'),
    );
  }, 60_000);
});
