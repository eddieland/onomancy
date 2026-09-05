import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { runLifecycle } from '@harness/run';
import { policies, policyNames } from '@policies/index';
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
    expect(harness(['--runs', '50', '--out', first]).status).toBe(0);
    expect(harness(['--runs', '50', '--out', second]).status).toBe(0);

    const read = (dir: string) => readFileSync(join(dir, 'raising-loop.json'), 'utf8');
    expect(read(second)).toBe(read(first));
  });

  it('records the run count, the tuning version, and every policy', () => {
    const out = join(temp, 'shape');
    harness(['--runs', '20', '--seed', '7', '--out', out]);
    const snapshot = JSON.parse(readFileSync(join(out, 'raising-loop.json'), 'utf8')) as {
      seed: number;
      runs: number;
      tuningVersion: number;
      policies: Record<string, unknown>;
      assertions: { id: string; passed: boolean }[];
    };

    expect(snapshot.seed).toBe(7);
    expect(snapshot.runs).toBe(20);
    expect(snapshot.tuningVersion).toBe(content.tuning.version);
    expect(Object.keys(snapshot.policies)).toEqual([...policyNames].sort());
    expect(snapshot.assertions.map((a) => a.id)).toEqual([
      'train-heavy-lives-shorter',
      'train-heavy-ends-stronger',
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
    expect(harness(['--runs', String(committed.runs), '--seed', String(committed.seed), '--out', out]).status).toBe(0);
    expect(readFileSync(join(out, 'raising-loop.json'), 'utf8')).toBe(
      readFileSync(join('snapshots', 'raising-loop.json'), 'utf8'),
    );
  });
});
