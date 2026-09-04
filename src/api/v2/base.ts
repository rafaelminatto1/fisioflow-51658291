import { getWorkersApiUrl } from "@/lib/api/config";
import {
  getNeonAccessToken,
  setCachedJwt,
  getStoredRefreshToken,
  getRawStoredNeonToken,
  setStoredRefreshToken,
  invalidateNeonTokenCache,
} from "@/lib/auth/neon-token";

type RequestError = Error & {
  status?: number;
  payload?: unknown;
};

/**
 * Resposta sintética que `request()` retorna quando enfileira uma mutação
 * offline. Use {@link isOfflineEnqueuedResponse} para detectar e tratar.
 */
export interface OfflineEnqueuedResponse {
  success: true;
  offline: true;
}

export function isOfflineEnqueuedResponse(value: unknown): value is OfflineEnqueuedResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { offline?: unknown }).offline === true &&
    (value as { success?: unknown }).success === true
  );
}

/**
 * Wrapper de tipo para retornos que podem ser uma entidade real OU um
 * placeholder optimista marcado com `__offline: true`. Use nos hooks de
 * mutation que precisam diferenciar offline de online.
 *
 * Exemplo:
 *   onSuccess: (data: MaybeOffline<AppointmentBase>) => {
 *     if (isOfflinePlaceholder(data)) { ... }
 *   }
 */
export type MaybeOffline<T> = T | (Partial<T> & { __offline: true; id: string });

export function isOfflinePlaceholder<T>(
  value: MaybeOffline<T> | undefined | null,
): value is Partial<T> & { __offline: true; id: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { __offline?: unknown }).__offline === true
  );
}

async function getAuthHeader(path?: string): Promise<Record<string, string>> {
  try {
    if (typeof localStorage !== "undefined") {
      const patientToken = localStorage.getItem("fisioflow_patient_token");
      const isPortalRoute = path?.includes("/api/patient-portal") || 
        (typeof window !== "undefined" && window.location.pathname.startsWith("/portal"));

      if (patientToken && patientToken.length > 20 && isPortalRoute) {
        return { Authorization: `Bearer ${patientToken}` };
      }

      const stored = localStorage.getItem("fisioflow_neon_token");
      if (stored && stored.length > 20) {
        return { Authorization: `Bearer ${stored}` };
      }

      if (patientToken && patientToken.length > 20) {
        return { Authorization: `Bearer ${patientToken}` };
      }
    }
    const token = await getNeonAccessToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    try {
      const stored = typeof localStorage !== "undefined" ? localStorage.getItem("fisioflow_neon_token") : null;
      return stored ? { Authorization: `Bearer ${stored}` } : {};
    } catch {
      return {};
    }
  }
}

let isRefreshing = false;
let refreshPromise: Promise<void> | null = null;

