/*
 * Shapes of the data the AidLedger API returns (see lib/services/*).
 * Dates arrive as ISO strings in JSON. The QR token is never in JSON — it only
 * exists inside the QR image and what a scanner reads from it.
 */

import type { Page } from "@/lib/api-client";

export type Eligibility = "PENDING" | "ELIGIBLE" | "INELIGIBLE";

export type Campaign = {
  id: string;
  name: string;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BeneficiarySummary = {
  id: string;
  reference: string;
  fullName: string;
  createdAt: string;
  updatedAt: string;
};

/** POST /beneficiaries — the new record plus same-name records to review. */
export type CreatedBeneficiary = {
  beneficiary: BeneficiarySummary;
  possibleMatches: { id: string; reference: string; fullName: string }[];
};

/** GET /beneficiaries/{id} */
export type BeneficiaryDetail = BeneficiarySummary & {
  enrollments: {
    enrollmentId: string;
    campaign: { id: string; name: string };
    eligibility: Eligibility;
    decidedAt: string | null;
    served: boolean;
    receiptId: string | null;
    recordedAt: string | null;
  }[];
};

/** GET /beneficiaries/{id}/receipts (items) */
export type ReceiptHistoryItem = {
  id: string;
  enrollmentId: string;
  recordedAt: string;
  campaign: { id: string; name: string };
  recordedBy: { id: string; name: string };
};

/** POST /campaigns/{id}/enrollments */
export type Enrollment = {
  id: string;
  beneficiaryId: string;
  campaignId: string;
  eligibility: Eligibility;
  createdAt: string;
};

export type ReportList = "REGISTERED" | "ELIGIBLE" | "SERVED" | "NOT_SERVED";

export type ReportRow = {
  enrollmentId: string;
  beneficiary: { id: string; reference: string; fullName: string };
  eligibility: Eligibility;
  served: boolean;
  receipt: {
    id: string;
    recordedAt: string;
    recordedBy: { id: string | null; name: string | null };
  } | null;
};

/** GET /campaigns/{id}/report */
export type CampaignReport = {
  campaign: { id: string; name: string };
  totals: {
    registered: number;
    eligible: number;
    served: number;
    registeredNotServed: number;
  };
  list: { name: ReportList } & Page<ReportRow>;
};

/** POST /verifications */
export type VerificationResult = {
  beneficiary: { id: string; reference: string; fullName: string };
  campaignId: string;
  enrollmentId: string | null;
  eligibility: Eligibility | "NOT_REGISTERED";
  served: boolean;
  receiptId: string | null;
  recordedAt: string | null;
  recordedByName?: string | null;
};

/** POST /enrollments/{id}/receipt */
export type Receipt = {
  id: string;
  enrollmentId: string;
  recordedAt: string;
  status: "SERVED";
};
