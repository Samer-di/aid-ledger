import { z } from "zod";

export const roleSchema = z.enum(
  ["ADMIN", "VOLUNTEER"],
  { error: "Invalid staff role" }
);

export const createStaffSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(120, "Name must not exceed 120 characters"),

  email: z
    .email({ error: "Invalid email address" })
    .max(254, "Email must not exceed 254 characters"),

  role: roleSchema,
});

export const loginSchema = z.strictObject({
  email: z.email({
    error: "Invalid email address",
  }),

  password: z
    .string()
    .min(1, "Password is required"),
});

export const staffIdSchema = z.uuid({
  error: "Invalid staff ID",
});

export type CreateStaffInput = z.infer<
  typeof createStaffSchema
>;

export type LoginInput = z.infer<
  typeof loginSchema
>;