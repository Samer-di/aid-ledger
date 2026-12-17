import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/http";

/*
 * Shared fixed-window rate limiting backed by the `rate_limit` table
 * (TDD §6.3), so limits hold across serverless instances. One atomic upsert
 * both checks and increments the counter. Keys are namespaced (`api:`) so
 * they never collide with Better Auth's own entries in the same table.
 *
 * For these keys `last_request` stores the start of the current window.
 */

export async function consumeRateLimit(
  key: string,
  rule: { windowSeconds: number; max: number },
): Promise<void> {
  const now = Date.now();
  const windowMs = rule.windowSeconds * 1000;
  const namespacedKey = `api:${key}`;

  const result = await db.execute<{ count: number; window_start: string }>(sql`
    INSERT INTO rate_limit (id, key, count, last_request)
    VALUES (${crypto.randomUUID()}, ${namespacedKey}, 1, ${now})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limit.last_request <= ${now - windowMs} THEN 1
        ELSE rate_limit.count + 1
      END,
      last_request = CASE
        WHEN rate_limit.last_request <= ${now - windowMs} THEN ${now}
        ELSE rate_limit.last_request
      END
    RETURNING count, last_request AS window_start
  `);

  const row = result.rows[0];
  if (row && Number(row.count) > rule.max) {
    const retryAfter = Math.max(
      1,
      Math.ceil((Number(row.window_start) + windowMs - now) / 1000),
    );
    throw new ApiError(
      "RATE_LIMITED",
      "Too many requests. Please wait and try again.",
      { retryAfterSeconds: retryAfter },
      { "Retry-After": String(retryAfter) },
    );
  }
}
