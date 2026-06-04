export interface StorefrontContext {
  country: string;
  language: string;
  saleChannel: string;
}

export interface ShoplineApiConfig {
  storeHandle: string;
  storefrontAccessToken: string;
  adminAccessToken: string;
  apiVersion?: string;
  storefrontContext: StorefrontContext;
}

export interface Task {
  id: string;
  platform: string;
  taskName: string;
  enabled: boolean;
  sourceCollection: string;
  targetCollection: string;
  topN: number;
  metafieldNamespace: string;
  metafieldKey: string;
  metafieldValue: string;
  cron: string;
  apiConfig: string;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutionLog {
  id: string;
  taskId: string;
  startTime: string;
  endTime: string | null;
  setCount: number;
  clearCount: number;
  status: string;
  message: string | null;
  task?: { taskName: string };
}

export interface CollectionRef {
  id: string;
  handle?: string;
  title: string;
}

export interface TaskPayload {
  taskName: string;
  enabled: boolean;
  sourceCollection: string;
  targetCollection: string;
  topN: number;
  metafieldNamespace: string;
  metafieldKey: string;
  metafieldValue: string;
  cron: string;
  apiConfig: ShoplineApiConfig;
}

export const DEFAULT_STOREFRONT_CONTEXT: StorefrontContext = {
  country: "US",
  language: "EN",
  saleChannel: "web",
};

export const defaultApiConfig = (): ShoplineApiConfig => ({
  storeHandle: "",
  storefrontAccessToken: "",
  adminAccessToken: "",
  apiVersion: "v20260901",
  storefrontContext: { ...DEFAULT_STOREFRONT_CONTEXT },
});

export function parseApiConfig(raw: string): ShoplineApiConfig {
  const parsed = JSON.parse(raw) as Partial<ShoplineApiConfig>;
  return {
    ...defaultApiConfig(),
    ...parsed,
    storefrontContext: {
      ...DEFAULT_STOREFRONT_CONTEXT,
      ...parsed.storefrontContext,
    },
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(
      typeof err.error === "string" ? err.error : JSON.stringify(err.error ?? err)
    );
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  listTasks: () => request<Task[]>("/api/tasks"),
  getTask: (id: string) => request<Task>(`/api/tasks/${id}`),
  createTask: (body: TaskPayload) =>
    request<Task>("/api/tasks", { method: "POST", body: JSON.stringify(body) }),
  updateTask: (id: string, body: TaskPayload) =>
    request<Task>(`/api/tasks/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteTask: (id: string) =>
    request<void>(`/api/tasks/${id}`, { method: "DELETE" }),
  runTask: (id: string) =>
    request<{ setCount: number; clearCount: number; errors: string[] }>(
      `/api/tasks/${id}/run`,
      { method: "POST" }
    ),
  fetchCollections: (taskId: string) =>
    request<CollectionRef[]>(`/api/tasks/${taskId}/collections`, {
      method: "POST",
    }),
  listLogs: (taskId?: string) =>
    request<ExecutionLog[]>(
      taskId ? `/api/logs?taskId=${taskId}` : "/api/logs"
    ),
};
