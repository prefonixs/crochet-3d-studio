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
export {
  cloneMotifGrid,
  compileTapestryRowRuns,
  createDefaultBuilderConfig,
  generateParametricPattern,
  MOTIF_HEIGHT,
  MOTIF_PRESETS,
  MOTIF_WIDTH,
} from './patternBuilder';
export type {
  BuilderShape,
  BuilderStitch,
  MotifPresetId,
  PatternBuilderConfig,
  StripeMode,
  TapestryGrid,
} from './patternBuilder';
export { solveStitchGraph } from './solver3d';
export {
  buildTrackerRows,
  computeStitchIndexFromChecklist,
  syncChecklistToStitchIndex,
} from './trackerSteps';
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
  TrackerRepeatStep,
  TrackerRow,
  ValidationDiagnostic,
  ValidationResult,
} from './types';
