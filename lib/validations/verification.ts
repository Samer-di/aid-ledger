import { z } from "zod";

/** 32 random bytes encoded as unpadded base64url. */
export const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const qrTokenSchema = z
  .string()
  .regex(QR_TOKEN_PATTERN, "QR code is not a valid AidLedger code");

/** API-08 body: resolve a scanned QR token within the selected campaign. */
export const verificationSchema = z.strictObject({
  campaignId: z.uuid({
    error: "Invalid campaign ID",
  }),

  qrToken: qrTokenSchema,
});

export type VerificationInput = z.infer<typeof verificationSchema>;
