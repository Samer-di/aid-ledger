import { apiRoute } from "@/lib/api/handler";
import { ok, readQuery } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { paginationSchema } from "@/lib/validations";
import { listBeneficiaryReceipts } from "@/lib/services/beneficiaries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** API-11 — a beneficiary's receipt history across campaigns (ADMIN). */
export const GET = apiRoute<{ id: string }>(
  "beneficiaries.receipts",
  async (request, ctx) => {
    await requireStaff(request, ADMIN_ONLY);
    const id = routeId(ctx.params);
    const query = readQuery(request, paginationSchema);
    return ok(ctx.requestId, await listBeneficiaryReceipts(id, query));
  },
);
