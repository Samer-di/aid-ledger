/*
 * Browser helper for calling the AidLedger API (README "API (TDD §5)").
 *
 *   const campaigns = await api<Page<Campaign>>("/campaigns");
 *   await api("/campaigns", { method: "POST", body: { name } });
 *
 * - Unwraps `{ success: true, data }` and returns `data`.
 * - Turns `{ success: false, error }` into an ApiClientError carrying the
 *   error code, a friendly message and per-field validation messages.
 * - Sends JSON with the right Content-Type (the API rejects anything else).
 * - On 401 (session expired) sends the user back to the login page.
 */

export type Page<T> = { items: T[]; nextCursor: string | null };

export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    /** Validation messages keyed by field name, e.g. { fullName: "…" }. */
    readonly fields: Record<string, string> = {},
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/** Friendlier wording for codes a user may see; others use the API message. */
const FRIENDLY_MESSAGES: Record<string, string> = {
  FORBIDDEN: "Access denied. You don't have permission to do this.",
  RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
  SERVICE_UNAVAILABLE:
    "The service is temporarily unavailable. Please try again shortly.",
  NETWORK_ERROR: "We could not reach the server. Check your connection.",
};

type ApiOptions = {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  /** Query parameters; empty/undefined values are skipped. */
  query?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
};

export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const url = new URL(`/api${path}`, window.location.origin);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers:
        options.body !== undefined
          ? { "Content-Type": "application/json" }
          : undefined,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiClientError(
      "NETWORK_ERROR",
      FRIENDLY_MESSAGES.NETWORK_ERROR,
      0,
    );
  }

  const json = (await response.json().catch(() => null)) as
    | { success: true; data: T }
    | {
        success: false;
        error?: {
          code?: string;
          message?: string;
          details?: Record<string, unknown>;
        };
      }
    | null;

  if (response.status === 401) {
    const next = encodeURIComponent(window.location.pathname);
    // A full reload (not router.push) clears any stale client state after the
    // session has expired.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${next}`;
  }

  if (!json || json.success !== true) {
    const error = json && json.success === false ? json.error : undefined;
    const code =
      error?.code ??
      (response.ok ? "INTERNAL_ERROR" : `HTTP_${response.status}`);
    const details = error?.details ?? {};
    const fields = (details.fields as Record<string, string> | undefined) ?? {};
    const message =
      FRIENDLY_MESSAGES[code] ??
      error?.message ??
      "Something went wrong. Please try again.";
    throw new ApiClientError(code, message, response.status, fields, details);
  }

  return json.data;
}

/** Message for any caught error, for use in error banners. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  return "Something went wrong. Please try again.";
}
