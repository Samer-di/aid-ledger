/*
 * PostgreSQL error helpers. Drizzle wraps driver errors, so walk the `cause`
 * chain to find the original `pg` error and its SQLSTATE code.
 */

type PgLikeError = { code?: unknown; constraint?: unknown; cause?: unknown };

function findPgError(error: unknown): PgLikeError | undefined {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as PgLikeError;
    if (typeof candidate.code === "string") return candidate;
    current = candidate.cause;
  }
  return undefined;
}

export function pgErrorCode(error: unknown): string | undefined {
  return findPgError(error)?.code as string | undefined;
}

/** SQLSTATE 23505 — optionally restricted to one named constraint. */
export function isUniqueViolation(error: unknown, constraint?: string) {
  const pg = findPgError(error);
  if (pg?.code !== "23505") return false;
  return constraint ? pg.constraint === constraint : true;
}

const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
]);

export function isConnectionError(error: unknown): boolean {
  const code = pgErrorCode(error);
  if (code && CONNECTION_CODES.has(code)) return true;
  const message = error instanceof Error ? error.message : "";
  return /Connection terminated|timeout exceeded when trying to connect/i.test(
    message,
  );
}