async function attemptRefresh(): Promise<void> {
  if (isRefreshing && refreshPromise) return refreshPromise;
  if (isRefreshing) return Promise.resolve();

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      // 1. Tentar recarregar token direto pelo browser (Better Auth / Neon Auth session)
      try {
        const freshJwt = await getNeonAccessToken({ forceSessionReload: true });
        if (freshJwt) {
          setCachedJwt(freshJwt);
          return;
        }
      } catch {
        // Fallback para endpoint de refresh da API
      }

      const baseUrl = getWorkersApiUrl();
      const refreshToken = getStoredRefreshToken();
      const currentToken = getRawStoredNeonToken();

      if (!refreshToken && !currentToken) {
        throw new Error("No stored credentials for refresh");
      }

      const res = await fetch(`${baseUrl}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        },
        body: JSON.stringify({
          refreshToken: refreshToken || undefined,
          token: currentToken || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(`Refresh failed: ${res.status}`);
      }

      const data = (await res.json().catch(() => null)) as {
        token?: string;
        refreshToken?: string;
      } | null;

      if (data?.token) {
        setCachedJwt(data.token);
        if (data.refreshToken) {
          setStoredRefreshToken(data.refreshToken);
        }
        return;
      }
      throw new Error("No token returned from refresh");
    } catch (error) {
      console.error("[API] Token refresh failed:", error);
      // Se o refresh falhar (sessão expirada), limpa caches de token e notifica a aplicação
      try {
        invalidateNeonTokenCache();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("fisioflow_auth_unauthorized"));
          const path = window.location.pathname;
          if (!path.startsWith("/auth/") && path !== "/") {
            window.location.href = `/auth/login?expired=1&from=${encodeURIComponent(path + window.location.search)}`;
          }
        }
      } catch {
        // Ignora erro de limpeza
      }
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function getErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;

  const payload = body as {
    error?: unknown;
    message?: unknown;
    details?: unknown;
  };
  const base =
    typeof payload.error === "string"
      ? payload.error
      : typeof payload.message === "string"
        ? payload.message
        : fallback;

  return typeof payload.details === "string" && payload.details.trim()
    ? `${base}: ${payload.details}`
    : base;
}

export async function request<T>(
  path: string,
  options: RequestInit & { keepalive?: boolean } = {},
): Promise<T> {
  const baseUrl = getWorkersApiUrl();
  const url = path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const method = options.method || "GET";
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  const doFetch = async (): Promise<Response> => {
    const authHeaders = await getAuthHeader(path);
    return fetch(url, {
      ...options,
      keepalive: options.keepalive,
      credentials: "include",
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...authHeaders,
        ...options.headers,
      },
    });
  };

  try {
    let res = await doFetch();

    if (
      res.status === 401 &&
      !path.includes("/auth/login") &&
      !path.includes("/auth/register")
    ) {
      await attemptRefresh();
      res = await doFetch();
    }

    if (!res.ok) {
      let body: Record<string, unknown> = {};
      try {
        body = (await res.json()) as Record<string, unknown>;
      } catch {
        body = { error: res.statusText, parseError: true };
      }
      const error = new Error(getErrorMessage(body, `HTTP ${res.status}`)) as RequestError;
      error.status = res.status;
      error.payload = body;
      throw error;
    }

    const contentType = res.headers.get("Content-Type");
    if (contentType?.includes("application/pdf")) {
      return res.blob() as unknown as Promise<T>;
    }

    return res.json() as Promise<T>;
  } catch (error) {
    // Interceptar erro de rede se for mutação e estiver offline
    if (
      method !== "GET" &&
      typeof navigator !== "undefined" &&
      !navigator.onLine &&
      (error instanceof TypeError || (error as Error).message.includes("Failed to fetch"))
    ) {
      console.warn(`[API] Offline detectado. Enfileirando ${method} ${path}`);

      const { enqueueAction } = await import("@/services/offlineSync");
      await enqueueAction("API_REQUEST", {
        url: path,
        method,
        body: typeof options.body === "string" ? JSON.parse(options.body) : options.body,
        headers: options.headers as Record<string, string>,
      });

      return { success: true, offline: true } as unknown as T;
    }
    throw error;
  }
}

/**
 * Faz download autenticado de conteúdo binário sem expor URLs públicas do R2.
 * O chamador é responsável por criar e revogar a URL local do Blob.
 */
export async function requestBlob(path: string, options: RequestInit = {}): Promise<Blob> {
  const baseUrl = getWorkersApiUrl();
  const url = path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const fetchBlob = async () => {
    const authHeaders = await getAuthHeader();
    return fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        ...authHeaders,
        ...options.headers,
      },
    });
  };

  let response = await fetchBlob();
  if (response.status === 401) {
    await attemptRefresh();
    response = await fetchBlob();
  }
  if (!response.ok) {
    let body: unknown;
    try { body = await response.json(); } catch { body = undefined; }
    const error = new Error(getErrorMessage(body, `HTTP ${response.status}`)) as RequestError;
    error.status = response.status;
    error.payload = body;
    throw error;
  }
  return response.blob();
}

export async function requestPublic<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getWorkersApiUrl();
  const url = path.startsWith("http://") || path.startsWith("https://")
    ? path
    : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(getErrorMessage(body, `HTTP ${res.status}`));
  }

  return res.json() as Promise<T>;
}
