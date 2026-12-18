import { redirect } from "next/navigation";

/*
 * There is no public sign-up in AidLedger (PRD R1): staff accounts are created
 * by an operator with `npm run staff -- create`. "Registration" in AidLedger
 * means registering BENEFICIARIES, which an ADMIN does on the Beneficiaries
 * page — so old /register links go there (signed-out visitors are sent to the
 * login page first, volunteers to the scanner).
 */
export default function RegisterPage() {
  redirect("/staff/beneficiaries");
}
