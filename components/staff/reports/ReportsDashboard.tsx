
"use client";

import { useEffect, useState } from "react";
import { api, errorMessage, type Page } from "@/lib/api-client";
import type {
  Campaign,
  CampaignReport,
  ReportList,
} from "@/lib/api-types";
import { Card, PageHeader } from "@/components/staff/ui";

const FILTERS: { value: ReportList; label: string }[] = [
  { value: "REGISTERED", label: "Registered" },
  { value: "ELIGIBLE", label: "Eligible" },
  { value: "SERVED", label: "Served" },
  { value: "NOT_SERVED", label: "Not served" },
];

export default function ReportsDashboard() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignId, setCampaignId] = useState("");
  const [filter, setFilter] = useState<ReportList>("NOT_SERVED");
  const [report, setReport] = useState<CampaignReport | null>(null);
  const [campaignLoading, setCampaignLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [campaignError, setCampaignError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadCampaigns() {
      try {
        const items: Campaign[] = [];
        let cursor: string | null = null;

        do {
          const data: Page<Campaign> = await api("/campaigns", {
            query: { cursor, limit: 20 },
            signal: controller.signal,
          });

          items.push(...data.items);
          cursor = data.nextCursor;
        } while (cursor);

        if (controller.signal.aborted) return;

        setCampaigns(items);
        setCampaignId(items[0]?.id ?? "");
      } catch (err) {
        if (!controller.signal.aborted) {
          setCampaignError(errorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setCampaignLoading(false);
        }
      }
    }

    void loadCampaigns();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!campaignId) return;

    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");
      setReport(null);

      try {
        const data = await api<CampaignReport>(
          `/campaigns/${campaignId}/report`,
          {
            query: { list: filter, limit: 20 },
            signal: controller.signal,
          },
        );

        if (!controller.signal.aborted) {
          setReport(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(errorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadReport();

    return () => controller.abort();
  }, [campaignId, filter]);

  const totals = [
    report?.totals.registered,
    report?.totals.eligible,
    report?.totals.served,
    report?.totals.registeredNotServed,
  ];

  return (
    <>
      <PageHeader
        title="Reports & History"
        description="View campaign statistics and receipt history."
      />

      <div className="flex flex-col gap-6 caret-transparent">
        <Card>
          <label
            htmlFor="campaign"
            className="mb-2 block text-sm font-semibold"
          >
            Select campaign
          </label>

          <select
            id="campaign"
            value={campaignId}
            disabled={campaignLoading}
            onChange={(event) => {
              setReport(null);
              setCampaignId(event.target.value);
            }}
            className="w-full cursor-pointer rounded-md border border-[#D5DEE7] bg-white px-4 py-3 sm:max-w-sm"
          >
            <option value="" disabled>
              {campaignLoading ? "Loading campaigns..." : "Select campaign"}
            </option>

            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.name}
              </option>
            ))}
          </select>
        </Card>

        {(campaignError || error) && (
          <p role="alert" className="rounded-md bg-red-50 p-4 text-red-700">
            {campaignError || error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {FILTERS.map((item, index) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => {
                if (filter !== item.value) {
                  setReport(null);
                  setFilter(item.value);
                }
              }}
              className={`cursor-pointer rounded-xl border bg-white p-5 text-left transition-colors hover:border-[#1B4195] ${
                filter === item.value
                  ? "border-[#1B4195] ring-1 ring-[#1B4195]"
                  : "border-[#D5DEE7]"
              }`}
            >
              <p className="text-sm text-slate-500">
                {item.label}
              </p>

              <p className="mt-2 text-3xl font-bold text-[#0F1126]">
                {totals[index] ?? "—"}
              </p>
            </button>
          ))}
        </div>

        <Card>
          <div className="mb-5 flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() => {
                  if (filter !== item.value) {
                    setReport(null);
                    setFilter(item.value);
                  }
                }}
                className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold ${
                  filter === item.value
                    ? "bg-[#1B4195] text-white"
                    : "bg-[#ECF1F7] text-[#0F1126]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <h2 className="mb-4 text-lg font-bold">
            {filter === "NOT_SERVED"
              ? "Not served yet"
              : FILTERS.find((item) => item.value === filter)?.label}
          </h2>

          {loading && <p role="status">Loading report...</p>}

          {!loading && report?.list.items.length === 0 && (
            <p className="text-sm text-slate-500">
              No beneficiaries found.
            </p>
          )}

          <div className="divide-y divide-[#D5DEE7]">
            {report?.list.items.map((row) => (
              <div
                key={row.enrollmentId}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold">
                    {row.beneficiary.fullName}
                  </p>

                  <p className="text-xs text-slate-500">
                    {row.beneficiary.reference}
                  </p>

                  {row.receipt && (
                    <p className="mt-1 text-xs text-slate-500">
                      Served{" "}
                      {new Date(row.receipt.recordedAt).toLocaleString()}
                      {" by "}
                      {row.receipt.recordedBy.name ?? "Unknown"}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      row.eligibility === "ELIGIBLE"
                        ? "bg-[#E6F4F4] text-[#007F80]"
                        : row.eligibility === "INELIGIBLE"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {row.eligibility === "ELIGIBLE"
                      ? "Eligible"
                      : row.eligibility === "INELIGIBLE"
                        ? "Not eligible"
                        : "Pending"}
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      row.served
                        ? "bg-[#E6F4F4] text-[#007F80]"
                        : "bg-[#ECF1F7] text-slate-600"
                    }`}
                  >
                    {row.served ? "Served" : "Not served"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {report?.list.nextCursor && (
            <p className="mt-4 text-sm text-slate-500">
              Showing the first 20 results.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
