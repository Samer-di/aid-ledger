import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/session";
import CampaignDetail from "@/components/staff/campaigns/CampaignDetail";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ADMIN campaign page: details, totals, lists, eligibility and registration. */
export default async function CampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaffPage(["ADMIN"]);
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return <CampaignDetail id={id} />;
}
