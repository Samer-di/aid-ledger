import { and, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  beneficiary,
  campaign,
  enrollment,
  receipt,
  staffUser,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";
import { decodeCursor, toPage } from "@/lib/api/cursor";
import type { ReportList } from "@/lib/validations";

/*
 * Campaign report — API-10 (PRD R5, BR-07; TDD §5.2 report definitions).
 *
 *   Registered               = enrollments in the campaign
 *   Eligible                 = enrollments currently ELIGIBLE (served or not)
 *   Served                   = enrollments with a receipt
 *   Registered but not served = enrollments without a receipt
 *
 * Totals and the selected list come from one read-only REPEATABLE READ
 * transaction, so they agree within a response. No stored counters.
 */

const LIST_FILTERS: Record<ReportList, SQL | undefined> = {
  REGISTERED: undefined,
  ELIGIBLE: sql`${enrollment.eligibility} = 'ELIGIBLE'`,
  SERVED: sql`${receipt.id} IS NOT NULL`,
  NOT_SERVED: sql`${receipt.id} IS NULL`,
};

export async function getCampaignReport(
  campaignId: string,
  input: { list: ReportList; cursor?: string; limit: number },
) {
  const after = decodeCursor(input.cursor, ["text", "uuid"]);
  const nameKey = sql<string>`lower(${beneficiary.fullName})`;

  return db.transaction(
    async (tx) => {
      const [campaignRow] = await tx
        .select({ id: campaign.id, name: campaign.name })
        .from(campaign)
        .where(eq(campaign.id, campaignId))
        .limit(1);
      if (!campaignRow) throw new ApiError("NOT_FOUND", "Campaign not found.");

      const [totals] = await tx
        .select({
          registered: sql<number>`count(*)::int`,
          eligible: sql<number>`(count(*) FILTER (WHERE ${enrollment.eligibility} = 'ELIGIBLE'))::int`,
          served: sql<number>`count(${receipt.id})::int`,
          registeredNotServed: sql<number>`(count(*) FILTER (WHERE ${receipt.id} IS NULL))::int`,
        })
        .from(enrollment)
        .leftJoin(receipt, eq(receipt.enrollmentId, enrollment.id))
        .where(eq(enrollment.campaignId, campaignId));

      const rows = await tx
        .select({
          enrollmentId: enrollment.id,
          eligibility: enrollment.eligibility,
          beneficiaryId: beneficiary.id,
          reference: beneficiary.reference,
          fullName: beneficiary.fullName,
          sortName: nameKey,
          receiptId: receipt.id,
          recordedAt: receipt.recordedAt,
          recordedById: staffUser.id,
          recordedByName: staffUser.name,
        })
        .from(enrollment)
        .innerJoin(beneficiary, eq(beneficiary.id, enrollment.beneficiaryId))
        .leftJoin(receipt, eq(receipt.enrollmentId, enrollment.id))
        .leftJoin(staffUser, eq(staffUser.id, receipt.recordedBy))
        .where(
          and(
            eq(enrollment.campaignId, campaignId),
            LIST_FILTERS[input.list],
            after
              ? sql`(${nameKey}, ${enrollment.id}) > (${after[0]}, ${after[1]}::uuid)`
              : undefined,
          ),
        )
        .orderBy(nameKey, enrollment.id)
        .limit(input.limit + 1);

      const page = toPage(
        rows,
        input.limit,
        (row) => [row.sortName, row.enrollmentId],
        (row) => ({
          enrollmentId: row.enrollmentId,
          beneficiary: {
            id: row.beneficiaryId,
            reference: row.reference,
            fullName: row.fullName,
          },
          eligibility: row.eligibility,
          served: row.receiptId !== null,
          receipt: row.receiptId
            ? {
                id: row.receiptId,
                recordedAt: row.recordedAt,
                recordedBy: { id: row.recordedById, name: row.recordedByName },
              }
            : null,
        }),
      );

      return {
        campaign: campaignRow,
        totals: {
          registered: totals.registered,
          eligible: totals.eligible,
          served: totals.served,
          registeredNotServed: totals.registeredNotServed,
        },
        list: { name: input.list, ...page },
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
