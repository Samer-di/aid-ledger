import { randomBytes, randomUUID } from "node:crypto";

/*
 * Generated beneficiary identifiers (TDD §4.1 beneficiary).
 * - reference: human-readable, `AL-` + random UUID hex (35 characters)
 * - QR token: opaque locator, 32 CSPRNG bytes as unpadded base64url
 *   (43 characters). It carries no personal data.
 */

export function generateReference(): string {
  return `AL-${randomUUID().replace(/-/g, "").toUpperCase()}`;
}

export function generateQrToken(): string {
  return randomBytes(32).toString("base64url");
}
