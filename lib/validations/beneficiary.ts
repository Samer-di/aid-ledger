import { z } from "zod";

export const createBeneficiarySchema = z.strictObject({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(120, "Full name must not exceed 120 characters"),

  reference: z
    .string()
    .trim()
    .min(1, "Reference is required")
    .max(40, "Reference must not exceed 40 characters"),
});

export const updateBeneficiarySchema =
  createBeneficiarySchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" }
  );

export const beneficiaryIdSchema = z.uuid({
  error: "Invalid beneficiary ID",
});

export type CreateBeneficiaryInput = z.infer<
  typeof createBeneficiarySchema
>;

export type UpdateBeneficiaryInput = z.infer<
  typeof updateBeneficiarySchema
>;