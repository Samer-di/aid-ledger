import { z } from "zod";

export const createReceiptSchema = z.strictObject({
  enrollmentId: z.uuid({
    error: "Invalid enrollment ID",
  }),
});

/**
 * API-09 body. Collection must be explicitly confirmed; the actor, time and
 * eligibility are always taken from the server, never from the client.
 */
export const confirmReceiptSchema = z.strictObject({
  confirmed: z.literal(true, {
    error: "Receipt must be explicitly confirmed",
  }),
});

export const receiptIdSchema = z.uuid({
  error: "Invalid receipt ID",
});

export type CreateReceiptInput = z.infer<typeof createReceiptSchema>;
