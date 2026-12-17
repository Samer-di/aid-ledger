import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { receipt } from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";
import { isUniqueViolation } from "@/lib/api/db-errors";
import type { Actor } from "@/lib/api/guard";
import { writeAudit } from "./audit";

/*
 * Receipt transaction — API-09 (PRD R4, BR-03, BR-04; TDD §4.3).
 *
 *   begin → SELECT … FOR UPDATE on the enrollment → existing receipt? →
 *   Eligible? → insert receipt + audit → commit
 *
 * Competing confirmations serialize on the enrollment row lock; the second
 * one sees the committed receipt and gets 409 ALREADY_SERVED. The UNIQUE
 * constraint on receipt.enrollment_id is the final barrier. The enrollment
 * ID is the retry key: a retry after a lost response never creates a second
 * receipt and returns the existing receipt ID.
 */

function alreadyServed(receiptId: string, recordedAt?: Date): never {
  throw new ApiError(
    "ALREADY_SERVED",
    "Aid has already been recorded for this campaign.",
    { receiptId, ...(recordedAt ? { recordedAt } : {}) },
  );
}

export async function confirmReceipt(actor: Actor, enrollmentId: string) {
  try {
    return await db.transaction(async (tx) => {
      const locked = await tx.execute<{
        eligibility: "PENDING" | "ELIGIBLE" | "INELIGIBLE";
      }>(
        sql`SELECT eligibility FROM enrollment WHERE id = ${enrollmentId} FOR UPDATE`,
      );
      const current = locked.rows[0];
      if (!current) {
        throw new ApiError(
          "NOT_FOUND",
          "This beneficiary is not registered in the selected campaign.",
        );
      }

      // Check for an existing receipt first, so a retry reports SERVED.
      const [existing] = await tx
        .select({ id: receipt.id, recordedAt: receipt.recordedAt })
        .from(receipt)
        .where(eq(receipt.enrollmentId, enrollmentId))
        .limit(1);
      if (existing) alreadyServed(existing.id, existing.recordedAt);

      if (current.eligibility !== "ELIGIBLE") {
        throw new ApiError(
          "NOT_ELIGIBLE",
          "This beneficiary is not eligible in this campaign.",
          { eligibility: current.eligibility },
        );
      }

      const [created] = await tx
        .insert(receipt)
        .values({ enrollmentId, recordedBy: actor.id })
        .returning({
          id: receipt.id,
          enrollmentId: receipt.enrollmentId,
          recordedAt: receipt.recordedAt,
        });

      await writeAudit(tx, actor.id, created.id, {
        action: "RECEIPT_RECORDED",
        targetType: "RECEIPT",
        changes: { enrollmentId },
      });

      return { ...created, status: "SERVED" as const };
    });
  } catch (error) {
    if (!isUniqueViolation(error, "receipt_enrollment_id_unique")) throw error;

    const [existing] = await db
      .select({ id: receipt.id, recordedAt: receipt.recordedAt })
      .from(receipt)
      .where(eq(receipt.enrollmentId, enrollmentId))
      .limit(1);
    if (existing) alreadyServed(existing.id, existing.recordedAt);
    throw error;
  }
}
