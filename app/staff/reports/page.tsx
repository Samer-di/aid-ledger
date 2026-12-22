import { requireStaffPage } from "@/lib/session";
import ReportsDashboard from "@/components/staff/reports/ReportsDashboard";

export default async function ReportsPage() {
  await requireStaffPage(["ADMIN"]);

  return <ReportsDashboard />;
}
