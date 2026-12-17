import { apiRoute } from "@/lib/api/handler";
import { ok, readJson } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { enrollInCampaignSchema } from "@/lib/validations";
import { enrollBeneficiary } from "@/lib/services/enrollments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API-06 — register a beneficiary once in a campaign (ADMIN).
 * New enrollments start PENDING. A repeat returns 409 ALREADY_REGISTERED
 * with the existing enrollment ID.
 */
export const POST = apiRoute<{ id: string }>(
  "enrollments.create",
  async (request, ctx) => {
    const actor = await requireStaff(request, ADMIN_ONLY);
    const campaignId = routeId(ctx.params);
    const body = await readJson(request, enrollInCampaignSchema);
    return ok(
      ctx.requestId,
      await enrollBeneficiary(actor, campaignId, body.beneficiaryId),
      201,
    );
  },
);
