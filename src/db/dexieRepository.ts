import type { CrochetStudioDB } from './dexie';
import type { ListOptions, StorageRepository } from './repository';
import type {
  BackupPayload,
  CreateProjectInput,
  CreateProjectResult,
  EntityImportCounts,
  ImportSummary,
  Pattern,
  Progress,
  Project,
  SyncableEntity,
  UpdateProjectInput,
} from './types';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeProjectName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Project name cannot be empty.');
  }
  return trimmed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidSyncableBase(item: unknown): item is SyncableEntity {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.createdAt === 'string' &&
    typeof item.updatedAt === 'string' &&
    (item.deletedAt === null || typeof item.deletedAt === 'string') &&
    typeof item.version === 'number' &&
    Number.isFinite(item.version) &&
    item.version >= 1
  );
}

function isValidProject(item: unknown): item is Project {
  if (!isValidSyncableBase(item)) return false;
  const r = item as unknown as Record<string, unknown>;
  return (
    typeof r.name === 'string' &&
    (r.terminology === 'US' || r.terminology === 'UK') &&
    typeof r.defaultColor === 'string'
  );
}

function isValidPattern(item: unknown): item is Pattern {
  if (!isValidSyncableBase(item)) return false;
  const r = item as unknown as Record<string, unknown>;
  return (
    typeof r.projectId === 'string' &&
    typeof r.partName === 'string' &&
    typeof r.sourceText === 'string' &&
    isRecord(r.yarnPalette)
  );
}

function isValidProgress(item: unknown): item is Progress {
  if (!isValidSyncableBase(item)) return false;
  const r = item as unknown as Record<string, unknown>;
  return (
    typeof r.projectId === 'string' &&
    typeof r.patternId === 'string' &&
    typeof r.currentRowIndex === 'number' &&
    typeof r.currentStitchIndex === 'number' &&
    isRecord(r.completedRepeats)
  );
}

function parseBackupPayload(payload: unknown): BackupPayload {
  if (!isRecord(payload)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }
  if (payload.schemaVersion !== 1 || payload.app !== 'crochet-3d-studio') {
    throw new Error(
      'Unsupported backup format: expected a Crochet 3D Studio v1 backup file.'
    );
  }
  if (!isRecord(payload.data)) {
    throw new Error('Invalid backup file: missing "data" section.');
  }
  const { projects, patterns, progress } = payload.data;
  if (!Array.isArray(projects) || !Array.isArray(patterns) || !Array.isArray(progress)) {
    throw new Error(
      'Invalid backup file: "projects", "patterns", and "progress" must be arrays.'
    );
  }
  if (!projects.every(isValidProject)) {
    throw new Error('Invalid backup file: one or more project records are malformed.');
  }
  if (!patterns.every(isValidPattern)) {
    throw new Error('Invalid backup file: one or more pattern records are malformed.');
  }
  if (!progress.every(isValidProgress)) {
    throw new Error('Invalid backup file: one or more progress records are malformed.');
  }

  return {
    schemaVersion: 1,
    app: 'crochet-3d-studio',
    exportedAt: typeof payload.exportedAt === 'string' ? payload.exportedAt : nowIso(),
    data: { projects, patterns, progress },
  };
}

function isIncomingNewer(incoming: SyncableEntity, existing: SyncableEntity): boolean {
  if (incoming.version > existing.version) return true;
  if (incoming.version === existing.version && incoming.updatedAt > existing.updatedAt) {
    return true;
  }
  return false;
}

interface MergeableTable<T extends SyncableEntity> {
  get(key: string): Promise<T | undefined>;
  add(item: T): Promise<unknown>;
  put(item: T): Promise<unknown>;
}

async function mergeTableById<T extends SyncableEntity>(
  table: MergeableTable<T>,
  incomingItems: T[]
): Promise<EntityImportCounts> {
  const counts: EntityImportCounts = { inserted: 0, updated: 0, skipped: 0 };

  for (const incoming of incomingItems) {
    const existing = await table.get(incoming.id);
    if (!existing) {
      await table.add(incoming);
      counts.inserted += 1;
    } else if (isIncomingNewer(incoming, existing)) {
      await table.put(incoming);
      counts.updated += 1;
    } else {
      counts.skipped += 1;
    }
  }

  return counts;
}

