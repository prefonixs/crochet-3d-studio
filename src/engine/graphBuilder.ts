import type {
  BaseStitch,
  CanonicalStitch,
  LoopMode,
  ParsedPattern,
  PatternInstructionAst,
  SpringEdge,
  StitchGraph,
  StitchNode,
} from './types';

const STITCH_HEIGHTS: Record<CanonicalStitch, number> = {
  sl_st: 0.55,
  ch: 0.75,
  sc: 1.0,
  hdc: 1.45,
  dc: 2.0,
  tr: 2.8,
  dtr: 3.5,
  inc: 1.0,
  inc3: 1.0,
  dec: 1.0,
  dec3: 1.0,
};

export function getStitchHeight(
  stitch: CanonicalStitch,
  baseStitch?: BaseStitch
): number {
  if (
    (stitch === 'inc' || stitch === 'inc3' || stitch === 'dec' || stitch === 'dec3') &&
    baseStitch
  ) {
    return STITCH_HEIGHTS[baseStitch];
  }
  return STITCH_HEIGHTS[stitch];
}

interface StitchOp {
  stitch: CanonicalStitch;
  baseStitch?: BaseStitch;
  consumes: number;
  produces: number;
  loop: LoopMode;
  colorKey: string;
  height: number;
}

function flattenInstructions(items: PatternInstructionAst[], out: StitchOp[]): void {
  for (const item of items) {
    if (item.type === 'color') {
      continue;
    }
    if (item.type === 'stitch') {
      const height = getStitchHeight(item.stitch, item.baseStitch);
      for (let i = 0; i < item.count; i += 1) {
        out.push({
          stitch: item.stitch,
          baseStitch: item.baseStitch,
          consumes: item.consumesPerUnit,
          produces: item.producesPerUnit,
          loop: item.loop,
          colorKey: item.colorKey,
          height,
        });
      }
    } else {
      for (let t = 0; t < item.times; t += 1) {
        flattenInstructions(item.items, out);
      }
    }
  }
}

export function buildStitchGraph(parsed: ParsedPattern): StitchGraph {
  const nodes: StitchNode[] = [];
  const edges: SpringEdge[] = [];

  if (parsed.rows.length === 0) {
    return {
      nodes,
      edges,
      rowCount: 0,
      isInTheRound: true,
      maxRowStitches: 0,
    };
  }

  const hasRoundSignal = parsed.rows.some((r) => r.isMagicRing || r.joined);
  const hasTurnedSignal = parsed.rows.some((r) => r.turned);
  const isInTheRound = hasRoundSignal || !hasTurnedSignal;

  let rowIndex = 0;
  let prevRowIds: number[] = [];
  let maxRowStitches = 0;

  for (const rowAst of parsed.rows) {
    const ops: StitchOp[] = [];
    flattenInstructions(rowAst.instructions, ops);

    if (ops.length === 0) {
      continue;
    }

    const rowSpan = Math.max(1, rowAst.rowEnd - rowAst.rowStart + 1);

    for (let offset = 0; offset < rowSpan; offset += 1) {
      const rowNumber = rowAst.rowStart + offset;
      const rowLabel = rowSpan > 1 ? `R${rowNumber}` : rowAst.label;
      const currentRowIds: number[] = [];

      // On alternating flat turned rows, traverse the previous row in reverse order
      const isReversed = !isInTheRound && rowIndex % 2 === 1;
      const parentCount = prevRowIds.length;
      let parentCursor = 0;

      const pickParentId = (idx: number): number | null => {
        if (parentCount === 0) return null;
        const wrapped = ((idx % parentCount) + parentCount) % parentCount;
        const mapped = isReversed ? parentCount - 1 - wrapped : wrapped;
        return prevRowIds[mapped];
      };

      const isFoundationRow = rowAst.isFoundation && offset === 0;

      for (const op of ops) {
        const opParentIds: number[] = [];

        if (!isFoundationRow && parentCount > 0) {
          const consumeCount = Math.max(0, op.consumes);
          if (consumeCount > 0) {
            for (let c = 0; c < consumeCount; c += 1) {
              const pid = pickParentId(parentCursor + c);
              if (pid !== null && !opParentIds.includes(pid)) {
                opParentIds.push(pid);
              }
            }
            parentCursor += consumeCount;
          } else {
            // Chains/zero-consume stitches anchor near the current cursor position
            const pid = pickParentId(Math.max(0, parentCursor - 1));
            if (pid !== null) opParentIds.push(pid);
          }
        }

        const produceCount = Math.max(1, op.produces);
        for (let p = 0; p < produceCount; p += 1) {
          const id = nodes.length;
          const node: StitchNode = {
            id,
            rowIndex,
            rowNumber,
            rowLabel,
            sourceLine: rowAst.lineNumber,
            stitchIndexInRow: currentRowIds.length,
            stitch: op.stitch,
            baseStitch: op.baseStitch,
            height: op.height,
            loop: op.loop,
            colorKey: op.colorKey,
            parentIds: opParentIds,
            prevInRowId: null,
            nextInRowId: null,
          };
          nodes.push(node);
          currentRowIds.push(id);
        }
      }

      if (currentRowIds.length > maxRowStitches) {
        maxRowStitches = currentRowIds.length;
      }

      // Link horizontal neighbors within the row
      const n = currentRowIds.length;
      for (let i = 0; i < n; i += 1) {
        const currId = currentRowIds[i];
        const nextId = i + 1 < n ? currentRowIds[i + 1] : isInTheRound && n >= 3 ? currentRowIds[0] : null;
        if (nextId !== null) {
          nodes[currId].nextInRowId = nextId;
          nodes[nextId].prevInRowId = currId;
          edges.push({
            a: currId,
            b: nextId,
            restLength: 1.0,
            stiffness: 1.0,
            kind: 'horizontal',
          });
        }
      }

      // Link vertical parent edges & light shear/bend edges for structural volume
      for (let i = 0; i < n; i += 1) {
        const curr = nodes[currentRowIds[i]];
        for (const pid of curr.parentIds) {
          edges.push({
            a: curr.id,
            b: pid,
            restLength: curr.height,
            stiffness: 1.0,
            kind: 'vertical',
          });

          const parent = nodes[pid];
          // Diagonal shear edge to parent's next neighbor prevents torsional collapse
          if (parent.nextInRowId !== null) {
            edges.push({
              a: curr.id,
              b: parent.nextInRowId,
              restLength: Math.hypot(1.0, curr.height),
              stiffness: 0.16,
              kind: 'bend',
            });
          }

          // Grandparent bend edge preserves smooth curvature on domes/spheres
          if (parent.parentIds.length > 0) {
            const gpId = parent.parentIds[0];
            const gp = nodes[gpId];
            edges.push({
              a: curr.id,
              b: gpId,
              restLength: curr.height + gp.height,
              stiffness: 0.14,
              kind: 'bend',
            });
          }
        }
      }

      prevRowIds = currentRowIds;
      rowIndex += 1;
    }
  }

  return {
    nodes,
    edges,
    rowCount: rowIndex,
    isInTheRound,
    maxRowStitches,
  };
}
