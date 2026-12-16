
export const rolePermissions = {
  admin: [
    "dashboard:view",
    "users:manage",
    "roles:manage",
  ],

  volunteer: [
    "dashboard:view",
  ],
} as const;

export type Role = keyof typeof rolePermissions;

export type Permission =
  (typeof rolePermissions)[Role][number];

export function hasPermission(
  role: Role,
  permission: Permission
): boolean {
  return rolePermissions[role].includes(
    permission as never
  );
}
