import { apiRoute } from "@/lib/api/handler";
import { ok, readJson } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { eligibilityDecisionSchema } from "@/lib/validations";
import { decideEligibility } from "@/lib/services/enrollments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API-07 — record a manual eligibility decision (ADMIN).
 * Body: `{ "eligibility": "ELIGIBLE" | "INELIGIBLE" }`.
 * Rejected with 409 RECEIPT_EXISTS once aid has been recorded.
 */
export const PATCH = apiRoute<{ id: string }>(
  "enrollments.eligibility",
  async (request, ctx) => {
    const actor = await requireStaff(request, ADMIN_ONLY);
    const enrollmentId = routeId(ctx.params);
    const body = await readJson(request, eligibilityDecisionSchema);
    return ok(
      ctx.requestId,
      await decideEligibility(actor, enrollmentId, body.eligibility),
    );
  },
);
