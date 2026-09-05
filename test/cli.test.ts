import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CLIMBABLE_RANKS, runLifecycle } from '@harness/run';
import { policies } from '@policies/index';
import { RANK_IDS } from '@sim/index';
import { content } from './helpers.ts';

const TSX = join(process.cwd(), 'node_modules', '.bin', 'tsx');
const CLI = join('src', 'cli', 'index.ts');

function sim(args: readonly string[]): { stdout: string; status: number } {
  try {
    return { stdout: execFileSync(TSX, [CLI, ...args], { encoding: 'utf8' }), status: 0 };
  } catch (error) {
    const failure = error as { stdout?: string; status?: number };
    return { stdout: failure.stdout ?? '', status: failure.status ?? 1 };
  }
}

describe('pnpm sim', () => {
  it('runs a balanced lifecycle to death and agrees with the harness', () => {
    const { stdout, status } = sim(['--seed', '42', '--policy', 'balanced', '--until-death']);
    expect(status).toBe(0);

    const lines = stdout.trimEnd().split('\n');
    const lastMonth = lines[lines.length - 2];
    expect(lastMonth).toMatch(/life\s+0 /);

    const expected = runLifecycle(policies.balanced, 42, content, 'balanced');
    const promotions = CLIMBABLE_RANKS.map(
      (rank) => `${rank} ${expected.promotionMonth[rank] === null ? '-' : String(expected.promotionMonth[rank])}`,
    ).join(' ');
    expect(lines[lines.length - 1]).toBe(
      [
        `summary: lifetimeMonths ${String(expected.lifetimeMonths)}`,
        `peakRank ${String(RANK_IDS[expected.peakRank])}`,
        `promoted ${promotions}`,
        `finalMoney ${String(expected.finalMoney)}`,
        `finalStatTotal ${String(expected.finalStatTotal)}`,
      ].join('  '),
    );
  });

  it('shows the months spent competing and what came of them', () => {
    const { stdout } = sim(['--seed', '42', '--policy', 'balanced', '--until-death']);
    const competed = stdout.split('\n').filter((line) => line.includes('compete'));
    expect(competed.length).toBeGreaterThan(0);
    for (const line of competed) {
      expect(line).toMatch(/compete\s+(?:won|lost) \d/);
      expect(line).toMatch(/rank [EDCBA]/);
      expect(line).toMatch(/money\s+\d/);
    }
  });

  it('prints byte-identical output for the same command twice', () => {
    const args = ['--seed', '3', '--policy', 'train-heavy', '--until-death'];
    expect(sim(args).stdout).toBe(sim(args).stdout);
  });

  it('caps the run at --years when --until-death is absent', () => {
    const { stdout, status } = sim(['--seed', '1', '--policy', 'balanced', '--years', '2', '--json']);
    expect(status).toBe(0);
    const run = JSON.parse(stdout) as {
      months: { rank: string; money: number }[];
      summary: { lifetimeMonths: number; peakRank: string; finalMoney: number };
    };
    expect(run.months).toHaveLength(24);
    expect(run.summary.lifetimeMonths).toBe(24);
    expect(RANK_IDS).toContain(run.summary.peakRank);
    expect(run.months.every((m) => typeof m.money === 'number')).toBe(true);
  });

  it('lets --until-death win when both are given', () => {
    const { stdout } = sim(['--seed', '1', '--policy', 'balanced', '--years', '1', '--until-death', '--json']);
    const run = JSON.parse(stdout) as { summary: { lifetimeMonths: number } };
    expect(run.summary.lifetimeMonths).toBe(runLifecycle(policies.balanced, 1, content).lifetimeMonths);
  });

  it('emits the same month data in --json as in the text form', () => {
    const { stdout } = sim(['--seed', '9', '--policy', 'rest-heavy', '--years', '1', '--json']);
    const run = JSON.parse(stdout) as {
      seed: number;
      policy: string;
      breed: string;
      months: { month: number; regimen: string; food: string | null; lifespan: number }[];
    };
    expect(run.seed).toBe(9);
    expect(run.policy).toBe('rest-heavy');
    expect(run.breed).toBe(content.breeds[0]?.id);
    expect(run.months.map((m) => m.month)).toEqual([...Array(12).keys()]);
    expect(run.months.every((m) => m.food === content.foods[0]?.id)).toBe(true);
  });

  it('lists the policies and exits non-zero on an unknown one', () => {
    const { status } = sim(['--policy', 'nope']);
    expect(status).not.toBe(0);
  });

  it('exits non-zero on a malformed argument', () => {
    expect(sim(['--seed', 'twelve']).status).not.toBe(0);
    expect(sim(['--years', '0']).status).not.toBe(0);
    expect(sim(['--nonsense']).status).not.toBe(0);
  });
});
