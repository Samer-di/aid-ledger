import { apiRoute } from "@/lib/api/handler";
import { ok, readQuery } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { campaignReportQuerySchema } from "@/lib/validations";
import { getCampaignReport } from "@/lib/services/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API-10 — campaign totals plus one selected list (ADMIN).
 * `?list=REGISTERED|ELIGIBLE|SERVED|NOT_SERVED` (default NOT_SERVED).
 */
export const GET = apiRoute<{ id: string }>(
  "campaigns.report",
  async (request, ctx) => {
    await requireStaff(request, ADMIN_ONLY);
    const campaignId = routeId(ctx.params);
    const query = readQuery(request, campaignReportQuerySchema);
    return ok(ctx.requestId, await getCampaignReport(campaignId, query));
  },
);
