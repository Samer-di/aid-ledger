import { z } from "zod";

/** Cursor pagination (TDD §5.1): default 25, maximum 100. */
export const paginationSchema = z.strictObject({
  cursor: z.string().max(200).optional(),
  limit: z.coerce
    .number({ error: "Limit must be a number" })
    .int("Limit must be a whole number")
    .min(1, "Limit must be at least 1")
    .max(100, "Limit must not exceed 100")
    .default(25),
});

export const beneficiarySearchSchema = paginationSchema.extend({
  q: z
    .string()
    .trim()
    .max(120, "Search must not exceed 120 characters")
    .optional(),
});

export const reportListSchema = z.enum(
  ["REGISTERED", "ELIGIBLE", "SERVED", "NOT_SERVED"],
  { error: "Unknown report list" },
);

export const campaignReportQuerySchema = paginationSchema.extend({
  list: reportListSchema.default("NOT_SERVED"),
});

export type ReportList = z.infer<typeof reportListSchema>;
