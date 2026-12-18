import { requireStaffPage } from "@/lib/session";
import CampaignsDashboard from "@/components/staff/campaigns/CampaignsDashboard";

/* ADMIN dashboard (campaigns). Volunteers who open /staff go to /staff/scan. */
export default async function StaffDashboardPage() {
  const user = await requireStaffPage(["ADMIN"]);
  return <CampaignsDashboard userName={user.name} />;
}
