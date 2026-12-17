import { apiRoute } from "@/lib/api/handler";
import { ok, readJson, readQuery } from "@/lib/api/http";
import { ADMIN_ONLY, STAFF, requireStaff } from "@/lib/api/guard";
import { createCampaignSchema, paginationSchema } from "@/lib/validations";
import { createCampaign, listCampaigns } from "@/lib/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** API-04 — list campaigns for selection (ADMIN, VOLUNTEER). */
export const GET = apiRoute("campaigns.list", async (request, ctx) => {
  await requireStaff(request, STAFF);
  const query = readQuery(request, paginationSchema);
  return ok(ctx.requestId, await listCampaigns(query));
});

/** API-05 — create a campaign (ADMIN). */
export const POST = apiRoute("campaigns.create", async (request, ctx) => {
  const actor = await requireStaff(request, ADMIN_ONLY);
  const body = await readJson(request, createCampaignSchema);
  return ok(ctx.requestId, await createCampaign(actor, body), 201);
});
