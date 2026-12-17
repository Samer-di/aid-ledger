import { ApiError } from "./http";

/*
 * Opaque cursors for keyset pagination (TDD §5.1). A cursor encodes the sort
 * key values of the last row returned; clients must treat it as opaque.
 * Each value is validated against its expected kind before it reaches SQL.
 */

export type CursorKind = "text" | "uuid" | "timestamp";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValid(kind: CursorKind, value: string): boolean {
  switch (kind) {
    case "uuid":
      return UUID_PATTERN.test(value);
    case "timestamp":
      return !Number.isNaN(Date.parse(value.replace(" ", "T")));
    case "text":
      return value.length <= 200;
  }
}

function invalidCursor(): never {
  throw new ApiError("VALIDATION_ERROR", "The pagination cursor is invalid.", {
    fields: { cursor: "Invalid cursor" },
  });
}

export function encodeCursor(values: readonly string[]): string {
  return Buffer.from(JSON.stringify(values), "utf8").toString("base64url");
}

export function decodeCursor(
  cursor: string | undefined,
  kinds: readonly CursorKind[],
): string[] | undefined {
  if (cursor === undefined || cursor === "") return undefined;

  let values: unknown;
  try {
    values = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    invalidCursor();
  }

  if (
    !Array.isArray(values) ||
    values.length !== kinds.length ||
    !values.every(
      (value, index) =>
        typeof value === "string" && isValid(kinds[index], value),
    )
  ) {
    invalidCursor();
  }

  return values as string[];
}

/** Splits a `limit + 1` result into the page and the next cursor. */
export function toPage<Row, Item>(
  rows: Row[],
  limit: number,
  cursorOf: (row: Row) => string[],
  map: (row: Row) => Item,
): { items: Item[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const last = pageRows[pageRows.length - 1];
  return {
    items: pageRows.map(map),
    nextCursor: hasMore && last ? encodeCursor(cursorOf(last)) : null,
  };
}
