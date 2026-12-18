import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { homeFor, isStaffRole, type StaffRole } from "@/lib/staff-routes";

/*
 * Server-side session checks for staff PAGES (the API routes have their own
 * check in lib/api/guard.ts). Call `requireStaffPage()` at the top of every
 * page under app/staff — not only in a layout, because layouts don't re-run
 * on client-side navigation (Next.js 16 auth guide).
 */

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
};

/** The signed-in, active staff member, or null. Cached per request. */
export const getStaffUser = cache(async (): Promise<StaffUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.active === false) return null;

  const role = session.user.role;
  if (!isStaffRole(role)) return null;

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role,
  };
});

/**
 * Redirects to /login when signed out, and to the role's home page when the
 * role isn't allowed here (e.g. a volunteer opening an admin page).
 */
export async function requireStaffPage(
  allowed: readonly StaffRole[] = ["ADMIN", "VOLUNTEER"],
): Promise<StaffUser> {
  const user = await getStaffUser();
  if (!user) redirect("/login");
  if (!allowed.includes(user.role)) redirect(homeFor(user.role));
  return user;
}