export class DexieStorageRepository implements StorageRepository {
  private readonly db: CrochetStudioDB;

  constructor(db: CrochetStudioDB) {
    this.db = db;
  }

  async listProjects(options?: ListOptions): Promise<Project[]> {
    const includeDeleted = options?.includeDeleted ?? false;
    const all = await this.db.projects.toArray();
    const filtered = includeDeleted
      ? all
      : all.filter((project) => project.deletedAt === null);

    return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.db.projects.get(id);
  }

  async createProject(input: CreateProjectInput): Promise<CreateProjectResult> {
    const name = normalizeProjectName(input.name);
    const now = nowIso();
    const projectId = createId();
    const patternId = createId();
    const progressId = createId();

    const project: Project = {
      id: projectId,
      name,
      description: input.description?.trim() || undefined,
      terminology: input.terminology,
      defaultColor: input.defaultColor,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    };

    const pattern: Pattern = {
      id: patternId,
      projectId,
      partName: 'Main',
      sourceText: input.initialPatternText ?? '',
      yarnPalette: { A: input.defaultColor },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    };

    const progress: Progress = {
      id: progressId,
      projectId,
      patternId,
      currentRowIndex: 0,
      currentStitchIndex: 0,
      completedRepeats: {},
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      version: 1,
    };

    await this.db.transaction(
      'rw',
      [this.db.projects, this.db.patterns, this.db.progress],
      async () => {
        await this.db.projects.add(project);
        await this.db.patterns.add(pattern);
        await this.db.progress.add(progress);
      }
    );

    return { project, pattern, progress };
  }

  async renameProject(id: string, name: string): Promise<Project> {
    return this.updateProject(id, { name });
  }

  async updateProject(id: string, patch: UpdateProjectInput): Promise<Project> {
    return this.db.transaction('rw', [this.db.projects], async () => {
      const existing = await this.db.projects.get(id);
      if (!existing) {
        throw new Error('Project not found.');
      }

      const nextName =
        patch.name !== undefined ? normalizeProjectName(patch.name) : existing.name;

      const updated: Project = {
        ...existing,
        ...patch,
        name: nextName,
        description:
          patch.description !== undefined
            ? patch.description.trim() || undefined
            : existing.description,
        updatedAt: nowIso(),
        version: existing.version + 1,
      };

      await this.db.projects.put(updated);
      return updated;
    });
  }

  async softDeleteProject(id: string): Promise<void> {
    const now = nowIso();
    await this.db.transaction(
      'rw',
      [this.db.projects, this.db.patterns, this.db.progress],
      async () => {
        const project = await this.db.projects.get(id);
        if (!project || project.deletedAt !== null) return;

        await this.db.projects.put({
          ...project,
          deletedAt: now,
          updatedAt: now,
          version: project.version + 1,
        });

        const patterns = await this.db.patterns.where('projectId').equals(id).toArray();
        for (const pattern of patterns) {
          if (pattern.deletedAt === null) {
            await this.db.patterns.put({
              ...pattern,
              deletedAt: now,
              updatedAt: now,
              version: pattern.version + 1,
            });
          }
        }

        const progressItems = await this.db.progress
          .where('projectId')
          .equals(id)
          .toArray();
        for (const item of progressItems) {
          if (item.deletedAt === null) {
            await this.db.progress.put({
              ...item,
              deletedAt: now,
              updatedAt: now,
              version: item.version + 1,
            });
          }
        }
      }
    );
  }

