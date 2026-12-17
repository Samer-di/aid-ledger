import { z } from "zod";

export const eligibilitySchema = z.enum(
  ["PENDING", "ELIGIBLE", "INELIGIBLE"],
  { error: "Invalid eligibility status" }
);

export const createEnrollmentSchema = z.strictObject({
  beneficiaryId: z.uuid({
    error: "Invalid beneficiary ID",
  }),

  campaignId: z.uuid({
    error: "Invalid campaign ID",
  }),
});

export const updateEligibilitySchema = z.strictObject({
  eligibility: eligibilitySchema,
});

export const enrollmentIdSchema = z.uuid({
  error: "Invalid enrollment ID",
});

export type CreateEnrollmentInput = z.infer<
  typeof createEnrollmentSchema
>;

export type UpdateEligibilityInput = z.infer<
  typeof updateEligibilitySchema
>;