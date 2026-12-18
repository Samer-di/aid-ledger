import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/session";
import BeneficiaryDetail from "@/components/staff/beneficiaries/BeneficiaryDetail";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ADMIN beneficiary profile: details, QR card, registrations, receipts. */
export default async function StaffBeneficiaryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaffPage(["ADMIN"]);
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <BeneficiaryDetail id={id} />;
}
