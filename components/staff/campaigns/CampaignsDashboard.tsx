"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Page } from "@/lib/api-client";
import type { Campaign } from "@/lib/api-types";
import { usePagedList } from "@/lib/use-api";
import CampaignForm from "@/components/staff/campaigns/CampaignForm";
import {
  Alert,
  Card,
  EmptyState,
  ErrorState,
  LoadMore,
  LoadingState,
  PageHeader,
  buttonPrimary,
  buttonSecondary,
  formatDateTime,
} from "@/components/staff/ui";

/** ADMIN dashboard: list campaigns (GET /campaigns) and create new ones. */
export default function CampaignsDashboard({ userName }: { userName: string }) {
  const [showForm, setShowForm] = useState(false);
  const [success, setSuccess] = useState("");

  const campaigns = usePagedList(
    (cursor, signal) =>
      api<Page<Campaign>>("/campaigns", {
        query: { cursor, limit: 20 },
        signal,
      }),
    [],
  );

  return (
    <>
      <PageHeader
        title="Campaigns"
        description={`Welcome, ${userName}. Choose a campaign to manage registrations, eligibility and reports.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/staff/beneficiaries" className={buttonSecondary}>
              Beneficiaries
            </Link>
            <button
              type="button"
              onClick={() => {
                setShowForm((open) => !open);
                setSuccess("");
              }}
              className={buttonPrimary}
            >
              {showForm ? "Close" : "New campaign"}
            </button>
          </div>
        }
      />

      <div className="flex flex-col gap-6">
        {success && <Alert tone="success">{success}</Alert>}

        {showForm && (
          <Card>
            <h2 className="mb-4 text-xl font-bold">New campaign</h2>
            <CampaignForm
              onSaved={(created) => {
                setShowForm(false);
                setSuccess(`Campaign “${created.name}” was created.`);
                campaigns.reload(); // show it in the list straight away
              }}
              onCancel={() => setShowForm(false)}
            />
          </Card>
        )}

        <Card>
          <h2 className="mb-4 text-xl font-bold">All campaigns</h2>

          {campaigns.loading && campaigns.items.length === 0 ? (
            <LoadingState label="Loading campaigns…" />
          ) : campaigns.error ? (
            <ErrorState error={campaigns.error} onRetry={campaigns.reload} />
          ) : campaigns.items.length === 0 ? (
            <EmptyState title="No campaigns yet">
              Create your first campaign with the “New campaign” button.
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-[#E5EBF1]">
                {campaigns.items.map((campaign) => (
                  <li key={campaign.id}>
                    <Link
                      href={`/staff/campaigns/${campaign.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-[#F3F7FA]"
                    >
                      <span>
                        <span className="block font-semibold text-[#0F1126]">
                          {campaign.name}
                        </span>
                        <span className="text-sm text-[#5B6478]">
                          Scheduled: {formatDateTime(campaign.scheduledAt)}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-[#1B4195]">
                        Open →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <LoadMore
                hasMore={campaigns.hasMore}
                loading={campaigns.loadingMore}
                error={campaigns.loadMoreError}
                onClick={campaigns.loadMore}
              />
            </>
          )}
        </Card>
      </div>
    </>
  );
}
