import type { ApiFailure, ApiSuccess } from "@school-scheduler/shared";

import { readStoredAuthSession } from "@/features/auth/auth-storage";
import { readActiveSchoolId } from "@/features/schools/school-storage";

const fallbackApiUrl = "http://localhost:4000";
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const isLocalhostUrl = Boolean(
  configuredApiUrl && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configuredApiUrl),
);

export const apiBaseUrl =
  import.meta.env.PROD && (!configuredApiUrl || isLocalhostUrl)
    ? ""
    : (configuredApiUrl ?? fallbackApiUrl);

export const createApiUrl = (path: string): string => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `${apiBaseUrl}${normalizedPath}`;
};

type UnauthorizedHandler = () => void;

type ApiRequestOptions = RequestInit & {
  auth?: boolean;
  skipUnauthorizedHandler?: boolean;
};

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly details?: unknown;
  public readonly status: number;

  public constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: UnauthorizedHandler | null = null;

export const setUnauthorizedHandler = (handler: UnauthorizedHandler | null): void => {
  unauthorizedHandler = handler;
};

const createHeaders = (options: ApiRequestOptions): Headers => {
  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (options.auth !== false) {
    const accessToken = readStoredAuthSession()?.accessToken;

    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  const activeSchoolId = readActiveSchoolId();

  if (activeSchoolId) {
    headers.set("X-School-Id", activeSchoolId);
  }

  return headers;
};

const parseJson = async <TData>(
  response: Response,
): Promise<ApiSuccess<TData> | ApiFailure> => {
  try {
    return (await response.json()) as ApiSuccess<TData> | ApiFailure;
  } catch {
    throw new ApiClientError(
      response.status,
      "INVALID_RESPONSE",
      "Invalid API response.",
    );
  }
};

const inflightGets = new Map<string, Promise<unknown>>();

const executeApiRequest = async <TData>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<TData> => {
  let response: Response;
  const controller = new AbortController();
  const timeoutMs = path.startsWith("/api/generator") || path.startsWith("/api/ai") ? 120_000 : 30_000;
  const timer = !options.signal ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    response = await fetch(createApiUrl(path), {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: createHeaders(options),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(408, "REQUEST_TIMEOUT", "Request timed out. Please try again.");
    }
    throw new ApiClientError(0, "NETWORK_ERROR", "Unable to reach the server.");
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }

  const payload = await parseJson<TData>(response);

  if (!response.ok || "error" in payload) {
    const error =
      "error" in payload
        ? new ApiClientError(
            response.status,
            payload.error.code,
            payload.error.message,
            payload.error.details,
          )
        : new ApiClientError(response.status, "HTTP_ERROR", response.statusText);

    if (response.status === 401 && !options.skipUnauthorizedHandler) {
      unauthorizedHandler?.();
    }

    throw error;
  }

  return payload.data;
};

export const apiRequest = async <TData>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<TData> => {
  const method = (options.method ?? "GET").toUpperCase();
  if (method === "GET" && !options.signal) {
    const schoolKey = readActiveSchoolId() ?? "personal";
    const dedupeKey = `${schoolKey}:${path}`;
    const existing = inflightGets.get(dedupeKey) as Promise<TData> | undefined;
    if (existing) return existing;

    const promise = executeApiRequest<TData>(path, options).finally(() => {
      inflightGets.delete(dedupeKey);
    });
    inflightGets.set(dedupeKey, promise);
    return promise;
  }

  return executeApiRequest<TData>(path, options);
};

// Convenience wrapper used by feature API modules
export const apiClient = {
  get: <T>(path: string) => apiRequest<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PUT", body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};
