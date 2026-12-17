import { apiRoute } from "@/lib/api/handler";
import { ApiError, ok, readJson } from "@/lib/api/http";
import { ADMIN_ONLY, STAFF, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { updateCampaignSchema } from "@/lib/validations";
import { getCampaign, updateCampaign } from "@/lib/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

/** Campaign detail (ADMIN, VOLUNTEER). */
export const GET = apiRoute<Params>("campaigns.get", async (request, ctx) => {
  await requireStaff(request, STAFF);
  const campaign = await getCampaign(routeId(ctx.params));
  if (!campaign) throw new ApiError("NOT_FOUND", "Campaign not found.");
  return ok(ctx.requestId, campaign);
});

/** API-05 — rename a campaign (ADMIN). */
export const PATCH = apiRoute<Params>(
  "campaigns.update",
  async (request, ctx) => {
    const actor = await requireStaff(request, ADMIN_ONLY);
    const id = routeId(ctx.params);
    const body = await readJson(request, updateCampaignSchema);
    return ok(ctx.requestId, await updateCampaign(actor, id, body));
  },
);
