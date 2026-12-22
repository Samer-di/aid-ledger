import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  beneficiary,
  campaign,
  enrollment,
  receipt,
  staffUser,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";

/*
 * QR verification — API-08 (PRD R3, BR-05, BR-06). Read only: scanning never
 * writes a receipt or changes eligibility. Returns only the minimum details a
 * volunteer needs to verify the person in front of them.
 */

export type VerificationResult = {
  beneficiary: { id: string; reference: string; fullName: string };
  campaignId: string;
  enrollmentId: string | null;
  eligibility: "PENDING" | "ELIGIBLE" | "INELIGIBLE" | "NOT_REGISTERED";
  served: boolean;
  receiptId: string | null;
  recordedAt: Date | null;
  recordedByName: string | null;
};

export async function verifyQrToken(
  campaignId: string,
  qrToken: string,
): Promise<VerificationResult> {
  const [campaignRow] = await db
    .select({ id: campaign.id })
    .from(campaign)
    .where(eq(campaign.id, campaignId))
    .limit(1);
  if (!campaignRow) {
    throw new ApiError(
      "UNKNOWN_CAMPAIGN",
      "The selected campaign was not found.",
    );
  }

  const [row] = await db
    .select({
      id: beneficiary.id,
      reference: beneficiary.reference,
      fullName: beneficiary.fullName,
      enrollmentId: enrollment.id,
      eligibility: enrollment.eligibility,
      receiptId: receipt.id,
      recordedAt: receipt.recordedAt,
      recordedByName: staffUser.name,
    })
    .from(beneficiary)
    .leftJoin(
      enrollment,
      and(
        eq(enrollment.beneficiaryId, beneficiary.id),
        eq(enrollment.campaignId, campaignId),
      ),
    )
    .leftJoin(receipt, eq(receipt.enrollmentId, enrollment.id))
    .leftJoin(staffUser, eq(staffUser.id, receipt.recordedBy))
    .where(eq(beneficiary.qrToken, qrToken))
    .limit(1);

  if (!row) {
    throw new ApiError(
      "UNKNOWN_QR",
      "This QR code was not recognized. Rescan, or ask an administrator to reprint the card.",
    );
  }

  return {
    beneficiary: {
      id: row.id,
      reference: row.reference,
      fullName: row.fullName,
    },
    campaignId,
    enrollmentId: row.enrollmentId,
    eligibility: row.eligibility ?? "NOT_REGISTERED",
    served: row.receiptId !== null,
    receiptId: row.receiptId,
    recordedAt: row.recordedAt,
    recordedByName: row.recordedByName,
  };
}
