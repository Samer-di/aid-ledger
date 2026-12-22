"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import type { Receipt, VerificationResult } from "@/lib/api-types";
import { useSubmit } from "@/lib/use-api";
import {
  Spinner,
  buttonPrimary,
  formatDateTime,
  EligibilityBadge,
  ServedBadge,
} from "@/components/staff/ui";

export type ScanOutcome =
  | { kind: "verified"; result: VerificationResult }
  | { kind: "error"; title: string; message: string };

const TONES = {
  green: "border-emerald-300 bg-emerald-50 text-emerald-900",
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  red: "border-red-300 bg-red-50 text-red-900",
} as const;

/**
 * What the volunteer sees after a scan (API-08 result), and the explicit
 * "Confirm aid collected" step (API-09). Scanning alone never records aid.
 */
export default function ScanResult({
  outcome,
  campaignName,
  onNext,
  onRetry,
}: {
  outcome: ScanOutcome;
  campaignName: string;
  onNext: () => void;
  onRetry?: () => void;
}) {
  const [receipt, setReceipt] = useState<{ recordedAt: string } | null>(null);
  const [servedElsewhere, setServedElsewhere] = useState<string | null>(null);

  const confirm = useSubmit((enrollmentId: string) =>
    api<Receipt>(`/enrollments/${enrollmentId}/receipt`, {
      method: "POST",
      body: { confirmed: true },
    }),
  );

  async function handleConfirm(enrollmentId: string) {
    const result = await confirm.run(enrollmentId);
    if (result.ok) {
      setReceipt({ recordedAt: result.data.recordedAt });
    } else if (result.error.code === "ALREADY_SERVED") {
      // Someone else confirmed this person a moment ago.
      const at = result.error.details.recordedAt;
      setServedElsewhere(typeof at === "string" ? at : "");
    }
  }

  let tone: keyof typeof TONES;
  let title: string;
  let message: string;
  let canConfirm = false;
  let person: VerificationResult["beneficiary"] | null = null;

  if (outcome.kind === "error") {
    tone = "red";
    title = outcome.title;
    message = outcome.message;
  } else {
    const r = outcome.result;
    person = r.beneficiary;
    if (receipt) {
      tone = "green";
      title = "Aid recorded ✓";
      message = `Recorded at ${formatDateTime(receipt.recordedAt)}.`;
    } else if (servedElsewhere !== null || r.served) {
      tone = "green";
      title = "Already served";
      const at = servedElsewhere || r.recordedAt;
      message = `Aid was already recorded for ${r.beneficiary.fullName}${at ? ` on ${formatDateTime(at)}` : ""}${r.recordedByName ? ` by ${r.recordedByName}` : ""}.`;
    } else if (r.eligibility === "ELIGIBLE") {
      tone = "green";
      title = "Eligible — hand over aid";
      message =
        "Check the person matches the name below, hand over the aid, then confirm.";
      canConfirm = Boolean(r.enrollmentId);
    } else if (r.eligibility === "INELIGIBLE") {
      tone = "red";
      title = "Not eligible";
      message =
        ` ${r.beneficiary.fullName} is registered but not eligible. Aid cannot be recorded until an admin marks them eligible.`.trim();
    } else if (r.eligibility === "PENDING") {
      tone = "amber";
      title = "Eligibility not decided yet";
      message =
        "An administrator has not reviewed this person for this campaign yet.";
    } else {
      tone = "amber";
      title = "Not registered in this campaign";
      message = `${r.beneficiary.fullName} is not registered in ${campaignName}. Aid cannot be recorded.`;
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border-2 p-5 ${TONES[tone]}`}
    >
      <p className="text-2xl font-extrabold">{title}</p>
      <p className="mt-1">{message}</p>

      {person && (
        <div className="mt-4 rounded-xl bg-white/70 p-4 text-[#0F1126]">
          <p className="text-xl font-bold">{person.fullName}</p>
          <p className="text-sm break-all text-[#5B6478]">{person.reference}</p>
        </div>
      )}

      {outcome.kind === "verified" &&
        outcome.result.eligibility !== "NOT_REGISTERED" && (
          <div className="mt-3 flex flex-wrap gap-2">
            {Boolean(receipt) ||
            servedElsewhere !== null ||
            outcome.result.served ? (
              <ServedBadge served={true} />
            ) : (
              <>
                <EligibilityBadge value={outcome.result.eligibility} />
                <ServedBadge served={false} />
              </>
            )}
          </div>
        )}

      {confirm.error && confirm.error.code !== "ALREADY_SERVED" && (
        <p className="mt-3 rounded-lg bg-white/70 p-3 text-sm font-semibold text-red-800">
          {confirm.error.message}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {onRetry && (
          <button type="button" onClick={onRetry} className={buttonPrimary}>
            Try again
          </button>
        )}
        {canConfirm &&
          !receipt &&
          servedElsewhere === null &&
          outcome.kind === "verified" && (
            <button
              type="button"
              onClick={() => handleConfirm(outcome.result.enrollmentId!)}
              disabled={confirm.pending}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#007F80] px-5 py-3 text-base font-bold text-white hover:bg-[#006666] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {confirm.pending && <Spinner />}
              {confirm.pending ? "Recording…" : "Confirm aid collected"}
            </button>
          )}
        <button
          type="button"
          onClick={onNext}
          disabled={confirm.pending}
          className={buttonPrimary}
        >
          {title === "Invalid QR code" ? "Scan again" : "Scan next person"}
        </button>
      </div>
    </div>
  );
}
