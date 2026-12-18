import { requireStaffPage } from "@/lib/session";
import Scanner from "@/components/staff/scan/Scanner";

/* QR scanner for ADMIN and VOLUNTEER: check a card and record aid. */
export default async function ScanPage() {
  await requireStaffPage(["ADMIN", "VOLUNTEER"]);
  return <Scanner />;
}
