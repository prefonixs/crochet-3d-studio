import type { Terminology } from '../db/types';
import { parsePattern } from './parser';
import { validatePattern } from './validator';
import type { ParsedPattern, ValidationResult } from './types';

export function analyzePattern(
  sourceText: string,
  terminology: Terminology
): { parsed: ParsedPattern; validation: ValidationResult } {
  const parsed = parsePattern(sourceText, terminology);
  const validation = validatePattern(parsed);
  return { parsed, validation };
}

export { buildStitchGraph, getStitchHeight } from './graphBuilder';
export { parsePattern } from './parser';
export { solveStitchGraph } from './solver3d';
export { validatePattern } from './validator';
export type {
  BaseStitch,
  CanonicalStitch,
  ColorChangeAst,
  DiagnosticSeverity,
  LoopMode,
  ParsedPattern,
  PatternInstructionAst,
  PatternRowAst,
  PatternTotals,
  RepeatNodeAst,
  RowValidationSummary,
  SolvedBounds,
  SolvedMesh,
  SpringEdge,
  StitchGraph,
  StitchNode,
  StitchNodeAst,
  ValidationDiagnostic,
  ValidationResult,
} from './types';
