import { describe, expect, it } from 'vitest';
import {
  buildStitchGraph,
  buildTrackerRows,
  computeStitchIndexFromChecklist,
  parsePattern,
  syncChecklistToStitchIndex,
} from '../index';

describe('trackerSteps engine', () => {
  it('expands row ranges and aligns rowIndex identically with buildStitchGraph', () => {
    const pattern = `
      # Comment line
      R1: mr 6 sc
      R2: 6 inc
      R3-R5: 12 sc
    `;
    const parsed = parsePattern(pattern, 'US');
    const graph = buildStitchGraph(parsed);
    const trackerRows = buildTrackerRows(parsed);

    expect(trackerRows).toHaveLength(graph.rowCount);
    expect(trackerRows.map((r) => r.label)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
    expect(trackerRows.map((r) => r.rowIndex)).toEqual([0, 1, 2, 3, 4]);
    expect(trackerRows[4].totalStitches).toBe(12);
  });

  it('expands repeats into indexed checklist steps with accurate stitch ranges', () => {
    const parsed = parsePattern('R1: mr 6 sc\nR2: (3 sc, inc) x6', 'US');
    const rows = buildTrackerRows(parsed);
    const r2 = rows[1];

    expect(r2.steps).toHaveLength(6);
    expect(r2.totalStitches).toBe(30);
    expect(r2.steps[0]).toMatchObject({
      label: 'Repeat 1/6 · 3 sc, inc',
      startStitch: 0,
      endStitch: 5,
      stitchCount: 5,
      isRepeat: true,
      repeatIndex: 1,
      repeatTotal: 6,
    });
    expect(r2.steps[5]).toMatchObject({
      startStitch: 25,
      endStitch: 30,
      repeatIndex: 6,
      repeatTotal: 6,
    });
  });

  it('preserves tapestry colorwork tags and 0-stitch skip steps without shifting ranges', () => {
    const parsed = parsePattern(
      'R1: [K] 8 sc, [W] 1 sc, [K] 5 sc\nR2: [K] 2 sc, ch 4, sk 14, 12 sc',
      'US'
    );
    const rows = buildTrackerRows(parsed);

    expect(rows[0].steps.map((s) => s.colorKey)).toEqual(['K', 'W', 'K']);
    expect(rows[0].steps.map((s) => s.stitchCount)).toEqual([8, 1, 5]);

    const r2 = rows[1];
    expect(r2.totalStitches).toBe(18);
    expect(r2.steps[2]).toMatchObject({
      stitchCount: 0,
      startStitch: 6,
      endStitch: 6,
    });
    expect(r2.steps[3]).toMatchObject({
      startStitch: 6,
      endStitch: 18,
      stitchCount: 12,
    });
  });

  it('syncs stitch index and repeat checklist bidirectionally', () => {
    const parsed = parsePattern('R1: (2 sc, inc) x4', 'US');
    const row = buildTrackerRows(parsed)[0]; // 4 repeats of 4 sts = 16 sts

    const synced = syncChecklistToStitchIndex(row, 9, { 'r99:s0': true });
    expect(synced['r99:s0']).toBe(true); // unrelated row keys preserved
    expect(synced[row.steps[0].key]).toBe(true);
    expect(synced[row.steps[1].key]).toBe(true);
    expect(synced[row.steps[2].key]).toBeUndefined();

    expect(computeStitchIndexFromChecklist(row, synced)).toBe(8);

    const toggled = { ...synced, [row.steps[2].key]: true };
    expect(computeStitchIndexFromChecklist(row, toggled)).toBe(12);
  });
});
