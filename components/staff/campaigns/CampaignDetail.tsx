"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";
import type {
  Campaign,
  CampaignReport,
  Eligibility,
  ReportList,
  ReportRow,
} from "@/lib/api-types";
import { useApiData, usePagedList, useSubmit } from "@/lib/use-api";
import CampaignForm from "@/components/staff/campaigns/CampaignForm";
import EnrollPanel from "@/components/staff/campaigns/EnrollPanel";
import {
  Alert,
  Card,
  EligibilityBadge,
  EmptyState,
  ErrorState,
  LoadMore,
  LoadingState,
  PageHeader,
  ServedBadge,
  Spinner,
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  buttonSuccess,
  formatDateTime,
} from "@/components/staff/ui";

const TABS: { list: ReportList; label: string; empty: string }[] = [
  {
    list: "REGISTERED",
    label: "Registered",
    empty: "Nobody is registered in this campaign yet.",
  },
  {
    list: "ELIGIBLE",
    label: "Eligible",
    empty: "Nobody has been marked eligible yet.",
  },
  { list: "SERVED", label: "Served", empty: "No aid has been recorded yet." },
  {
    list: "NOT_SERVED",
    label: "Not served",
    empty: "Everyone registered has been served.",
  },
];

type Totals = CampaignReport["totals"];

/**
 * ADMIN campaign page:
 *  - details + rename         GET/PATCH /campaigns/{id}           (API-04/05)
 *  - totals + lists           GET /campaigns/{id}/report?list=    (API-10)
 *  - eligibility decisions    PATCH /enrollments/{id}/eligibility (API-07)
 *  - register beneficiaries   POST /campaigns/{id}/enrollments    (API-06)
 */
