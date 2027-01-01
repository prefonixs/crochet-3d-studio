import type {
  ParsedPattern,
  RowValidationSummary,
  ValidationDiagnostic,
  ValidationResult,
} from './types';

function getWorstStatus(
  diagnostics: ValidationDiagnostic[]
): 'ok' | 'warning' | 'error' {
  if (diagnostics.some((d) => d.severity === 'error')) return 'error';
  if (diagnostics.some((d) => d.severity === 'warning')) return 'warning';
  return 'ok';
}

export function validatePattern(parsed: ParsedPattern): ValidationResult {
  const diagnostics: ValidationDiagnostic[] = [...parsed.parseDiagnostics];
  const rowSummaries: RowValidationSummary[] = [];

  if (parsed.rows.length === 0) {
    const hasErrors = diagnostics.some((d) => d.severity === 'error');
    return {
      status: hasErrors ? 'invalid' : 'empty',
      isValid: !hasErrors,
      diagnostics,
      rowSummaries,
      totals: {
        rows: 0,
        stitches: 0,
        maxRowStitches: 0,
        colorsUsed: [],
      },
    };
  }

  let previousProduced: number | null = null;
  let previousLabel: string | null = null;
  let totalRows = 0;
  let totalStitches = 0;
  let maxRowStitches = 0;
  const allColors: string[] = [];

  for (const row of parsed.rows) {
    const rowDiagnostics: ValidationDiagnostic[] = [];
    const expectedConsumed = row.isFoundation ? 0 : previousProduced;
    const rowCount = Math.max(1, row.rowEnd - row.rowStart + 1);

    if (row.instructions.length === 0 && row.produced === 0) {
      rowDiagnostics.push({
        severity: 'warning',
        code: 'EMPTY_ROW',
        lineNumber: row.lineNumber,
        rowLabel: row.label,
        message: `${row.label} has no stitches.`,
      });
    } else if (previousProduced === null) {
      if (!row.isFoundation && row.consumed > 0) {
        rowDiagnostics.push({
          severity: 'warning',
          code: 'MISSING_FOUNDATION',
          lineNumber: row.lineNumber,
          rowLabel: row.label,
          message: `${row.label} starts without a magic ring (mr) or foundation chain (ch).`,
        });
      }
    } else if (!row.isFoundation && row.consumed !== previousProduced) {
      const diff = previousProduced - row.consumed;
      const detail =
        diff > 0
          ? `${diff} unworked stitch${diff === 1 ? '' : 'es'}`
          : `short by ${Math.abs(diff)} stitch${Math.abs(diff) === 1 ? '' : 'es'}`;
      rowDiagnostics.push({
        severity: 'error',
        code: 'STITCH_COUNT_MISMATCH',
        lineNumber: row.lineNumber,
        rowLabel: row.label,
        message: `${row.label} consumes ${row.consumed} sts, but ${previousLabel} produced ${previousProduced} sts (${detail}).`,
      });
    }

    // Multi-row range check: repeated rounds must keep stitch count constant
    if (row.rowEnd > row.rowStart && !row.isFoundation && row.consumed !== row.produced) {
      rowDiagnostics.push({
        severity: 'error',
        code: 'RANGE_COUNT_DRIFT',
        lineNumber: row.lineNumber,
        rowLabel: row.label,
        message: `${row.label} repeats across ${rowCount} rounds, but consumes ${row.consumed} sts and produces ${row.produced} sts. Expand the rounds so each stitch count matches.`,
      });
    }

    if (row.declaredCount !== undefined && row.produced !== row.declaredCount) {
      rowDiagnostics.push({
        severity: 'error',
        code: 'DECLARED_COUNT_MISMATCH',
        lineNumber: row.lineNumber,
        rowLabel: row.label,
        message: `${row.label} declares (${row.declaredCount}) sts, but the instructions produce ${row.produced} sts.`,
      });
    }

    diagnostics.push(...rowDiagnostics);

    // Determine row summary status combining parse diagnostics for this line
    const lineDiagnostics = diagnostics.filter((d) => d.lineNumber === row.lineNumber);
    rowSummaries.push({
      lineNumber: row.lineNumber,
      label: row.label,
      rowStart: row.rowStart,
      rowEnd: row.rowEnd,
      consumed: row.consumed,
      produced: row.produced,
      expectedConsumed,
      declaredCount: row.declaredCount,
      status: getWorstStatus(lineDiagnostics),
      colorsUsed: row.colorsUsed,
    });

    totalRows += rowCount;
    totalStitches += row.produced * rowCount;
    if (row.produced > maxRowStitches) maxRowStitches = row.produced;
    for (const c of row.colorsUsed) {
      if (!allColors.includes(c)) allColors.push(c);
    }

    previousProduced = row.produced;
    previousLabel = row.rowEnd > row.rowStart ? `R${row.rowEnd}` : row.label;
  }

  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  const hasWarnings = diagnostics.some((d) => d.severity === 'warning');

  return {
    status: hasErrors ? 'invalid' : hasWarnings ? 'warnings' : 'valid',
    isValid: !hasErrors,
    diagnostics,
    rowSummaries,
    totals: {
      rows: totalRows,
      stitches: totalStitches,
      maxRowStitches,
      colorsUsed: allColors,
    },
  };
}
