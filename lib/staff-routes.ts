/*
 * Where each staff role lands after login, and which paths are safe to return
 * to. Shared by the login page (browser) and the page guards (server).
 */

export type StaffRole = "ADMIN" | "VOLUNTEER";

export function isStaffRole(value: unknown): value is StaffRole {
  return value === "ADMIN" || value === "VOLUNTEER";
}

/** ADMIN → dashboard, VOLUNTEER → QR scanner. */
export function homeFor(role: StaffRole): string {
  return role === "ADMIN" ? "/staff" : "/staff/scan";
}

/**
 * Accepts only in-app staff paths for the post-login `?next=` redirect, so the
 * login page can't be used to send people to another site.
 */
export function safeNextPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/staff")) return null;
  if (value.startsWith("//") || value.includes("\\")) return null;
  return value;
}
