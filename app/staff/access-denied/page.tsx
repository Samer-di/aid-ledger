import Link from "next/link";
import { requireStaffPage } from "@/lib/session";
import { homeFor } from "@/lib/staff-routes";

export default async function AccessDeniedPage() {
  const user = await requireStaffPage();

  return (
    <div
      role="alert"
      className="mx-auto max-w-lg rounded-xl border border-[#D5DEE7] bg-white p-8 text-center text-[#0F1126]"
    >
      <h1 className="text-xl font-bold">Access denied</h1>
      <p className="mt-2">
        You do not have permission to open this page.{" "}
        {user.role === "VOLUNTEER" && "Volunteers can only use Scan QR."}
      </p>
      <Link
        href={homeFor(user.role)}
        className="mt-4 inline-block rounded-lg bg-[#1B4195] px-4 py-2 text-white"
      >
        {user.role === "VOLUNTEER" ? "Go to Scan QR" : "Back to dashboard"}
      </Link>
    </div>
  );
}
