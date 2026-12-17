import { and, desc, eq, ne, sql, type SQL } from "drizzle-orm";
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
import { isUniqueViolation } from "@/lib/api/db-errors";
import type { Actor } from "@/lib/api/guard";
import { writeAudit } from "./audit";
import { escapeLike } from "./db";
import { generateQrToken, generateReference } from "./identifiers";

/*
 * Beneficiary service — API-02, API-03, API-11 (PRD R2, R3, R5).
 * The QR token is never returned in JSON; it only leaves the server inside
 * the rendered QR image (API-03).
 */

const publicColumns = {
  id: beneficiary.id,
  reference: beneficiary.reference,
  fullName: beneficiary.fullName,
  createdAt: beneficiary.createdAt,
  updatedAt: beneficiary.updatedAt,
};

export type BeneficiaryDto = {
  id: string;
  reference: string;
  fullName: string;
  createdAt: Date;
  updatedAt: Date;
};

function notFound(): never {
  throw new ApiError("NOT_FOUND", "Beneficiary not found.");
}

const nameKey = sql<string>`lower(${beneficiary.fullName})`;

/** Search by reference (exact) or name (case-insensitive prefix). */
export async function searchBeneficiaries(input: {
  q?: string;
  cursor?: string;
  limit: number;
}) {
  const after = decodeCursor(input.cursor, ["text", "uuid"]);
  const conditions: SQL[] = [];

  const q = input.q?.trim();
  if (q) {
    const prefix = `${escapeLike(q.toLowerCase())}%`;
    conditions.push(
      sql`(upper(${beneficiary.reference}) = ${q.toUpperCase()} OR ${nameKey} LIKE ${prefix})`,
    );
  }
  if (after) {
    conditions.push(
      sql`(${nameKey}, ${beneficiary.id}) > (${after[0]}, ${after[1]}::uuid)`,
    );
  }

  const rows = await db
    .select({ ...publicColumns, sortName: nameKey })
    .from(beneficiary)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(nameKey, beneficiary.id)
    .limit(input.limit + 1);

  return toPage(
    rows,
    input.limit,
    (row) => [row.sortName, row.id],
    (row): BeneficiaryDto => ({
      id: row.id,
      reference: row.reference,
      fullName: row.fullName,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }),
  );
}

export async function createBeneficiary(actor: Actor, fullName: string) {
  // Generated values are unique with overwhelming probability; on the rare
  // collision the whole transaction is retried with fresh values (TDD §4.3).
  for (let attempt = 1; ; attempt += 1) {
    try {
      const created = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(beneficiary)
          .values({
            fullName,
            reference: generateReference(),
            qrToken: generateQrToken(),
          })
          .returning(publicColumns);

        await writeAudit(tx, actor.id, row.id, {
          action: "BENEFICIARY_CREATED",
          targetType: "BENEFICIARY",
          changes: { fields: ["fullName"] },
        });

        return row;
      });

      const possibleMatches = await findPossibleMatches(
        created.fullName,
        created.id,
      );
      return { beneficiary: created, possibleMatches };
    } catch (error) {
      const collision =
        isUniqueViolation(error, "beneficiary_reference_unique") ||
        isUniqueViolation(error, "beneficiary_qr_token_unique");
      if (!collision || attempt >= 3) throw error;
    }
  }
}

/**
 * Other records with the same normalized name, for administrator review.
 * Matches are suggestions only; nothing is merged or rejected (TDD §4.1).
 */
async function findPossibleMatches(fullName: string, excludeId: string) {
  return db
    .select({
      id: beneficiary.id,
      reference: beneficiary.reference,
      fullName: beneficiary.fullName,
    })
    .from(beneficiary)
    .where(
      and(eq(nameKey, fullName.toLowerCase()), ne(beneficiary.id, excludeId)),
    )
    .orderBy(beneficiary.createdAt)
    .limit(10);
}

