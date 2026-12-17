import { z } from "zod";

/*
 * Shared HTTP conventions for the AidLedger API (TDD §5).
 *
 * Success: { success: true, data }
 * Failure: { success: false, error: { code, message, details? } }
 * Every response is `Cache-Control: no-store` and carries `X-Request-Id`.
 */

export const MAX_JSON_BYTES = 16 * 1024;

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "UNKNOWN_QR"
  | "UNKNOWN_CAMPAIGN"
  | "ALREADY_REGISTERED"
  | "ALREADY_SERVED"
  | "NOT_ELIGIBLE"
  | "RECEIPT_EXISTS"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  UNKNOWN_QR: 404,
  UNKNOWN_CAMPAIGN: 404,
  ALREADY_REGISTERED: 409,
  ALREADY_SERVED: 409,
  NOT_ELIGIBLE: 409,
  RECEIPT_EXISTS: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

/** A domain or request error that maps to a safe client-facing response. */
export class ApiError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = STATUS_BY_CODE[code];
  }
}

function baseHeaders(requestId: string, extra?: Record<string, string>) {
  return {
    "Cache-Control": "no-store",
    "X-Request-Id": requestId,
    ...extra,
  };
}

export function ok<T>(requestId: string, data: T, status = 200): Response {
  return Response.json(
    { success: true, data },
    { status, headers: baseHeaders(requestId) },
  );
}

export function fail(requestId: string, error: ApiError): Response {
  return Response.json(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    },
    { status: error.status, headers: baseHeaders(requestId, error.headers) },
  );
}

/** Flattens Zod issues into `{ "field.path": "message" }` without echoing input. */
export function zodDetails(error: z.ZodError): Record<string, unknown> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_";
    fields[key] ??= issue.message;
  }
  return { fields };
}

export function parseWith<S extends z.ZodType>(
  schema: S,
  value: unknown,
): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "The request contains invalid or missing fields.",
      zodDetails(result.error),
    );
  }
  return result.data;
}

/** Reads a JSON body (≤16 KB, application/json) and validates it. */
export async function readJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new ApiError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Requests must use Content-Type: application/json.",
    );
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_JSON_BYTES) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "The request body is too large.");
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_JSON_BYTES) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "The request body is too large.");
  }

  let body: unknown;
  try {
    body = raw.length ? JSON.parse(raw) : undefined;
  } catch {
    throw new ApiError(
      "VALIDATION_ERROR",
      "The request body is not valid JSON.",
    );
  }

  return parseWith(schema, body);
}

/** Validates a query string against an allowlisted schema. */
export function readQuery<S extends z.ZodType>(
  request: Request,
  schema: S,
): z.infer<S> {
  const params = new URL(request.url).searchParams;
  const query: Record<string, string> = {};
  for (const [key, value] of params) {
    query[key] = value;
  }
  return parseWith(schema, query);
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Rejects cookie-authenticated mutations from other origins (TDD §6.3).
 * Browsers always send `Origin` on cross-origin and same-origin
 * POST/PATCH/DELETE requests.
 */
export function assertSameOrigin(request: Request) {
  if (!MUTATING_METHODS.has(request.method)) return;

  const allowed = new Set<string>([new URL(request.url).origin]);
  for (const value of [process.env.APP_ORIGIN, process.env.BETTER_AUTH_URL]) {
    if (value) allowed.add(new URL(value).origin);
  }

  const origin = request.headers.get("origin");
  if (!origin || !allowed.has(origin)) {
    throw new ApiError("FORBIDDEN", "This request origin is not allowed.");
  }
}
