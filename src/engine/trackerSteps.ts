import type {
  ParsedPattern,
  PatternInstructionAst,
  TrackerRepeatStep,
  TrackerRow,
} from './types';

const INLINE_COMMENT_REGEX = /\s*\/\/.*$/;
const ROW_PREFIX_STRIP_REGEX =
  /^(?:(?:r|row|round|rnd)\s*)?\d+(?:\s*(?:-|–|to)\s*(?:(?:r|row|round|rnd)\s*)?\d+)?(?:\s*\(?\s*(?:blo|flo)\s*\)?)?\s*:\s*/i;

function extractRawBody(rawLine: string): string {
  const withoutComment = rawLine.replace(INLINE_COMMENT_REGEX, '').trim();
  const stripped = withoutComment.replace(ROW_PREFIX_STRIP_REGEX, '').trim();
  return stripped || withoutComment;
}

function countProduced(items: PatternInstructionAst[]): number {
  let total = 0;
  for (const item of items) {
    if (item.type === 'stitch') {
      total += item.producesPerUnit * item.count;
    } else if (item.type === 'repeat') {
      total += countProduced(item.items) * item.times;
    }
  }
  return total;
}

function hasAnyProducedOp(items: PatternInstructionAst[]): boolean {
  for (const item of items) {
    if (item.type === 'stitch') return true;
    if (item.type === 'repeat' && hasAnyProducedOp(item.items)) return true;
  }
  return false;
}

function findPrimaryColor(items: PatternInstructionAst[], fallback: string): string {
  for (const item of items) {
    if (item.type === 'stitch' && item.producesPerUnit > 0) return item.colorKey;
    if (item.type === 'repeat') {
      const inner = findPrimaryColor(item.items, '');
      if (inner) return inner;
    }
  }
  return fallback;
}

function summarizeInstructions(items: PatternInstructionAst[]): string {
  const parts: string[] = [];
  for (const item of items) {
    if (item.type === 'color') continue;
    if (item.type === 'stitch') {
      parts.push(item.raw);
    } else {
      const inner = summarizeInstructions(item.items);
      if (inner) {
        parts.push(item.times > 1 ? `(${inner}) x${item.times}` : inner);
      }
    }
  }
  return parts.join(', ');
}

export function buildTrackerRows(parsed: ParsedPattern): TrackerRow[] {
  const rows: TrackerRow[] = [];
  let rowIndex = 0;

  for (const rowAst of parsed.rows) {
    // Match graphBuilder.ts's exact rowIndex sequence by skipping zero-op rows
    if (!hasAnyProducedOp(rowAst.instructions)) {
      continue;
    }

    const rawBody = extractRawBody(rowAst.rawLine);
    const rowSpan = Math.max(1, rowAst.rowEnd - rowAst.rowStart + 1);

    for (let offset = 0; offset < rowSpan; offset += 1) {
      const rowNumber = rowAst.rowStart + offset;
      const label = rowSpan > 1 ? `R${rowNumber}` : rowAst.label;
      const steps: TrackerRepeatStep[] = [];
      let cursor = 0;
      let stepIdx = 0;

      for (const item of rowAst.instructions) {
        if (item.type === 'color') continue;

        if (item.type === 'repeat' && item.times > 1) {
          const perRepeatSts = countProduced(item.items);
          const summary = summarizeInstructions(item.items) || 'repeat';
          const colorKey = findPrimaryColor(
            item.items,
            item.colorKey ?? rowAst.colorsUsed[0] ?? 'A'
          );

          for (let r = 1; r <= item.times; r += 1) {
            steps.push({
              key: `r${rowIndex}:s${stepIdx}`,
              label: `Repeat ${r}/${item.times} · ${summary}`,
              colorKey,
              startStitch: cursor,
              endStitch: cursor + perRepeatSts,
              stitchCount: perRepeatSts,
              isRepeat: true,
              repeatIndex: r,
              repeatTotal: item.times,
            });
            cursor += perRepeatSts;
            stepIdx += 1;
          }
        } else if (item.type === 'repeat') {
          const sts = countProduced(item.items);
          const summary = summarizeInstructions(item.items) || 'step';
          const colorKey = findPrimaryColor(
            item.items,
            item.colorKey ?? rowAst.colorsUsed[0] ?? 'A'
          );
          steps.push({
            key: `r${rowIndex}:s${stepIdx}`,
            label: summary,
            colorKey,
            startStitch: cursor,
            endStitch: cursor + sts,
            stitchCount: sts,
            isRepeat: false,
          });
          cursor += sts;
          stepIdx += 1;
        } else if (item.producesPerUnit === 0) {
          // Skip instructions (`sk 14`) stay visible as 0-stitch checklist reminders
          steps.push({
            key: `r${rowIndex}:s${stepIdx}`,
            label: `${item.raw} (skip)`,
            colorKey: item.colorKey,
            startStitch: cursor,
            endStitch: cursor,
            stitchCount: 0,
            isRepeat: false,
          });
          stepIdx += 1;
        } else {
          const sts = item.producesPerUnit * item.count;
          steps.push({
            key: `r${rowIndex}:s${stepIdx}`,
            label: item.raw,
            colorKey: item.colorKey,
            startStitch: cursor,
            endStitch: cursor + sts,
            stitchCount: sts,
            isRepeat: false,
          });
          cursor += sts;
          stepIdx += 1;
        }
      }

      rows.push({
        rowIndex,
        rowNumber,
        label,
        sourceLine: rowAst.lineNumber,
        rawBody,
        totalStitches: cursor,
        colorsUsed: rowAst.colorsUsed,
        steps,
      });

      rowIndex += 1;
    }
  }

  return rows;
}

export function computeStitchIndexFromChecklist(
  row: TrackerRow,
  completedRepeats: Record<string, boolean>
): number {
  let completed = 0;
  for (const step of row.steps) {
    if (completedRepeats[step.key]) {
      completed += step.stitchCount;
    }
  }
  return Math.max(0, Math.min(row.totalStitches, completed));
}

export function syncChecklistToStitchIndex(
  row: TrackerRow,
  stitchIndex: number,
  prevCompleted: Record<string, boolean>
): Record<string, boolean> {
  const next: Record<string, boolean> = { ...prevCompleted };
  const clamped = Math.max(0, Math.min(row.totalStitches, stitchIndex));

  for (const step of row.steps) {
    const done =
      step.stitchCount > 0
        ? step.endStitch <= clamped
        : clamped > step.startStitch || (clamped === row.totalStitches && row.totalStitches > 0);
    if (done) {
      next[step.key] = true;
    } else {
      delete next[step.key];
    }
  }

  return next;
}
