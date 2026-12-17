import { apiRoute } from "@/lib/api/handler";
import { ok, readJson, readQuery } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import {
  beneficiarySearchSchema,
  createBeneficiarySchema,
} from "@/lib/validations";
import {
  createBeneficiary,
  searchBeneficiaries,
} from "@/lib/services/beneficiaries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** API-02 — search beneficiaries by reference or name prefix (ADMIN). */
export const GET = apiRoute("beneficiaries.search", async (request, ctx) => {
  await requireStaff(request, ADMIN_ONLY);
  const query = readQuery(request, beneficiarySearchSchema);
  return ok(ctx.requestId, await searchBeneficiaries(query));
});

/** API-02 — create a beneficiary; reference and QR token are generated (ADMIN). */
export const POST = apiRoute("beneficiaries.create", async (request, ctx) => {
  const actor = await requireStaff(request, ADMIN_ONLY);
  const body = await readJson(request, createBeneficiarySchema);
  return ok(ctx.requestId, await createBeneficiary(actor, body.fullName), 201);
});
