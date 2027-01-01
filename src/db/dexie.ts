import Dexie, { type EntityTable } from 'dexie';
import type { Pattern, Progress, Project } from './types';

export class CrochetStudioDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  patterns!: EntityTable<Pattern, 'id'>;
  progress!: EntityTable<Progress, 'id'>;

  constructor() {
    super('Crochet3DStudioDB');
    this.version(1).stores({
      projects: 'id, name, updatedAt, deletedAt, version',
      patterns: 'id, projectId, updatedAt, deletedAt, version',
      progress: 'id, projectId, patternId, updatedAt, deletedAt, version',
    });
  }
}

export const db = new CrochetStudioDB();
