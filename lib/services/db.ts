import { db } from "@/lib/db";

/** A Drizzle transaction handle for the application database. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Escapes `%`, `_` and `\` for use inside a LIKE pattern. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
