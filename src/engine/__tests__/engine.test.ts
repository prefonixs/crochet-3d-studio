import { describe, expect, it } from 'vitest';
import { analyzePattern, parsePattern, validatePattern } from '../index';

describe('crochet pattern parser & validator', () => {
  it('parses and validates a standard US amigurumi sphere with range expansion', () => {
    const pattern = `
      # Classic small sphere
      R1: mr 6 sc (6)
      R2: 6 inc (12)
      R3: (sc, inc) x6 (18)
      R4: (2 sc, inc) x6 (24)
      R5-R7: 24 sc (24)
      R8: (2 sc, dec) x6 (18)
      R9: (sc, dec) x6 (12)
      R10: 6 dec (6)
    `;

    const { parsed, validation } = analyzePattern(pattern, 'US');
    expect(parsed.rows).toHaveLength(8);
    expect(validation.status).toBe('valid');
    expect(validation.isValid).toBe(true);
    expect(validation.diagnostics).toHaveLength(0);
    expect(validation.totals.rows).toBe(10);
    expect(validation.totals.maxRowStitches).toBe(24);
    expect(validation.totals.stitches).toBe(6 + 12 + 18 + 24 + 24 * 3 + 18 + 12 + 6);
  });

  it('supports UK terminology and warns on US-only terms in UK mode', () => {
    const ukValid = analyzePattern(
      `R1: mr 6 dc\nR2: 6 inc\nR3: (dc, inc) x6\nR4: 18 htr`,
      'UK'
    );
    expect(ukValid.validation.status).toBe('valid');
    expect(ukValid.parsed.rows[0].instructions[0]).toMatchObject({
      type: 'stitch',
      stitch: 'sc',
      count: 6,
    });
    expect(ukValid.parsed.rows[3].instructions[0]).toMatchObject({
      type: 'stitch',
      stitch: 'hdc',
      count: 18,
    });

    const usInUk = analyzePattern(`R1: mr 6 sc\nR2: 6 inc`, 'UK');
    expect(usInUk.validation.status).toBe('warnings');
    expect(usInUk.validation.diagnostics.some((d) => d.code === 'TERMINOLOGY_MISMATCH')).toBe(
      true
    );
  });

  it('parses nested repeats and alternate stitch syntaxes', () => {
    const pattern = `
      R1: mr 6
      R2: inc x6
      R3: ((sc, inc) x1, sc2) x3
      R4: *(2 sc, inc)* x5
    `;
    const { parsed, validation } = analyzePattern(pattern, 'US');
    expect(validation.diagnostics).toEqual([]);
    expect(validation.status).toBe('valid');
    expect(parsed.rows[0].produced).toBe(6);
    expect(parsed.rows[1].produced).toBe(12);
    expect(parsed.rows[2].consumed).toBe(12);
    expect(parsed.rows[2].produced).toBe(15);
    expect(parsed.rows[3].consumed).toBe(15);
    expect(parsed.rows[3].produced).toBe(20);
  });

  it('tracks inline color changes, @color declarations, and BLO/FLO modifiers', () => {
    const pattern = `
      @color B #4E7A66
      R1: mr 6 sc
      R2: [B] 6 inc
      R3 (BLO): (sc, inc) x6 [#D9C8AE]
      R4: 18 sc FLO
    `;
    const { parsed, validation } = analyzePattern(pattern, 'US');
    expect(validation.diagnostics).toEqual([]);
    expect(validation.status).toBe('valid');
    expect(parsed.paletteDeclarations).toEqual({ B: '#4E7A66' });
    expect(parsed.rows[1].colorsUsed).toContain('B');
    expect(parsed.rows[2].loopDefault).toBe('blo');
    expect(parsed.rows[2].colorsUsed).toContain('#D9C8AE');
    expect(parsed.rows[3].instructions[0]).toMatchObject({
      type: 'stitch',
      loop: 'flo',
    });
  });

  it('detects consumed-vs-produced mismatch and declared-count mismatch', () => {
    const pattern = `
      R1: mr 6 sc
      R2: 5 inc (12)
      R3: 12 sc
    `;
    const { validation } = analyzePattern(pattern, 'US');
    expect(validation.status).toBe('invalid');
    expect(validation.isValid).toBe(false);
    expect(validation.diagnostics.some((d) => d.code === 'STITCH_COUNT_MISMATCH')).toBe(
      true
    );
    expect(validation.diagnostics.some((d) => d.code === 'DECLARED_COUNT_MISMATCH')).toBe(
      true
    );
  });

  it('detects range self-consistency error when repeated rounds drift in stitch count', () => {
    const pattern = `
      R1: mr 6 sc
      R2: 6 inc
      R3-R5: (sc, inc) x6
    `;
    const { validation } = analyzePattern(pattern, 'US');
    expect(validation.status).toBe('invalid');
    expect(validation.diagnostics.some((d) => d.code === 'RANGE_COUNT_DRIFT')).toBe(true);
  });

  it('reports clear syntax errors for unclosed groups, x0 multipliers, and unknown tokens', () => {
    const pattern = `
      R1: mr 6 sc
      R2: (sc, inc x6
      R3: (sc, inc) x0
      R4: 12 banana
    `;
    const parsed = parsePattern(pattern, 'US');
    const validation = validatePattern(parsed);
    expect(validation.status).toBe('invalid');
    expect(validation.diagnostics.some((d) => d.code === 'UNCLOSED_GROUP')).toBe(true);
    expect(validation.diagnostics.some((d) => d.code === 'INVALID_MULTIPLIER')).toBe(true);
    expect(validation.diagnostics.some((d) => d.code === 'UNKNOWN_TOKEN')).toBe(true);
  });

  it('validates US fingerless glove with sk/ch open thumbhole', () => {
    const glove = `
      @color B #4E7A66
      @color C #D9C8AE
      R1: ch 24, sl st to join (24)
      R2-R5 (BLO): 24 sc (24)
      R6: [B] 24 hdc (24)
      R7: [C] 24 sc (24)
      R8-R9: [A] 24 sc (24)
      R10: inc, sc, inc, 21 sc (26)
      R11: inc, 3 sc, inc, 21 sc (28)
      R12: inc, 5 sc, inc, 21 sc (30)
      R13: inc, 7 sc, inc, 21 sc (32)
      R14: inc, 9 sc, inc, 21 sc (34)
      R15: inc, 11 sc, inc, 21 sc (36)
      R16: 2 sc, ch 4, sk 14, 20 sc (26)
      R17-R20: 26 sc (26)
      R21: [B] 26 hdc (26)
      R22 (BLO): [A] 26 sc (26)
      R23: 26 sl st (26)
    `;
    const { parsed, validation } = analyzePattern(glove, 'US');
    expect(validation.diagnostics).toEqual([]);
    expect(validation.status).toBe('valid');
    expect(validation.totals.rows).toBe(23);
    const r16 = parsed.rows.find((r) => r.label === 'R16');
    expect(r16?.consumed).toBe(36);
    expect(r16?.produced).toBe(26);
  });
});
