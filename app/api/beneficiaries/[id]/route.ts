import { apiRoute } from "@/lib/api/handler";
import { ok, readJson } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { updateBeneficiarySchema } from "@/lib/validations";
import {
  getBeneficiary,
  updateBeneficiaryName,
} from "@/lib/services/beneficiaries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { id: string };

/** Beneficiary detail with campaign registrations and served status (ADMIN). */
export const GET = apiRoute<Params>(
  "beneficiaries.get",
  async (request, ctx) => {
    await requireStaff(request, ADMIN_ONLY);
    const id = routeId(ctx.params);
    return ok(ctx.requestId, await getBeneficiary(id));
  },
);

/** API-02 — update a beneficiary's name (ADMIN). */
export const PATCH = apiRoute<Params>(
  "beneficiaries.update",
  async (request, ctx) => {
    const actor = await requireStaff(request, ADMIN_ONLY);
    const id = routeId(ctx.params);
    const body = await readJson(request, updateBeneficiarySchema);
    return ok(
      ctx.requestId,
      await updateBeneficiaryName(actor, id, body.fullName),
    );
  },
);
