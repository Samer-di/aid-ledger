import { requireStaffPage } from "@/lib/session";
import BeneficiariesPage from "@/components/staff/beneficiaries/BeneficiariesPage";

/* ADMIN: search, browse and register beneficiaries. */
export default async function StaffBeneficiariesPage() {
  await requireStaffPage(["ADMIN"]);
  return <BeneficiariesPage />;
}
