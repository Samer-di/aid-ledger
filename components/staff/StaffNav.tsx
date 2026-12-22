"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import type { StaffRole } from "@/lib/staff-routes";

type NavLink = {
  href: string;
  label: string;
  roles: readonly StaffRole[];
};

const LINKS: NavLink[] = [
  { href: "/staff", label: "Dashboard", roles: ["ADMIN"] },
  { href: "/staff/beneficiaries", label: "Beneficiaries", roles: ["ADMIN"] },
  { href: "/staff/scan", label: "Scan QR", roles: ["ADMIN", "VOLUNTEER"] },
  { href: "/staff/reports", label: "Reports & History", roles: ["ADMIN"] },
];

/** Staff portal menu: shows only the links the signed-in role can use. */
export default function StaffNav({
  name,
  role,
}: {
  name: string;
  role: StaffRole;
}) {
  const pathname = usePathname();

  // "Dashboard" stays highlighted on campaign pages, which open from it.
  const isActive = (href: string) =>
    href === "/staff"
      ? pathname === "/staff" || pathname.startsWith("/staff/campaigns")
      : pathname.startsWith(href);

  return (
    <div className="border-b border-[#D5DEE7] bg-white caret-transparent">
      <div className="mx-auto flex max-w-300 flex-wrap items-center justify-between gap-3 px-5 py-3">
        <nav aria-label="Staff portal">
          <ul className="flex flex-wrap items-center gap-1">
            {LINKS.filter((link) => link.roles.includes(role)).map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors hover:bg-[#ECF1F7] hover:text-[#1B4195] ${
                    isActive(link.href)
                      ? "bg-[#ECF1F7] text-[#1B4195]"
                      : "text-[#0F1126]"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <span className="text-sm text-[#181E33]">
            {name}{" "}
            <span className="rounded-full bg-[#E6F4F4] px-2 py-0.5 text-xs font-bold text-[#007F80]">
              {role}
            </span>
          </span>
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}
