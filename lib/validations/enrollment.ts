import { z } from "zod";

export const eligibilitySchema = z.enum(["PENDING", "ELIGIBLE", "INELIGIBLE"], {
  error: "Invalid eligibility status",
});

export const createEnrollmentSchema = z.strictObject({
  beneficiaryId: z.uuid({
    error: "Invalid beneficiary ID",
  }),

  campaignId: z.uuid({
    error: "Invalid campaign ID",
  }),
});

/** API-06 body: the campaign comes from the URL path. */
export const enrollInCampaignSchema = z.strictObject({
  beneficiaryId: z.uuid({
    error: "Invalid beneficiary ID",
  }),
});

export const updateEligibilitySchema = z.strictObject({
  eligibility: eligibilitySchema,
});

/**
 * API-07 body. A decision moves an enrollment to ELIGIBLE or INELIGIBLE;
 * returning to PENDING is not an allowed transition (TDD §7.2).
 */
export const eligibilityDecisionSchema = z.strictObject({
  eligibility: z.enum(["ELIGIBLE", "INELIGIBLE"], {
    error: "Eligibility must be ELIGIBLE or INELIGIBLE",
  }),
});

export const enrollmentIdSchema = z.uuid({
  error: "Invalid enrollment ID",
});

export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;

export type UpdateEligibilityInput = z.infer<typeof updateEligibilitySchema>;

export type EligibilityDecisionInput = z.infer<
  typeof eligibilityDecisionSchema
>;
