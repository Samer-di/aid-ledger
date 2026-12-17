import { apiRoute } from "@/lib/api/handler";
import { ok, readJson } from "@/lib/api/http";
import { STAFF, requireStaff } from "@/lib/api/guard";
import { consumeRateLimit } from "@/lib/services/rate-limit";
import { verifyQrToken } from "@/lib/services/verification";
import { verificationSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API-08 — resolve a scanned QR token within the selected campaign
 * (ADMIN, VOLUNTEER). Read only: no receipt is written. The token travels in
 * the body only, never in the URL or logs. 60 requests/minute per staff member.
 */
export const POST = apiRoute("verifications.create", async (request, ctx) => {
  const actor = await requireStaff(request, STAFF);
  await consumeRateLimit(`verify:${actor.id}`, { windowSeconds: 60, max: 60 });
  const body = await readJson(request, verificationSchema);
  return ok(ctx.requestId, await verifyQrToken(body.campaignId, body.qrToken));
});
