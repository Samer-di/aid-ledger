import { auth } from "@/lib/auth";
import type { Role } from "@/lib/db/schema";
import { ApiError } from "./http";

/*
 * Server-side authorization for every protected handler (TDD §6.2–6.3).
 * The session is loaded from the database on each request; the role and
 * active flag come from the stored staff record, never from the client.
 */

export type Actor = {
  id: string;
  name: string;
  role: Role;
};

export const ADMIN_ONLY: readonly Role[] = ["ADMIN"];
export const STAFF: readonly Role[] = ["ADMIN", "VOLUNTEER"];

export async function requireStaff(
  request: Request,
  allowed: readonly Role[],
): Promise<Actor> {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session || session.user.active === false) {
    throw new ApiError("UNAUTHENTICATED", "Please sign in to continue.");
  }

  const role = session.user.role as Role;
  if (!allowed.includes(role)) {
    throw new ApiError(
      "FORBIDDEN",
      "Your role is not allowed to perform this action.",
    );
  }

  return { id: session.user.id, name: session.user.name, role };
}
