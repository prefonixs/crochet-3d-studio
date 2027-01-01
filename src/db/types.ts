export type Terminology = 'US' | 'UK';

export interface SyncableEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  version: number;
}

export interface Project extends SyncableEntity {
  name: string;
  description?: string;
  terminology: Terminology;
  defaultColor: string;
}

export interface Pattern extends SyncableEntity {
  projectId: string;
  partName: string;
  sourceText: string;
  yarnPalette: Record<string, string>;
}

export interface Progress extends SyncableEntity {
  projectId: string;
  patternId: string;
  currentRowIndex: number;
  currentStitchIndex: number;
  completedRepeats: Record<string, boolean>;
  notes?: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  terminology: Terminology;
  defaultColor: string;
  initialPatternText?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  terminology?: Terminology;
  defaultColor?: string;
}

export interface CreateProjectResult {
  project: Project;
  pattern: Pattern;
  progress: Progress;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'crochet-3d-studio';
  exportedAt: string;
  data: {
    projects: Project[];
    patterns: Pattern[];
    progress: Progress[];
  };
}

export interface EntityImportCounts {
  inserted: number;
  updated: number;
  skipped: number;
}

export interface ImportSummary {
  projects: EntityImportCounts;
  patterns: EntityImportCounts;
  progress: EntityImportCounts;
}
