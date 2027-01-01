import type {
  BackupPayload,
  CreateProjectInput,
  CreateProjectResult,
  ImportSummary,
  Pattern,
  Progress,
  Project,
  UpdateProjectInput,
} from './types';

export interface ListOptions {
  includeDeleted?: boolean;
}

/**
 * Persistence boundary for Crochet 3D Studio.
 * All UI components, pages, and engine modules must depend on this interface
 * rather than importing Dexie or IndexedDB directly so a cloud-sync backend
 * can be swapped in during v2.
 */
export interface StorageRepository {
  listProjects(options?: ListOptions): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(input: CreateProjectInput): Promise<CreateProjectResult>;
  renameProject(id: string, name: string): Promise<Project>;
  updateProject(id: string, patch: UpdateProjectInput): Promise<Project>;
  softDeleteProject(id: string): Promise<void>;
  restoreProject(id: string): Promise<void>;
  permanentlyDeleteProject(id: string): Promise<void>;

  listPatterns(projectId: string, options?: ListOptions): Promise<Pattern[]>;
  savePattern(pattern: Pattern): Promise<Pattern>;

  getProgress(patternId: string): Promise<Progress | undefined>;
  saveProgress(progress: Progress): Promise<Progress>;

  exportBackup(): Promise<BackupPayload>;
  importBackup(payload: unknown): Promise<ImportSummary>;
}
