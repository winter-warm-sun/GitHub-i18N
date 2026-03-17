export interface User {
  id: string;
  login: string;
  name?: string;
  email?: string;
  avatarUrl?: string;
}

export interface Repository {
  id: string;
  githubRepoId: number;
  owner: string;
  name: string;
  fullName: string;
  description?: string;
  defaultBranch: string;
  isPrivate: boolean;
  lastSyncedAt?: string;
  config?: RepoConfig;
  translationTasks?: TranslationTask[];
}

export interface RepoConfig {
  id?: string;
  baseLanguage: string;
  targetLanguages: string[];
  includePaths?: string[];
  excludePaths?: string[];
  aiModel?: string;
}

export type TranslationStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type TaskType = "FULL" | "INCREMENTAL";

export type FileStatus =
  | "PENDING"
  | "TRANSLATING"
  | "COMPLETED"
  | "FAILED"
  | "SKIPPED";

export interface TranslationTask {
  id: string;
  status: TranslationStatus;
  type: TaskType;
  targetLanguages: string[];
  totalFiles: number;
  completedFiles: number;
  failedFiles: number;
  progress: number;
  pullRequestUrl?: string;
  pullRequestNumber?: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  translatedFiles?: TranslatedFile[];
  repository?: Repository;
}

export interface TranslatedFile {
  id: string;
  sourcePath: string;
  targetPath: string;
  targetLanguage: string;
  status: FileStatus;
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: "file" | "dir";
  children?: FileTreeNode[];
  isMarkdown?: boolean;
}

export interface Language {
  code: string;
  name: string;
  nativeName: string;
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  recommended: boolean;
}

export interface UsageInfo {
  today: {
    date: string;
    count: number;
    limit: number;
  };
  hasApiKey: boolean;
}

export interface ProgressEvent {
  status: TranslationStatus;
  progress: number;
  completedFiles: number;
  totalFiles: number;
  failedFiles: number;
  files: TranslatedFile[];
  pullRequestUrl?: string;
}
