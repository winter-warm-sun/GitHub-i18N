import type {
  Repository,
  RepoConfig,
  TranslationTask,
  FileTreeNode,
  Language,
  AIModel,
  UsageInfo,
} from "@/types";

const API_BASE = "/api";

async function request<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  repos: {
    list: () => request<{ repos: Repository[] }>("/repos"),

    get: (id: string) => request<Repository>(`/repos/${id}`),

    import: (repoUrl: string) =>
      request<{ success: boolean; repository: Repository }>("/repos", {
        method: "POST",
        body: JSON.stringify({ repoUrl }),
      }),

    updateConfig: (id: string, config: Partial<RepoConfig>) =>
      request<{ success: boolean; config: RepoConfig }>(
        `/repos/${id}/config`,
        {
          method: "PUT",
          body: JSON.stringify(config),
        }
      ),

    getFiles: (id: string) =>
      request<{ tree: FileTreeNode[] }>(`/repos/${id}/files`),
  },

  translations: {
    create: (data: {
      repositoryId: string;
      targetLanguages: string[];
      type: "FULL" | "INCREMENTAL";
    }) =>
      request<{ success: boolean; taskId: string }>("/translations", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    get: (id: string) => request<TranslationTask>(`/translations/${id}`),

    subscribeProgress: (
      taskId: string,
      onMessage: (data: unknown) => void,
      onError?: (error: Event) => void
    ) => {
      const eventSource = new EventSource(
        `${API_BASE}/translations/${taskId}/progress`
      );
      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        onMessage(data);
      };
      if (onError) eventSource.onerror = onError;
      return eventSource;
    },
  },

  settings: {
    saveApiKey: (provider: string, apiKey: string) =>
      request<{ success: boolean; message: string }>("/settings/api-key", {
        method: "POST",
        body: JSON.stringify({ provider, apiKey }),
      }),

    deleteApiKey: (id: string) =>
      request<{ success: boolean }>(`/settings/api-key/${id}`, {
        method: "DELETE",
      }),

    getUsage: () => request<UsageInfo>("/settings/usage"),
  },

  constants: {
    getLanguages: () => request<{ languages: Language[] }>("/constants/languages"),
    getModels: () => request<{ models: AIModel[] }>("/constants/models"),
  },
};
