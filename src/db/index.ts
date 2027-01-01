import { db } from './dexie';
import { DexieStorageRepository } from './dexieRepository';
import type { StorageRepository } from './repository';

export const storageRepository: StorageRepository = new DexieStorageRepository(db);

export type { ListOptions, StorageRepository } from './repository';
export type {
  BackupPayload,
  CreateProjectInput,
  CreateProjectResult,
  EntityImportCounts,
  ImportSummary,
  Pattern,
  Progress,
  Project,
  SyncableEntity,
  Terminology,
  UpdateProjectInput,
} from './types';
