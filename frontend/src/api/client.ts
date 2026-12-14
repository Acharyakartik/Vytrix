import type { AuthTokens } from "../types/api";

const ACCESS_TOKEN_KEY = "vyaparos_access_token";
const REFRESH_TOKEN_KEY = "vyaparos_refresh_token";
const BUSINESS_ID_KEY = "vyaparos_active_business_id";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getStoredTokens(): AuthTokens | null {
  const access = localStorage.getItem(ACCESS_TOKEN_KEY);
  const refresh = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!access || !refresh) return null;
  return { access, refresh };
}

export function setStoredTokens(tokens: AuthTokens | null): void {
  if (!tokens) {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
}

export function getStoredBusinessId(): string | null {
  return localStorage.getItem(BUSINESS_ID_KEY);
}

export function setStoredBusinessId(businessId: string | null): void {
  if (!businessId) {
    localStorage.removeItem(BUSINESS_ID_KEY);
    return;
  }
  localStorage.setItem(BUSINESS_ID_KEY, businessId);
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  if (Array.isArray(record.non_field_errors) && record.non_field_errors.length > 0) {
    return String(record.non_field_errors[0]);
  }
  for (const [key, value] of Object.entries(record)) {
    if (Array.isArray(value) && value.length > 0) {
      return `${key}: ${String(value[0])}`;
    }
    if (typeof value === "string") {
      return `${key}: ${value}`;
    }
  }
  return fallback;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const tokens = getStoredTokens();
  if (!tokens?.refresh) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: tokens.refresh }),
      });
      if (!response.ok) {
        setStoredTokens(null);
        return null;
      }
      const data = (await response.json()) as { access: string; refresh?: string };
      const updated: AuthTokens = {
        access: data.access,
        refresh: data.refresh ?? tokens.refresh,
      };
      setStoredTokens(updated);
      return updated.access;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  businessId?: string | null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { skipAuth = false, businessId, headers: customHeaders, ...init } = options;

  const buildHeaders = (accessToken?: string | null): Headers => {
    const headers = new Headers(customHeaders);
    if (!headers.has("Content-Type") && init.body) {
      headers.set("Content-Type", "application/json");
    }
    if (!skipAuth && accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
    const activeBiz = businessId !== undefined ? businessId : getStoredBusinessId();
    if (!skipAuth && activeBiz) {
      headers.set("X-Business-ID", activeBiz);
    }
    return headers;
  };

  const tokens = getStoredTokens();
  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: buildHeaders(tokens?.access),
  });

  if (response.status === 401 && !skipAuth && tokens?.refresh) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: buildHeaders(newAccess),
      });
    }
  }

  let payload: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(payload, `Request failed (${response.status})`),
      response.status
    );
  }

  return payload as T;
}
