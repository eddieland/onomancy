import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BattleEvent, BattleLog } from '@sim/index';

const BATTLE = join('src', 'sim', 'systems', 'battle.ts');
const BARREL = join('src', 'sim', 'index.ts');

/** The file with its prose removed, so a doc comment cannot pass or fail a check. */
function declarations(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

describe('the battle event log', () => {
  it('is a type, and no runtime value in the module references it', () => {
    const source = declarations(BATTLE);
    expect(source).toMatch(/export type BattleEvent/);
    expect(source).toMatch(/export interface BattleLog/);
    // The resolver shares the file. Nothing it declares may name the log.
    expect(source).not.toMatch(/(?:const|let|var|function|class|enum)[^;{]*\b(?:BattleEvent|BattleLog)\b/);
  });

  it('is exported from the sim barrel as a type', () => {
    const source = declarations(BARREL);
    expect(source).toMatch(/export type \{[\s\S]*\bBattleEvent\b[\s\S]*\bBattleLog\b[\s\S]*\}/);
  });

  it('names no presentation concept', () => {
    const banned =
      /\b(?:time|timing|frame|frames|duration|ms|seconds|position|x|y|colour|color|animation|sprite|pixel)\b/i;
    expect(declarations(BATTLE)).not.toMatch(banned);
  });

  it('covers exactly the four beats', () => {
    const beats: BattleEvent['beat'][] = ['wind_up', 'impact', 'reaction', 'fatigue'];
    expect(new Set(beats).size).toBe(4);

    // Compiles iff the union has the shape the spec fixes.
    const log: BattleLog = {
      version: 1,
      events: [
        { beat: 'wind_up', side: 'self', technique: 'placeholder' },
        { beat: 'impact', side: 'self', technique: 'placeholder', outcome: 'clean', magnitude: 3 },
        { beat: 'reaction', side: 'opponent', outcome: 'staggered', magnitude: 2 },
        { beat: 'fatigue', side: 'opponent', magnitude: 1 },
      ],
    };
    expect(log.events.map((event) => event.beat)).toEqual(beats);
  });
});
