import type { Terminology } from '../db/types';

export type BaseStitch = 'sc' | 'hdc' | 'dc' | 'tr' | 'dtr';

export type CanonicalStitch =
  | BaseStitch
  | 'sl_st'
  | 'ch'
  | 'sk'
  | 'inc'
  | 'inc3'
  | 'dec'
  | 'dec3';

export type LoopMode = 'both' | 'blo' | 'flo';

export interface StitchNodeAst {
  type: 'stitch';
  raw: string;
  stitch: CanonicalStitch;
  baseStitch?: BaseStitch;
  count: number;
  consumesPerUnit: number;
  producesPerUnit: number;
  loop: LoopMode;
  colorKey: string;
}

export interface RepeatNodeAst {
  type: 'repeat';
  items: PatternInstructionAst[];
  times: number;
  colorKey?: string;
}

export interface ColorChangeAst {
  type: 'color';
  colorKey: string;
}

export type PatternInstructionAst = StitchNodeAst | RepeatNodeAst | ColorChangeAst;

export interface PatternRowAst {
  lineNumber: number;
  rawLine: string;
  label: string;
  rowStart: number;
  rowEnd: number;
  isMagicRing: boolean;
  isFoundation: boolean;
  joined: boolean;
  turned: boolean;
  loopDefault: LoopMode;
  instructions: PatternInstructionAst[];
  declaredCount?: number;
  consumed: number;
  produced: number;
  colorsUsed: string[];
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface ValidationDiagnostic {
  severity: DiagnosticSeverity;
  code: string;
  lineNumber: number;
  rowLabel?: string;
  column?: number;
  message: string;
}

export interface RowValidationSummary {
  lineNumber: number;
  label: string;
  rowStart: number;
  rowEnd: number;
  consumed: number;
  produced: number;
  expectedConsumed: number | null;
  declaredCount?: number;
  status: 'ok' | 'warning' | 'error';
  colorsUsed: string[];
}

export interface ParsedPattern {
  terminology: Terminology;
  rows: PatternRowAst[];
  parseDiagnostics: ValidationDiagnostic[];
  paletteDeclarations: Record<string, string>;
}

export interface PatternTotals {
  rows: number;
  stitches: number;
  maxRowStitches: number;
  colorsUsed: string[];
}

export interface ValidationResult {
  status: 'empty' | 'valid' | 'warnings' | 'invalid';
  isValid: boolean;
  diagnostics: ValidationDiagnostic[];
  rowSummaries: RowValidationSummary[];
  totals: PatternTotals;
}

export interface StitchNode {
  id: number;
  rowIndex: number;
  rowNumber: number;
  rowLabel: string;
  sourceLine: number;
  stitchIndexInRow: number;
  stitch: CanonicalStitch;
  baseStitch?: BaseStitch;
  height: number;
  loop: LoopMode;
  colorKey: string;
  parentIds: number[];
  prevInRowId: number | null;
  nextInRowId: number | null;
}

export interface SpringEdge {
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
  kind: 'horizontal' | 'vertical' | 'bend';
}

export interface StitchGraph {
  nodes: StitchNode[];
  edges: SpringEdge[];
  rowCount: number;
  isInTheRound: boolean;
  maxRowStitches: number;
}

export interface SolvedBounds {
  min: [number, number, number];
  max: [number, number, number];
  radius: number;
}

export interface SolvedMesh {
  positions: Float32Array;
  tangents: Float32Array;
  ups: Float32Array;
  bounds: SolvedBounds;
  iterations: number;
  solveTimeMs: number;
}

export interface TrackerRepeatStep {
  key: string;
  label: string;
  colorKey: string;
  startStitch: number;
  endStitch: number;
  stitchCount: number;
  isRepeat: boolean;
  repeatIndex?: number;
  repeatTotal?: number;
}

export interface TrackerRow {
  rowIndex: number;
  rowNumber: number;
  label: string;
  sourceLine: number;
  rawBody: string;
  totalStitches: number;
  colorsUsed: string[];
  steps: TrackerRepeatStep[];
}
