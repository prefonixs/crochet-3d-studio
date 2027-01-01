import { describe, expect, it } from 'vitest';
import { spokenToCrochetShorthand } from '../voiceDictation';

describe('spokenToCrochetShorthand (non-AI voice dictation)', () => {
  it('converts US repeat phrases with compound numbers and punctuation', () => {
    const res = spokenToCrochetShorthand(
      'open bracket three single crochet comma increase close bracket times six',
      'US'
    );
    expect(res).toEqual({ text: '(3 sc, inc) x6', insertNextRow: false });
  });

  it('converts UK stitch terminology cleanly', () => {
    const res = spokenToCrochetShorthand(
      'twenty four single crochet, six half double crochet',
      'UK'
    );
    expect(res).toEqual({ text: '24 dc, 6 htr', insertNextRow: false });
  });

  it('handles magic ring, skip, chain, and BLO/FLO modifiers', () => {
    expect(
      spokenToCrochetShorthand('magic ring six single crochet', 'US').text
    ).toBe('mr 6 sc');
    expect(
      spokenToCrochetShorthand('chain four comma skip fourteen back loop only', 'US').text
    ).toBe('ch 4, sk 14 BLO');
  });

  it('detects next row sentinel and row labels', () => {
    expect(spokenToCrochetShorthand('next row chain twelve', 'US')).toEqual({
      text: 'ch 12',
      insertNextRow: true,
    });
    expect(spokenToCrochetShorthand('row five twelve single crochet', 'US')).toEqual({
      text: 'R5: 12 sc',
      insertNextRow: false,
    });
  });
});
