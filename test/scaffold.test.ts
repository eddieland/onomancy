import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import * as sim from '@sim/index';
import * as content from '@content/validate';
import tuning from '@content/data/tuning.json';

// Scaffolding smoke test. Proves the toolchain resolves path aliases and
// JSON modules. Replace with real tests when the sim exists.
describe('scaffold', () => {
  it('resolves path aliases', () => {
    expect(sim).toBeTypeOf('object');
    expect(content).toBeTypeOf('object');
  });

  it('loads tuning.json', () => {
    expect(tuning.version).toBe(1);
  });

  it('runs property tests', () => {
    fc.assert(fc.property(fc.integer(), (n) => n + 0 === n));
  });
});
