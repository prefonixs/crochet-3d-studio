import { describe, expect, it } from 'vitest';
import { buildStitchGraph, parsePattern, solveStitchGraph } from '../index';

function assertAllFinite(arr: Float32Array) {
  for (let i = 0; i < arr.length; i += 1) {
    expect(Number.isFinite(arr[i])).toBe(true);
  }
}

describe('stitch graph builder & 3D spring solver', () => {
  it('builds and solves an amigurumi sphere with 3D volume and inc/dec topology', () => {
    const pattern = `
      R1: mr 6 sc (6)
      R2: 6 inc (12)
      R3: (sc, inc) x6 (18)
      R4: (2 sc, inc) x6 (24)
      R5-R7: 24 sc (24)
      R8: (2 sc, dec) x6 (18)
      R9: (sc, dec) x6 (12)
      R10: 6 dec (6)
    `;
    const parsed = parsePattern(pattern, 'US');
    const graph = buildStitchGraph(parsed);

    expect(graph.isInTheRound).toBe(true);
    expect(graph.rowCount).toBe(10);
    expect(graph.nodes).toHaveLength(168);
    expect(graph.maxRowStitches).toBe(24);

    // R2 increases produce pairs sharing a single parent in R1
    const r2Nodes = graph.nodes.filter((n) => n.rowIndex === 1);
    expect(r2Nodes).toHaveLength(12);
    expect(r2Nodes[0].parentIds).toHaveLength(1);
    expect(r2Nodes[0].parentIds).toEqual(r2Nodes[1].parentIds);

    // R10 decreases each consume 2 parents from R9
    const r10Nodes = graph.nodes.filter((n) => n.rowIndex === 9);
    expect(r10Nodes).toHaveLength(6);
    expect(r10Nodes[0].parentIds).toHaveLength(2);

    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);
    assertAllFinite(solved.tangents);
    assertAllFinite(solved.ups);

    // Check 3D volume: equator radius > pole radius and noticeable height
    const [minX, minY, minZ] = solved.bounds.min;
    const [maxX, maxY, maxZ] = solved.bounds.max;
    expect(maxY - minY).toBeGreaterThan(2);
    expect(maxX - minX).toBeGreaterThan(2);
    expect(maxZ - minZ).toBeGreaterThan(2);

    const rowRadius = (rowIdx: number) => {
      const rNodes = graph.nodes.filter((n) => n.rowIndex === rowIdx);
      let sum = 0;
      for (const n of rNodes) {
        const i3 = n.id * 3;
        sum += Math.hypot(solved.positions[i3], solved.positions[i3 + 2]);
      }
      return sum / rNodes.length;
    };

    expect(rowRadius(5)).toBeGreaterThan(rowRadius(0));
    expect(rowRadius(5)).toBeGreaterThan(rowRadius(9));

    // Symmetry check: equator round should be smoothly circular (not lumpy/pinched)
    const r5Radii = graph.nodes
      .filter((n) => n.rowIndex === 4)
      .map((n) => Math.hypot(solved.positions[n.id * 3], solved.positions[n.id * 3 + 2]));
    expect(Math.max(...r5Radii) - Math.min(...r5Radii)).toBeLessThan(0.35);
  });

  it('builds a flat coaster with outward radial growth', () => {
    const pattern = `
      R1: mr 6 sc
      R2: 6 inc
      R3: (sc, inc) x6
      R4: (2 sc, inc) x6
      R5: (3 sc, inc) x6
    `;
    const graph = buildStitchGraph(parsePattern(pattern, 'US'));
    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);

    const avgRadius = (rowIdx: number) => {
      const row = graph.nodes.filter((n) => n.rowIndex === rowIdx);
      return (
        row.reduce(
          (acc, n) => acc + Math.hypot(solved.positions[n.id * 3], solved.positions[n.id * 3 + 2]),
          0
        ) / row.length
      );
    };

    expect(avgRadius(4)).toBeGreaterThan(avgRadius(2));
    expect(avgRadius(2)).toBeGreaterThan(avgRadius(0));

    // Symmetry check: outer coaster round should be smoothly circular
    const r5Radii = graph.nodes
      .filter((n) => n.rowIndex === 4)
      .map((n) => Math.hypot(solved.positions[n.id * 3], solved.positions[n.id * 3 + 2]));
    expect(Math.max(...r5Radii) - Math.min(...r5Radii)).toBeLessThan(0.35);
  });

  it('preserves colors and vertical wall rise for a striped cup', () => {
    const pattern = `
      R1: mr 6 sc
      R2: 6 inc
      R3: (sc, inc) x6
      R4 (BLO): 18 sc
      R5-R6: [B] 18 sc
      R7-R8: [A] 18 sc
    `;
    const graph = buildStitchGraph(parsePattern(pattern, 'US'));
    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);

    const r5Colors = new Set(
      graph.nodes.filter((n) => n.rowIndex === 4).map((n) => n.colorKey)
    );
    const r7Colors = new Set(
      graph.nodes.filter((n) => n.rowIndex === 6).map((n) => n.colorKey)
    );
    expect(r5Colors).toEqual(new Set(['B']));
    expect(r7Colors).toEqual(new Set(['A']));

    const avgY = (rowIdx: number) => {
      const row = graph.nodes.filter((n) => n.rowIndex === rowIdx);
      return row.reduce((acc, n) => acc + solved.positions[n.id * 3 + 1], 0) / row.length;
    };
    expect(avgY(7)).toBeGreaterThan(avgY(3));
  });

  it('detects flat turned rows and solves cleanly without throwing', () => {
    const pattern = `
      R1: ch 10
      R2: 10 sc, turn
      R3: 10 sc, turn
      R4: 10 dc, turn
    `;
    const graph = buildStitchGraph(parsePattern(pattern, 'US'));
    expect(graph.isInTheRound).toBe(false);
    expect(graph.nodes).toHaveLength(40);
    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);
    assertAllFinite(solved.tangents);
    assertAllFinite(solved.ups);
  });

  it('handles mismatched/invalid patterns gracefully without throwing', () => {
    const pattern = `
      R1: mr 6 sc
      R2: 3 inc
      R3: 25 sc
      R4: invalidtoken 5 sc
    `;
    const graph = buildStitchGraph(parsePattern(pattern, 'US'));
    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);
    expect(graph.nodes.length).toBeGreaterThan(0);
  });

  it('solves 1,000+ stitches quickly on CPU', () => {
    const lines = ['R1: mr 12 sc', 'R2: 12 inc', 'R3: (sc, inc) x12', 'R4: (2 sc, inc) x12'];
    // R4 has 48 sts; add 24 rounds of 48 sc -> 1,152 more stitches (~1,248 total)
    lines.push('R5-R28: 48 sc');
    const graph = buildStitchGraph(parsePattern(lines.join('\n'), 'US'));
    expect(graph.nodes.length).toBeGreaterThan(1000);

    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);
    expect(solved.solveTimeMs).toBeLessThan(250);
  });

  it('extrudes the thumb gusset asymmetrically and leaves an open thumbhole on sk', () => {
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
    const graph = buildStitchGraph(parsePattern(glove, 'US'));
    const solved = solveStitchGraph(graph);
    assertAllFinite(solved.positions);

    // R16 (rowIndex 15) should have 4 unanchored chain-bridge stitches over the thumbhole
    const r16Nodes = graph.nodes.filter((n) => n.rowNumber === 16);
    expect(r16Nodes).toHaveLength(26);
    const bridgeNodes = r16Nodes.filter((n) => n.stitch === 'ch');
    expect(bridgeNodes).toHaveLength(4);
    for (const chNode of bridgeNodes) {
      expect(chNode.parentIds).toHaveLength(0);
    }

    // R15 (peak of thumb gusset) should extrude significantly further on the thumb arc
    // than on the opposite palm side (centered around R15 centroid vs wrist axis).
    const r1Nodes = graph.nodes.filter((n) => n.rowNumber === 1);
    let cuffCx = 0;
    let cuffCz = 0;
    for (const n of r1Nodes) {
      cuffCx += solved.positions[n.id * 3];
      cuffCz += solved.positions[n.id * 3 + 2];
    }
    cuffCx /= r1Nodes.length;
    cuffCz /= r1Nodes.length;

    const r15Nodes = graph.nodes.filter((n) => n.rowNumber === 15);
    const thumbRadii = r15Nodes
      .slice(0, 15)
      .map((n) =>
        Math.hypot(
          solved.positions[n.id * 3] - cuffCx,
          solved.positions[n.id * 3 + 2] - cuffCz
        )
      );
    const palmRadii = r15Nodes
      .slice(15)
      .map((n) =>
        Math.hypot(
          solved.positions[n.id * 3] - cuffCx,
          solved.positions[n.id * 3 + 2] - cuffCz
        )
      );
    const maxThumbR = Math.max(...thumbRadii);
    const avgPalmR = palmRadii.reduce((a, b) => a + b, 0) / palmRadii.length;
    expect(maxThumbR - avgPalmR).toBeGreaterThan(1.2);

    // Anti-pinch spacing checks: no piled-up stitches on R15 gusset peak or R17 palm
    const minAdjDistance = (rowNum: number) => {
      const rNodes = graph.nodes.filter((n) => n.rowNumber === rowNum);
      let minD = Infinity;
      for (let i = 0; i < rNodes.length; i += 1) {
        const a = rNodes[i].id * 3;
        const b = rNodes[(i + 1) % rNodes.length].id * 3;
        const d = Math.hypot(
          solved.positions[a] - solved.positions[b],
          solved.positions[a + 1] - solved.positions[b + 1],
          solved.positions[a + 2] - solved.positions[b + 2]
        );
        if (d < minD) minD = d;
      }
      return minD;
    };
    expect(minAdjDistance(15)).toBeGreaterThan(0.5);
    expect(minAdjDistance(17)).toBeGreaterThan(0.5);
  });
});