export async function updateBeneficiaryName(
  actor: Actor,
  id: string,
  fullName: string,
) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(beneficiary)
      .set({ fullName })
      .where(eq(beneficiary.id, id))
      .returning(publicColumns);

    if (!row) notFound();

    await writeAudit(tx, actor.id, row.id, {
      action: "BENEFICIARY_UPDATED",
      targetType: "BENEFICIARY",
      changes: { fields: ["fullName"] },
    });

    return row;
  });
}

/** Beneficiary with its campaign registrations and served status. */
export async function getBeneficiary(id: string) {
  const [row] = await db
    .select(publicColumns)
    .from(beneficiary)
    .where(eq(beneficiary.id, id))
    .limit(1);
  if (!row) notFound();

  const enrollments = await db
    .select({
      enrollmentId: enrollment.id,
      campaignId: campaign.id,
      campaignName: campaign.name,
      eligibility: enrollment.eligibility,
      decidedAt: enrollment.decidedAt,
      receiptId: receipt.id,
      recordedAt: receipt.recordedAt,
    })
    .from(enrollment)
    .innerJoin(campaign, eq(campaign.id, enrollment.campaignId))
    .leftJoin(receipt, eq(receipt.enrollmentId, enrollment.id))
    .where(eq(enrollment.beneficiaryId, id))
    .orderBy(desc(enrollment.createdAt));

  return {
    ...row,
    enrollments: enrollments.map((e) => ({
      enrollmentId: e.enrollmentId,
      campaign: { id: e.campaignId, name: e.campaignName },
      eligibility: e.eligibility,
      decidedAt: e.decidedAt,
      served: e.receiptId !== null,
      receiptId: e.receiptId,
      recordedAt: e.recordedAt,
    })),
  };
}

/** Private QR locator for rendering a card (API-03). */
export async function getQrCardData(id: string) {
  const [row] = await db
    .select({ reference: beneficiary.reference, qrToken: beneficiary.qrToken })
    .from(beneficiary)
    .where(eq(beneficiary.id, id))
    .limit(1);
  if (!row) notFound();
  return row;
}

/** Receipt history across campaigns (API-11). */
export async function listBeneficiaryReceipts(
  id: string,
  input: { cursor?: string; limit: number },
) {
  const [exists] = await db
    .select({ id: beneficiary.id })
    .from(beneficiary)
    .where(eq(beneficiary.id, id))
    .limit(1);
  if (!exists) notFound();

  const after = decodeCursor(input.cursor, ["timestamp", "uuid"]);
  const recordedKey = sql<string>`${receipt.recordedAt}::text`;

  const rows = await db
    .select({
      id: receipt.id,
      enrollmentId: receipt.enrollmentId,
      recordedAt: receipt.recordedAt,
      recordedKey,
      campaignId: campaign.id,
      campaignName: campaign.name,
      recordedById: staffUser.id,
      recordedByName: staffUser.name,
    })
    .from(receipt)
    .innerJoin(enrollment, eq(enrollment.id, receipt.enrollmentId))
    .innerJoin(campaign, eq(campaign.id, enrollment.campaignId))
    .innerJoin(staffUser, eq(staffUser.id, receipt.recordedBy))
    .where(
      and(
        eq(enrollment.beneficiaryId, id),
        after
          ? sql`(${receipt.recordedAt}, ${receipt.id}) < (${after[0]}::timestamptz, ${after[1]}::uuid)`
          : undefined,
      ),
    )
    .orderBy(desc(receipt.recordedAt), desc(receipt.id))
    .limit(input.limit + 1);

  return toPage(
    rows,
    input.limit,
    (row) => [row.recordedKey, row.id],
    (row) => ({
      id: row.id,
      enrollmentId: row.enrollmentId,
      recordedAt: row.recordedAt,
      campaign: { id: row.campaignId, name: row.campaignName },
      recordedBy: { id: row.recordedById, name: row.recordedByName },
    }),
  );
}
