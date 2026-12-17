import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { beneficiary, campaign, enrollment, receipt } from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";
import { isUniqueViolation } from "@/lib/api/db-errors";
import type { Actor } from "@/lib/api/guard";
import { writeAudit } from "./audit";

/*
 * Enrollment service — API-06, API-07 (PRD R2, BR-02, BR-03).
 *
 * Enrollment uniqueness is enforced by the composite UNIQUE constraint, so
 * concurrent duplicate attempts produce exactly one row (TDD §4.2).
 * Eligibility decisions lock the enrollment row, the same lock the receipt
 * transaction takes, so a decision and a receipt can never race (TDD §4.3).
 */

export async function enrollBeneficiary(
  actor: Actor,
  campaignId: string,
  beneficiaryId: string,
) {
  const [[campaignRow], [beneficiaryRow]] = await Promise.all([
    db
      .select({ id: campaign.id })
      .from(campaign)
      .where(eq(campaign.id, campaignId))
      .limit(1),
    db
      .select({ id: beneficiary.id })
      .from(beneficiary)
      .where(eq(beneficiary.id, beneficiaryId))
      .limit(1),
  ]);
  if (!campaignRow) throw new ApiError("NOT_FOUND", "Campaign not found.");
  if (!beneficiaryRow) {
    throw new ApiError("NOT_FOUND", "Beneficiary not found.");
  }

  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(enrollment)
        .values({ beneficiaryId, campaignId })
        .returning({
          id: enrollment.id,
          beneficiaryId: enrollment.beneficiaryId,
          campaignId: enrollment.campaignId,
          eligibility: enrollment.eligibility,
          createdAt: enrollment.createdAt,
        });

      await writeAudit(tx, actor.id, row.id, {
        action: "ENROLLMENT_CREATED",
        targetType: "ENROLLMENT",
        changes: { beneficiaryId, campaignId },
      });

      return row;
    });
  } catch (error) {
    if (!isUniqueViolation(error, "enrollment_beneficiary_campaign_unique")) {
      throw error;
    }

    const [existing] = await db
      .select({ id: enrollment.id, eligibility: enrollment.eligibility })
      .from(enrollment)
      .where(
        and(
          eq(enrollment.beneficiaryId, beneficiaryId),
          eq(enrollment.campaignId, campaignId),
        ),
      )
      .limit(1);

    throw new ApiError(
      "ALREADY_REGISTERED",
      "This beneficiary is already registered in this campaign.",
      existing
        ? { enrollmentId: existing.id, eligibility: existing.eligibility }
        : undefined,
    );
  }
}

export async function decideEligibility(
  actor: Actor,
  enrollmentId: string,
  decision: "ELIGIBLE" | "INELIGIBLE",
) {
  return db.transaction(async (tx) => {
    // Lock the enrollment row; a concurrent receipt confirmation waits here
    // (or we wait for it) and then sees the latest committed state.
    const locked = await tx.execute<{
      eligibility: "PENDING" | "ELIGIBLE" | "INELIGIBLE";
    }>(
      sql`SELECT eligibility FROM enrollment WHERE id = ${enrollmentId} FOR UPDATE`,
    );
    const current = locked.rows[0];
    if (!current) throw new ApiError("NOT_FOUND", "Enrollment not found.");

    const [existingReceipt] = await tx
      .select({ id: receipt.id })
      .from(receipt)
      .where(eq(receipt.enrollmentId, enrollmentId))
      .limit(1);
    if (existingReceipt) {
      throw new ApiError(
        "RECEIPT_EXISTS",
        "Eligibility cannot change after aid has been recorded.",
        { receiptId: existingReceipt.id },
      );
    }

    const select = {
      id: enrollment.id,
      beneficiaryId: enrollment.beneficiaryId,
      campaignId: enrollment.campaignId,
      eligibility: enrollment.eligibility,
      decidedBy: enrollment.decidedBy,
      decidedAt: enrollment.decidedAt,
    };

    if (current.eligibility === decision) {
      // Same decision again: nothing changes and nothing is audited.
      const [row] = await tx
        .select(select)
        .from(enrollment)
        .where(eq(enrollment.id, enrollmentId));
      return { enrollment: row, changed: false };
    }

    const [row] = await tx
      .update(enrollment)
      .set({
        eligibility: decision,
        decidedBy: actor.id,
        decidedAt: sql`now()`,
      })
      .where(eq(enrollment.id, enrollmentId))
      .returning(select);

    await writeAudit(tx, actor.id, enrollmentId, {
      action: "ELIGIBILITY_DECIDED",
      targetType: "ENROLLMENT",
      changes: {
        from: current.eligibility,
        to: decision,
        reason:
          current.eligibility === "PENDING"
            ? "INITIAL_ASSESSMENT"
            : "REASSESSMENT",
      },
    });

    return { enrollment: row, changed: true };
  });
}
