import { z } from "zod";

export const createCampaignSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Campaign name is required")
    .max(120, "Campaign name must not exceed 120 characters"),

  scheduledAt: z
    .iso.datetime({
      offset: true,
      error: "Invalid scheduled date and time",
    })
    .nullable()
    .optional(),
});

export const updateCampaignSchema =
  createCampaignSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" }
  );

export const campaignIdSchema = z.uuid({
  error: "Invalid campaign ID",
});

export type CreateCampaignInput = z.infer<
  typeof createCampaignSchema
>;

export type UpdateCampaignInput = z.infer<
  typeof updateCampaignSchema
>;