"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Page } from "@/lib/api-client";
import type { BeneficiarySummary, CreatedBeneficiary } from "@/lib/api-types";
import { usePagedList } from "@/lib/use-api";
import BeneficiaryNameForm from "@/components/staff/beneficiaries/BeneficiaryNameForm";
import {
  Alert,
  Card,
  EmptyState,
  ErrorState,
  LoadMore,
  LoadingState,
  PageHeader,
  Spinner,
  buttonPrimary,
  inputClass,
  labelClass,
} from "@/components/staff/ui";

/**
 * ADMIN beneficiaries page:
 *  - search / browse   GET /beneficiaries?q=   (reference, or name prefix)
 *  - register a person POST /beneficiaries      (reference + QR generated)
 */
export default function BeneficiariesPage() {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [created, setCreated] = useState<CreatedBeneficiary | null>(null);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const list = usePagedList(
    (cursor, signal) =>
      api<Page<BeneficiarySummary>>("/beneficiaries", {
        query: { q: search, cursor, limit: 25 },
        signal,
      }),
    [search],
  );

  return (
    <>
      <PageHeader
        title="Beneficiaries"
        description="Search by name or reference, or register a new person."
        actions={
          <button
            type="button"
            onClick={() => {
              setShowForm((open) => !open);
              setCreated(null);
            }}
            className={buttonPrimary}
          >
            {showForm ? "Close" : "Register beneficiary"}
          </button>
        }
      />

      <div className="flex flex-col gap-6">
        {created && (
          <Alert tone="success">
            <p className="font-bold">Saved</p>
            <p>
              {created.beneficiary.fullName} was registered. Reference{" "}
              <strong>{created.beneficiary.reference}</strong> and QR card
              created.
            </p>
            <Link
              href={`/staff/beneficiaries/${created.beneficiary.id}`}
              className="font-bold underline"
            >
              Open their QR card →
            </Link>
          </Alert>
        )}

        {created && created.possibleMatches.length > 0 && (
          <Alert tone="warning">
            <p className="font-semibold">
              Possible duplicate:{" "}
              {created.possibleMatches.length === 1
                ? "another person"
                : "other people"}{" "}
              with the same name{" "}
              {created.possibleMatches.length === 1 ? "is" : "are"} already
              registered. Please check:
            </p>
            <ul className="mt-1 list-disc pl-5">
              {created.possibleMatches.map((match) => (
                <li key={match.id}>
                  <Link
                    href={`/staff/beneficiaries/${match.id}`}
                    className="underline"
                  >
                    {match.fullName} ({match.reference})
                  </Link>
                </li>
              ))}
            </ul>
          </Alert>
        )}

        {showForm && (
          <Card>
            <h2 className="mb-1 text-xl font-bold">Register a beneficiary</h2>
            <p className="mb-4 text-sm text-[#5B6478]">
              A reference number and a private QR card are created
              automatically.
            </p>
            <BeneficiaryNameForm
              mode="create"
              onCreated={(result) => {
                setCreated(result);
                setShowForm(false);
                list.reload(); // show the new person in the list
              }}
              onCancel={() => setShowForm(false)}
            />
          </Card>
        )}

        <Card>
          <label htmlFor="beneficiary-search" className={labelClass}>
            Search
          </label>
          <div className="relative">
            <input
              id="beneficiary-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={120}
              placeholder="Name (e.g. “Sara”) or full reference (e.g. AL-…)"
              className={inputClass}
            />
            {list.loading && list.items.length > 0 && (
              <Spinner className="absolute top-1/2 right-3 -translate-y-1/2 text-[#1B4195]" />
            )}
          </div>

          <div className="mt-5">
            {list.loading && list.items.length === 0 ? (
              <LoadingState label="Loading beneficiaries…" />
            ) : list.error ? (
              <ErrorState error={list.error} onRetry={list.reload} />
            ) : list.items.length === 0 ? (
              <EmptyState
                title={
                  search
                    ? "No beneficiaries match your search"
                    : "No beneficiaries yet"
                }
              >
                {search
                  ? "Names match from the start (“Sar” finds “Sara”). References must be complete."
                  : "Use “Register beneficiary” to add the first person."}
              </EmptyState>
            ) : (
              <>
                <ul className="divide-y divide-[#E5EBF1]">
                  {list.items.map((person) => (
                    <li key={person.id}>
                      <Link
                        href={`/staff/beneficiaries/${person.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-[#F3F7FA]"
                      >
                        <span>
                          <span className="block font-semibold text-[#0F1126]">
                            {person.fullName}
                          </span>
                          <span className="text-sm text-[#5B6478]">
                            {person.reference}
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
                  hasMore={list.hasMore}
                  loading={list.loadingMore}
                  error={list.loadMoreError}
                  onClick={list.loadMore}
                />
              </>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