export default function CampaignDetail({ id }: { id: string }) {
  const campaign = useApiData(
    (signal) => api<Campaign>(`/campaigns/${id}`, { signal }),
    [id],
  );

  const [editing, setEditing] = useState(false);
  const [showEnroll, setShowEnroll] = useState(false);
  const [tab, setTab] = useState<ReportList>("REGISTERED");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [success, setSuccess] = useState("");
  const [decidingId, setDecidingId] = useState<string | null>(null);

  const report = usePagedList(
    async (cursor, signal) => {
      const data = await api<CampaignReport>(`/campaigns/${id}/report`, {
        query: { list: tab, cursor, limit: 25 },
        signal,
      });
      setTotals(data.totals);
      return data.list;
    },
    [id, tab],
  );

  const decide = useSubmit(
    (enrollmentId: string, eligibility: Exclude<Eligibility, "PENDING">) =>
      api(`/enrollments/${enrollmentId}/eligibility`, {
        method: "PATCH",
        body: { eligibility },
      }),
  );

  async function handleDecision(
    row: ReportRow,
    eligibility: "ELIGIBLE" | "INELIGIBLE",
  ) {
    setSuccess("");
    setDecidingId(row.enrollmentId);
    const result = await decide.run(row.enrollmentId, eligibility);
    setDecidingId(null);
    if (result.ok) {
      setSuccess(
        `${row.beneficiary.fullName} is now ${eligibility === "ELIGIBLE" ? "eligible" : "not eligible"}.`,
      );
      report.reload(); // refresh the list and the totals from the database
    }
  }

  if (campaign.loading && !campaign.data) {
    return <LoadingState label="Loading campaign…" />;
  }

  if (campaign.error || !campaign.data) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorState
          error={campaign.error}
          onRetry={
            campaign.error?.code === "NOT_FOUND" ? undefined : campaign.reload
          }
        />
        <Link href="/staff" className="font-semibold text-[#1B4195]">
          ← Back to campaigns
        </Link>
      </div>
    );
  }

  const current = campaign.data;
  const activeTab = TABS.find((t) => t.list === tab)!;

  return (
    <>
      <Link
        href="/staff"
        className="mb-4 inline-block font-semibold text-[#1B4195]"
      >
        ← All campaigns
      </Link>

      <PageHeader
        title={current.name}
        description={`Scheduled: ${formatDateTime(current.scheduledAt)}`}
        actions={
          !editing && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setSuccess("");
                }}
                className={buttonSecondary}
              >
                Rename / reschedule
              </button>
              <button
                type="button"
                onClick={() => setShowEnroll((open) => !open)}
                className={buttonPrimary}
              >
                {showEnroll ? "Close" : "Register beneficiary"}
              </button>
            </div>
          )
        }
      />

      <div className="flex flex-col gap-6">
        {success && <Alert tone="success">{success}</Alert>}
        {decide.error && <Alert tone="error">{decide.error.message}</Alert>}

        {editing && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">Edit campaign</h2>
            <CampaignForm
              campaign={current}
              onSaved={(updated) => {
                campaign.setData(updated);
                setEditing(false);
                setSuccess("Campaign details were saved.");
              }}
              onCancel={() => setEditing(false)}
            />
          </Card>
        )}

        {showEnroll && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">
              Register a beneficiary in this campaign
            </h2>
            <EnrollPanel campaignId={id} onEnrolled={report.reload} />
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ["Registered", totals?.registered],
              ["Eligible", totals?.eligible],
              ["Served", totals?.served],
              ["Not served", totals?.registeredNotServed],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="rounded-xl border border-[#D5DEE7] bg-white p-4"
            >
              <p className="text-sm text-[#5B6478]">{label}</p>
              <p className="mt-1 text-3xl font-extrabold">{value ?? "—"}</p>
            </div>
          ))}
        </div>

        <Card>
          <div
            role="tablist"
            aria-label="Report lists"
            className="mb-4 flex flex-wrap gap-2"
          >
            {TABS.map((t) => (
              <button
                key={t.list}
                type="button"
                role="tab"
                aria-selected={tab === t.list}
                onClick={() => setTab(t.list)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-semibold ${
                  tab === t.list
                    ? "bg-[#1B4195] text-white"
                    : "bg-[#ECF1F7] text-[#0F1126] hover:bg-[#DCE5F0]"
                }`}
              >
                {t.label}
              </button>
            ))}
            {report.loading && report.items.length > 0 && (
              <Spinner className="ml-2 self-center text-[#1B4195]" />
            )}
          </div>

          {report.loading && report.items.length === 0 ? (
            <LoadingState label="Loading list…" />
          ) : report.error ? (
            <ErrorState error={report.error} onRetry={report.reload} />
          ) : report.items.length === 0 ? (
            <EmptyState title={activeTab.empty} />
          ) : (
            <>
              <ul className="divide-y divide-[#E5EBF1]">
                {report.items.map((row) => (
                  <li
                    key={row.enrollmentId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <Link
                        href={`/staff/beneficiaries/${row.beneficiary.id}`}
                        className="font-semibold text-[#0F1126] hover:text-[#1B4195]"
                      >
                        {row.beneficiary.fullName}
                      </Link>
                      <p className="text-sm text-[#5B6478]">
                        {row.beneficiary.reference}
                      </p>
                      {row.receipt && (
                        <p className="text-sm text-[#5B6478]">
                          Served {formatDateTime(row.receipt.recordedAt)}
                          {row.receipt.recordedBy.name &&
                            ` by ${row.receipt.recordedBy.name}`}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <EligibilityBadge value={row.eligibility} />
                      <ServedBadge served={row.served} />

                      {/* Eligibility can't change after aid was recorded. */}
                      {!row.served && (
                        <>
                          {row.eligibility !== "ELIGIBLE" && (
                            <button
                              type="button"
                              onClick={() => handleDecision(row, "ELIGIBLE")}
                              disabled={decide.pending}
                              className={buttonSuccess}
                            >
                              {decidingId === row.enrollmentId && <Spinner />}
                              Mark eligible
                            </button>
                          )}
                          {row.eligibility !== "INELIGIBLE" && (
                            <button
                              type="button"
                              onClick={() => handleDecision(row, "INELIGIBLE")}
                              disabled={decide.pending}
                              className={buttonDanger}
                            >
                              Mark not eligible
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <LoadMore
                hasMore={report.hasMore}
                loading={report.loadingMore}
                error={report.loadMoreError}
                onClick={report.loadMore}
              />
            </>
          )}
        </Card>
      </div>
    </>
  );
}
