import { z } from "zod";
import { parseWith } from "./http";

const idParams = z.object({ id: z.uuid({ error: "Invalid ID" }) });

/** Validates the `[id]` route segment as a UUID (400 otherwise). */
export function routeId(params: { id?: string | string[] }): string {
  return parseWith(idParams, params).id;
}
