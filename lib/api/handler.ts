import { ApiError, assertSameOrigin, fail } from "./http";
import { isConnectionError } from "./db-errors";

/*
 * Wraps a route handler with: request ID, origin check for mutations, error
 * mapping (ApiError → its status; database outage → 503; anything else →
 * generic 500), and sanitized operational logging (no bodies, tokens, names).
 */

type RouteParams = Record<string, string | string[] | undefined>;

export type HandlerContext<P extends RouteParams> = {
  requestId: string;
  params: P;
};

export function apiRoute<P extends RouteParams = Record<string, never>>(
  operation: string,
  handler: (request: Request, ctx: HandlerContext<P>) => Promise<Response>,
) {
  return async (
    request: Request,
    routeContext?: { params?: Promise<P> },
  ): Promise<Response> => {
    const requestId = crypto.randomUUID();
    const started = Date.now();
    let response: Response;
    let failure: string | undefined;

    try {
      assertSameOrigin(request);
      const params = ((await routeContext?.params) ?? {}) as P;
      response = await handler(request, { requestId, params });
    } catch (error) {
      if (error instanceof ApiError) {
        response = fail(requestId, error);
      } else if (isConnectionError(error)) {
        failure = "database_unavailable";
        response = fail(
          requestId,
          new ApiError(
            "SERVICE_UNAVAILABLE",
            "The service is temporarily unavailable. Check the record status before retrying.",
          ),
        );
      } else {
        failure = error instanceof Error ? error.name : "unknown";
        response = fail(
          requestId,
          new ApiError(
            "INTERNAL_ERROR",
            `An unexpected error occurred. Reference: ${requestId}`,
          ),
        );
      }
    }

    const log = {
      requestId,
      operation,
      method: request.method,
      status: response.status,
      latencyMs: Date.now() - started,
      ...(failure ? { failure } : {}),
    };
    if (response.status >= 500) console.error("[api]", JSON.stringify(log));
    else console.info("[api]", JSON.stringify(log));

    return response;
  };
}
