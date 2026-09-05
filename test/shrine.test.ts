/**
 * The pinned mappings. These are the contract the frozen hash is frozen
 * against (ADR 0010): a keyword names one creature, forever, and if that ever
 * stops being true this file says so before anything else does.
 *
 * The `digest` half is never updated. An `origin` may be updated only by a
 * commit that changes content or tuning and says in its message that it moves
 * pinned readings.
 */
import { describe, expect, it } from 'vitest';

import { keywordDigest, SHRINE_VERSION } from '@sim/hash';
import vectors from './fixtures/shrine-vectors.json';

/**
 * Code points of a string, in order. `Array.from` rather than the spread
 * operator, which the lint rule warns about for doing exactly this.
 */
function codePoints(text: string): readonly string[] {
  return Array.from(text);
}

/** Anything outside printable ASCII. The cheapest reading of "non-ASCII letters". */
const NON_ASCII = /[^ -~]/u;

describe('the pinned vectors', () => {
  it('cover the cases the shrine spec names', () => {
    const keywords = vectors.entries.map((entry) => entry.keyword);
    expect(vectors.shrineVersion).toBe(SHRINE_VERSION);
    expect(keywords.length).toBeGreaterThanOrEqual(12);
    expect(new Set(keywords).size).toBe(keywords.length);

    expect(keywords).toContain('');
    expect(keywords.some((keyword) => codePoints(keyword).length === 1)).toBe(true);
    expect(keywords.some((keyword) => keyword.includes(' '))).toBe(true);
    // A case pair and a trailing-space pair: the same letters, three creatures.
    expect(keywords).toContain('fable');
    expect(keywords).toContain('Fable');
    expect(keywords).toContain('fable ');
    expect(keywords.some((keyword) => NON_ASCII.test(keyword))).toBe(true);
    expect(
      keywords.some((keyword) => codePoints(keyword).some((c) => (c.codePointAt(0) ?? 0) > 0xffff)),
    ).toBe(true);
    expect(keywords.some((keyword) => codePoints(keyword).length > 32)).toBe(true);
  });

  it('hold against the committed hash', () => {
    for (const entry of vectors.entries) {
      expect(keywordDigest(entry.keyword)).toEqual(entry.digest);
    }
  });
});
