import { apiRoute } from "@/lib/api/handler";
import { ok, readJson } from "@/lib/api/http";
import { STAFF, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { confirmReceipt } from "@/lib/services/receipts";
import { confirmReceiptSchema } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API-09 — explicitly confirm aid collection (ADMIN, VOLUNTEER).
 * Body: `{ "confirmed": true }`. The actor and time come from the server.
 * Duplicates and retries return 409 ALREADY_SERVED with the existing receipt ID.
 */
export const POST = apiRoute<{ id: string }>(
  "receipts.confirm",
  async (request, ctx) => {
    const actor = await requireStaff(request, STAFF);
    const enrollmentId = routeId(ctx.params);
    await readJson(request, confirmReceiptSchema);
    return ok(ctx.requestId, await confirmReceipt(actor, enrollmentId), 201);
  },
);
