import { z } from "zod";

export const createReceiptSchema = z.strictObject({
  enrollmentId: z.uuid({
    error: "Invalid enrollment ID",
  }),
});

export const receiptIdSchema = z.uuid({
  error: "Invalid receipt ID",
});

export type CreateReceiptInput = z.infer<
  typeof createReceiptSchema
>;