  async restoreProject(id: string): Promise<void> {
    const now = nowIso();
    await this.db.transaction(
      'rw',
      [this.db.projects, this.db.patterns, this.db.progress],
      async () => {
        const project = await this.db.projects.get(id);
        if (!project || project.deletedAt === null) return;

        await this.db.projects.put({
          ...project,
          deletedAt: null,
          updatedAt: now,
          version: project.version + 1,
        });

        const patterns = await this.db.patterns.where('projectId').equals(id).toArray();
        for (const pattern of patterns) {
          if (pattern.deletedAt !== null) {
            await this.db.patterns.put({
              ...pattern,
              deletedAt: null,
              updatedAt: now,
              version: pattern.version + 1,
            });
          }
        }

        const progressItems = await this.db.progress
          .where('projectId')
          .equals(id)
          .toArray();
        for (const item of progressItems) {
          if (item.deletedAt !== null) {
            await this.db.progress.put({
              ...item,
              deletedAt: null,
              updatedAt: now,
              version: item.version + 1,
            });
          }
        }
      }
    );
  }

  async permanentlyDeleteProject(id: string): Promise<void> {
    await this.db.transaction(
      'rw',
      [this.db.projects, this.db.patterns, this.db.progress],
      async () => {
        await this.db.progress.where('projectId').equals(id).delete();
        await this.db.patterns.where('projectId').equals(id).delete();
        await this.db.projects.delete(id);
      }
    );
  }

  async listPatterns(projectId: string, options?: ListOptions): Promise<Pattern[]> {
    const includeDeleted = options?.includeDeleted ?? false;
    const patterns = await this.db.patterns.where('projectId').equals(projectId).toArray();
    const filtered = includeDeleted
      ? patterns
      : patterns.filter((pattern) => pattern.deletedAt === null);

    return filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async savePattern(pattern: Pattern): Promise<Pattern> {
    return this.db.transaction('rw', [this.db.patterns], async () => {
      const existing = await this.db.patterns.get(pattern.id);
      const now = nowIso();
      const saved: Pattern = existing
        ? {
            ...existing,
            ...pattern,
            updatedAt: now,
            version: existing.version + 1,
          }
        : {
            ...pattern,
            createdAt: pattern.createdAt || now,
            updatedAt: now,
            deletedAt: pattern.deletedAt ?? null,
            version: 1,
          };

      await this.db.patterns.put(saved);
      return saved;
    });
  }

  async getProgress(patternId: string): Promise<Progress | undefined> {
    const items = await this.db.progress.where('patternId').equals(patternId).toArray();
    return items.find((item) => item.deletedAt === null) ?? items[0];
  }

  async saveProgress(progress: Progress): Promise<Progress> {
    return this.db.transaction('rw', [this.db.progress], async () => {
      const existing = await this.db.progress.get(progress.id);
      const now = nowIso();
      const saved: Progress = existing
        ? {
            ...existing,
            ...progress,
            updatedAt: now,
            version: existing.version + 1,
          }
        : {
            ...progress,
            createdAt: progress.createdAt || now,
            updatedAt: now,
            deletedAt: progress.deletedAt ?? null,
            version: 1,
          };

      await this.db.progress.put(saved);
      return saved;
    });
  }

  async exportBackup(): Promise<BackupPayload> {
    const [projects, patterns, progress] = await Promise.all([
      this.db.projects.toArray(),
      this.db.patterns.toArray(),
      this.db.progress.toArray(),
    ]);

    return {
      schemaVersion: 1,
      app: 'crochet-3d-studio',
      exportedAt: nowIso(),
      data: {
        projects,
        patterns,
        progress,
      },
    };
  }

  async importBackup(payload: unknown): Promise<ImportSummary> {
    const parsed = parseBackupPayload(payload);

    return this.db.transaction(
      'rw',
      [this.db.projects, this.db.patterns, this.db.progress],
      async () => {
        const projects = await mergeTableById<Project>(
          this.db.projects,
          parsed.data.projects
        );
        const patterns = await mergeTableById<Pattern>(
          this.db.patterns,
          parsed.data.patterns
        );
        const progress = await mergeTableById<Progress>(
          this.db.progress,
          parsed.data.progress
        );
        return { projects, patterns, progress };
      }
    );
  }
}
