import type { ReactNode } from "react";
import StaffNav from "@/components/staff/StaffNav";
import { getStaffUser } from "@/lib/session";

/*
 * Shell for every staff page. It only DISPLAYS the user (name, role-based
 * menu). Access is enforced by proxy.ts, by requireStaffPage() in each page,
 * and by the API itself.
 */
export default async function StaffLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getStaffUser();

  return (
    <div
      data-staff-shell
      className="flex flex-1 flex-col bg-[#F3F7FA] text-[#0F1126]"
    >
      {user && <StaffNav name={user.name} role={user.role} />}
      <main className="mx-auto w-full max-w-300 flex-1 px-5 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-8">
        {children}
      </main>
    </div>
  );
}
