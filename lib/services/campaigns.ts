import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { campaign } from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";
import { decodeCursor, toPage } from "@/lib/api/cursor";
import type { Actor } from "@/lib/api/guard";
import type {
  CreateCampaignInput,
  UpdateCampaignInput,
} from "@/lib/validations";
import { writeAudit } from "./audit";

/* Campaign service — API-04, API-05 (PRD R2, R3). */

const publicColumns = {
  id: campaign.id,
  name: campaign.name,
  scheduledAt: campaign.scheduledAt,
  createdAt: campaign.createdAt,
  updatedAt: campaign.updatedAt,
};

export function campaignNotFound(): never {
  throw new ApiError("NOT_FOUND", "Campaign not found.");
}

/** Newest first, for campaign selection. */
export async function listCampaigns(input: { cursor?: string; limit: number }) {
  const after = decodeCursor(input.cursor, ["timestamp", "uuid"]);
  const createdKey = sql<string>`${campaign.createdAt}::text`;

  const rows = await db
    .select({ ...publicColumns, createdKey })
    .from(campaign)
    .where(
      after
        ? sql`(${campaign.createdAt}, ${campaign.id}) < (${after[0]}::timestamptz, ${after[1]}::uuid)`
        : undefined,
    )
    .orderBy(desc(campaign.createdAt), desc(campaign.id))
    .limit(input.limit + 1);

  return toPage(
    rows,
    input.limit,
    (row) => [row.createdKey, row.id],
    (row) => ({
      id: row.id,
      name: row.name,
      scheduledAt: row.scheduledAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }),
  );
}

export async function getCampaign(id: string) {
  const [row] = await db
    .select(publicColumns)
    .from(campaign)
    .where(eq(campaign.id, id))
    .limit(1);
  return row;
}

export async function createCampaign(actor: Actor, input: CreateCampaignInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(campaign)
      .values({
        name: input.name,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      })
      .returning(publicColumns);

    await writeAudit(tx, actor.id, row.id, {
      action: "CAMPAIGN_CREATED",
      targetType: "CAMPAIGN",
      changes: {
        fields: input.scheduledAt ? ["name", "scheduledAt"] : ["name"],
      },
    });

    return row;
  });
}

export async function updateCampaign(
  actor: Actor,
  id: string,
  input: UpdateCampaignInput,
) {
  const changes: { name?: string; scheduledAt?: Date | null } = {};
  const fields: Array<"name" | "scheduledAt"> = [];

  if (input.name !== undefined) {
    changes.name = input.name;
    fields.push("name");
  }
  if (input.scheduledAt !== undefined) {
    changes.scheduledAt = input.scheduledAt
      ? new Date(input.scheduledAt)
      : null;
    fields.push("scheduledAt");
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(campaign)
      .set(changes)
      .where(eq(campaign.id, id))
      .returning(publicColumns);

    if (!row) campaignNotFound();

    await writeAudit(tx, actor.id, row.id, {
      action: "CAMPAIGN_UPDATED",
      targetType: "CAMPAIGN",
      changes: { fields },
    });

    return row;
  });
}
