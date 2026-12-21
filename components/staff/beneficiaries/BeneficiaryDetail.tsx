"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Page } from "@/lib/api-client";
import type {
  BeneficiaryDetail as Detail,
  ReceiptHistoryItem,
} from "@/lib/api-types";
import { useApiData, usePagedList } from "@/lib/use-api";
import BeneficiaryNameForm from "@/components/staff/beneficiaries/BeneficiaryNameForm";
import QrCard from "@/components/staff/beneficiaries/QrCard";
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
  buttonSecondary,
  formatDateTime,
} from "@/components/staff/ui";

/**
 * ADMIN beneficiary profile:
 *  - details + rename      GET/PATCH /beneficiaries/{id}     (API-02)
 *  - QR card               GET /beneficiaries/{id}/qr        (API-03)
 *  - campaign registrations (from the detail response)
 *  - receipt history       GET /beneficiaries/{id}/receipts  (API-11)
 */
export default function BeneficiaryDetail({ id }: { id: string }) {
  const detail = useApiData(
    (signal) => api<Detail>(`/beneficiaries/${id}`, { signal }),
    [id],
  );
  const receipts = usePagedList(
    (cursor, signal) =>
      api<Page<ReceiptHistoryItem>>(`/beneficiaries/${id}/receipts`, {
        query: { cursor, limit: 10 },
        signal,
      }),
    [id],
  );

  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState("");

  if (detail.loading && !detail.data) {
    return <LoadingState label="Loading beneficiary…" />;
  }

  if (detail.error || !detail.data) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorState
          error={detail.error}
          onRetry={
            detail.error?.code === "NOT_FOUND" ? undefined : detail.reload
          }
        />
        <Link
          href="/staff/beneficiaries"
          className="font-semibold text-[#1B4195]"
        >
          ← Back to beneficiaries
        </Link>
      </div>
    );
  }

  const person = detail.data;

  return (
    <>
      <Link
        href="/staff/beneficiaries"
        className="mb-4 inline-block font-semibold text-[#1B4195]"
      >
        ← All beneficiaries
      </Link>

      <PageHeader
        title={person.fullName}
        description={`Reference ${person.reference} · registered ${formatDateTime(person.createdAt)}`}
        actions={
          !editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setSuccess("");
              }}
              className={buttonSecondary}
            >
              Correct name
            </button>
          )
        }
      />

      <div className="flex flex-col gap-6">
        {success && <Alert tone="success">{success}</Alert>}

        {editing && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">Correct name</h2>
            <BeneficiaryNameForm
              mode="rename"
              beneficiary={person}
              onRenamed={(updated) => {
                detail.setData({ ...person, ...updated });
                setEditing(false);
                setSuccess("The name was updated. The QR card stays the same.");
              }}
              onCancel={() => setEditing(false)}
            />
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card>
            <h2 className="mb-4 text-xl font-bold">QR card</h2>
            <QrCard
              beneficiaryId={person.id}
              fullName={person.fullName}
              reference={person.reference}
            />
          </Card>

          <div className="flex flex-col gap-6">
            <Card>
              <h2 className="mb-4 text-xl font-bold">Campaign registrations</h2>
              {person.enrollments.length === 0 ? (
                <EmptyState title="Not registered in any campaign yet">
                  Open a campaign and use “Register beneficiary” to add this
                  person.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-[#E5EBF1]">
                  {person.enrollments.map((entry) => (
                    <li
                      key={entry.enrollmentId}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div>
                        <Link
                          href={`/staff/campaigns/${entry.campaign.id}`}
                          className="font-semibold text-[#0F1126] hover:text-[#1B4195]"
                        >
                          {entry.campaign.name}
                        </Link>
                        {entry.served && (
                          <p className="text-sm text-[#5B6478]">
                            Served {formatDateTime(entry.recordedAt)}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <EligibilityBadge value={entry.eligibility} />
                        <ServedBadge served={entry.served} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h2 className="mb-4 text-xl font-bold">Receipt history</h2>
              {receipts.loading && receipts.items.length === 0 ? (
                <LoadingState label="Loading receipts…" />
              ) : receipts.error ? (
                <ErrorState error={receipts.error} onRetry={receipts.reload} />
              ) : receipts.items.length === 0 ? (
                <EmptyState title="No aid recorded yet">
                  Receipts appear here after a volunteer confirms aid collected.
                </EmptyState>
              ) : (
                <>
                  <ul className="divide-y divide-[#E5EBF1]">
                    {receipts.items.map((item) => (
                      <li key={item.id} className="py-3">
                        <p className="font-semibold">{item.campaign.name}</p>
                        <p className="text-sm text-[#5B6478]">
                          {formatDateTime(item.recordedAt)} · recorded by{" "}
                          {item.recordedBy.name}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <LoadMore
                    hasMore={receipts.hasMore}
                    loading={receipts.loadingMore}
                    error={receipts.loadMoreError}
                    onClick={receipts.loadMore}
                  />
                </>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
