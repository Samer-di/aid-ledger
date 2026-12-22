"use client";

import { useEffect, useState } from "react";
import { api, type Page } from "@/lib/api-client";
import type { BeneficiarySummary, Enrollment } from "@/lib/api-types";
import { usePagedList, useSubmit } from "@/lib/use-api";
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadMore,
  LoadingState,
  Spinner,
  buttonPrimary,
  inputClass,
  labelClass,
} from "@/components/staff/ui";

/**
 * Register an existing beneficiary in this campaign (API-06, ADMIN):
 * search with GET /beneficiaries?q=, then POST /campaigns/{id}/enrollments.
 * New enrollments start as PENDING until an eligibility decision is made.
 */
export default function EnrollPanel({
  campaignId,
  onEnrolled,
}: {
  campaignId: string;
  onEnrolled: () => void;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<{
    tone: "success" | "warning";
    text: string;
    person?: BeneficiarySummary;
  } | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const results = usePagedList(
    (cursor, signal) =>
      search
        ? api<Page<BeneficiarySummary>>("/beneficiaries", {
            query: { q: search, cursor, limit: 10 },
            signal,
          })
        : Promise.resolve({ items: [], nextCursor: null }),
    [search],
  );

  const enroll = useSubmit((beneficiaryId: string) =>
    api<Enrollment>(`/campaigns/${campaignId}/enrollments`, {
      method: "POST",
      body: { beneficiaryId },
    }),
  );

  async function handleEnroll(person: BeneficiarySummary) {
    setMessage(null);
    setEnrollingId(person.id);
    const result = await enroll.run(person.id);
    setEnrollingId(null);

    if (result.ok) {
      setMessage({
        tone: "success",
        text: `${person.fullName} (${person.reference}) was registered. Their eligibility is Pending.`,
      });
      onEnrolled();
    } else if (result.error.code === "ALREADY_REGISTERED") {
      setMessage({
        tone: "warning",
        text: "Each person can be registered once per campaign.",
        person,
      });
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor="enroll-search" className={labelClass}>
          Find a beneficiary by name or reference
        </label>
        <input
          id="enroll-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={120}
          placeholder="Start typing a name or reference…"
          className={inputClass}
        />
      </div>

      {message &&
        (message.person ? (
          <div
            role="status"
            className="rounded-xl border border-[#D5DEE7] bg-white p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-bold">{message.person.fullName}</p>
                <p className="text-sm text-[#5B6478]">
                  {message.person.reference}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                Already registered
              </span>
            </div>
            <p className="mt-3 text-sm text-[#5B6478]">{message.text}</p>
          </div>
        ) : (
          <Alert tone={message.tone}>{message.text}</Alert>
        ))}
      {enroll.error && enroll.error.code !== "ALREADY_REGISTERED" && (
        <Alert tone="error">{enroll.error.message}</Alert>
      )}

      {!search ? (
        <p className="text-sm text-[#5B6478]">
          Results appear here. New people are added on the Beneficiaries page
          first.
        </p>
      ) : results.loading && results.items.length === 0 ? (
        <LoadingState label="Searching…" />
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={results.reload} />
      ) : results.items.length === 0 ? (
        <EmptyState title="No beneficiaries found">
          Check the spelling, or register the person on the Beneficiaries page.
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-[#E5EBF1]">
            {results.items.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <span className="block font-semibold">{person.fullName}</span>
                  <span className="text-sm text-[#5B6478]">
                    {person.reference}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleEnroll(person)}
                  disabled={enroll.pending}
                  className={buttonPrimary}
                >
                  {enrollingId === person.id && <Spinner />}
                  {enrollingId === person.id ? "Registering…" : "Register"}
                </button>
              </li>
            ))}
          </ul>
          <LoadMore
            hasMore={results.hasMore}
            loading={results.loadingMore}
            error={results.loadMoreError}
            onClick={results.loadMore}
          />
        </>
      )}
    </div>
  );
}
