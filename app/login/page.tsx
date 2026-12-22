"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { homeFor, isStaffRole, safeNextPath } from "@/lib/staff-routes";

/** Turns Better Auth sign-in errors into messages staff can act on. */
function loginErrorMessage(error: {
  status?: number;
  message?: string;
}): string {
  if (error.status === 429) {
    return "Too many login attempts. Please wait 15 minutes and try again.";
  }
  if (error.status === 403) {
    return (
      error.message ||
      "This staff account is deactivated. Contact an administrator."
    );
  }
  if (error.status === 401) {
    return "Incorrect email or password. Please try again.";
  }
  return error.message || "Login failed. Please try again.";
}

export default function StaffLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await authClient.signIn.email({
        email,
        password,
      });

      if (result.error) {
        setError(loginErrorMessage(result.error));
        return;
      }

      const role = result.data?.user?.role;
      if (!isStaffRole(role)) {
        setError("This account has no staff role. Contact an administrator.");
        await authClient.signOut();
        return;
      }

      // Go back to the staff page the user was heading to, or to their home:
      // ADMIN → /staff (dashboard), VOLUNTEER → /staff/scan (QR scanner).
      const next = safeNextPath(
        new URLSearchParams(window.location.search).get("next"),
      );
      window.location.href = next ?? homeFor(role);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center caret-transparent bg-[#F3F7FA] px-5 py-10">
      <section className="w-full max-w-110 caret-transparent rounded-[18px] border border-[#D5DEE7] bg-white px-5 py-7 text-[#0F1126] shadow-[0_12px_35px_rgba(15,17,38,0.08)] min-[601px]:p-9">
        <Link
          href="/aidledger"
          className="cursor-pointer font-semibold text-[#007F80] no-underline"
        >
          ← Back to AidLedger
        </Link>

        <h1 className="mt-7 text-[28px] font-bold min-[601px]:text-[32px]">
          Staff Login
        </h1>

        <p className="mt-2.5 text-[#181E33]">
          Sign in to access the AidLedger staff portal.
        </p>

        <form name="staffLogin" className="mt-7.5" onSubmit={handleLogin}>
          <label htmlFor="email" className="block font-semibold text-[#0F1126]">
            Email Address
          </label>

          <input
            id="email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            autoComplete="username"
            className="mt-2 mb-5.5 block w-full caret-black rounded-lg border border-[#D5DEE7] bg-white p-3.5 text-[#181E33] focus:outline-2 focus:outline-offset-1 focus:outline-[#1B4195]"
          />

          <label
            htmlFor="password"
            className="block font-semibold text-[#0F1126]"
          >
            Password
          </label>

          <input
            id="password"
            name="password"
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            className="mt-2 mb-5.5 block w-full caret-black rounded-lg border border-[#D5DEE7] bg-white p-3.5 text-[#181E33] focus:outline-2 focus:outline-offset-1 focus:outline-[#1B4195]"
          />

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <p className="font-bold">Login failed</p>
              <p>{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-lg border-0 bg-[#1B4195] p-3.5 font-bold text-white transition-colors hover:bg-[#153577] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-[#181E33]">
          Access is restricted to authorized staff and volunteers only.
        </p>
      </section>
    </main>
  );
}
