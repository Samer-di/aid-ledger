
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import {
  hasPermission,
  type Permission,
} from "@/lib/auth/permissions";

export async function requirePermission(
  permission: Permission
) {
  // Get the current user's session
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  // Check whether the user is logged in
  if (!session) {
    return {
      authorized: false as const,
      status: 401 as const,
      message: "You must log in first.",
    };
  }

  // Get the user's role
  const role = session.user.role;

  // Check whether the role has the requested permission
  if (
    (role !== "admin" && role !== "volunteer") ||
    !hasPermission(role, permission)
  ) {
    return {
      authorized: false as const,
      status: 403 as const,
      message: "You do not have permission to perform this action.",
    };
  }

  // Access granted
  return {
    authorized: true as const,
    user: session.user,
  };
}
