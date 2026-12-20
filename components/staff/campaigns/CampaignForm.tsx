"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import type { Campaign } from "@/lib/api-types";
import { useSubmit } from "@/lib/use-api";
import {
  Alert,
  FieldError,
  Spinner,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from "@/components/staff/ui";

/** ISO date → value for <input type="datetime-local"> in the user's timezone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Create a campaign (POST /campaigns) or rename/reschedule one
 * (PATCH /campaigns/{id}) — API-05, ADMIN only.
 */
export default function CampaignForm({
  campaign,
  onSaved,
  onCancel,
}: {
  /** Pass a campaign to edit it; leave out to create a new one. */
  campaign?: Campaign;
  onSaved: (campaign: Campaign) => void;
  onCancel?: () => void;
}) {
  const editing = Boolean(campaign);
  const [name, setName] = useState(campaign?.name ?? "");
  const [scheduledAt, setScheduledAt] = useState(
    toLocalInput(campaign?.scheduledAt ?? null),
  );
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const save = useSubmit(
    (body: { name: string; scheduledAt: string | null }) =>
      editing
        ? api<Campaign>(`/campaigns/${campaign!.id}`, { method: "PATCH", body })
        : api<Campaign>("/campaigns", { method: "POST", body }),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Same rules as the server, checked first for instant feedback.
    const errors: Record<string, string> = {};
    const trimmed = name.trim();
    if (!trimmed) errors.name = "Campaign name is required";
    else if (trimmed.length > 120)
      errors.name = "Campaign name must not exceed 120 characters";
    setLocalErrors(errors);
    if (Object.keys(errors).length) return;

    const result = await save.run({
      name: trimmed,
      scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
    });
    if (result.ok) {
      if (!editing) {
        setName("");
        setScheduledAt("");
      }
      onSaved(result.data);
    }
  }

  const nameError = localErrors.name ?? save.fields.name;
  const dateError = save.fields.scheduledAt;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {save.error && !nameError && !dateError && (
        <Alert tone="error">
          {save.error.status >= 500 && save.error.status < 600 ? (
            <>
              <p className="font-bold">Something went wrong</p>
              <p>Your changes were not saved. Please try again.</p>
            </>
          ) : (
            save.error.message
          )}
        </Alert>
      )}

      <div>
        <label htmlFor="campaign-name" className={labelClass}>
          Campaign name
        </label>
        <input
          id="campaign-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          placeholder="e.g. Winter food parcels"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? "campaign-name-error" : undefined}
          className={inputClass}
        />
        <FieldError id="campaign-name-error" message={nameError} />
      </div>

      <div>
        <label htmlFor="campaign-date" className={labelClass}>
          Scheduled date and time{" "}
          <span className="font-normal text-[#5B6478]">(optional)</span>
        </label>
        <input
          id="campaign-date"
          type="datetime-local"
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
          aria-invalid={Boolean(dateError)}
          aria-describedby={dateError ? "campaign-date-error" : undefined}
          className={inputClass}
        />
        <FieldError id="campaign-date-error" message={dateError} />
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.pending} className={buttonPrimary}>
          {save.pending && <Spinner />}
          {save.pending
            ? "Saving…"
            : editing
              ? "Save changes"
              : "Create campaign"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={save.pending}
            className={buttonSecondary}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
