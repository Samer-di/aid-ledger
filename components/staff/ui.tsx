import type { ReactNode } from "react";
import type { ApiClientError } from "@/lib/api-client";
import type { Eligibility } from "@/lib/api-types";

/*
 * Shared building blocks for the staff pages, so loading, error, empty and
 * success states look the same everywhere.
 */

export const inputClass =
  "block w-full caret-black rounded-lg border border-[#D5DEE7] bg-white p-3 text-[#181E33] placeholder:text-[#94A3B8] focus:outline-2 focus:outline-offset-1 focus:outline-[#1B4195] aria-[invalid=true]:border-red-500";

export const labelClass = "mb-1.5 block text-sm font-semibold text-[#0F1126]";

const buttonBase =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export const buttonPrimary = `${buttonBase} bg-[#1B4195] text-white hover:bg-[#153577]`;
export const buttonSecondary = `${buttonBase} border border-[#D5DEE7] bg-white text-[#0F1126] hover:bg-[#ECF1F7]`;
export const buttonSuccess = `${buttonBase} bg-[#007F80] text-white hover:bg-[#006666]`;
export const buttonDanger = `${buttonBase} border border-red-300 bg-white text-red-700 hover:bg-red-50`;

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-[#D5DEE7] bg-white p-5 shadow-[0_8px_24px_rgba(15,17,38,0.04)] min-[601px]:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[clamp(1.6rem,4vw,2.2rem)] font-extrabold">
          {title}
        </h1>
        {description && <p className="mt-1 text-[#181E33]">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

/** Shown while data is loading. */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-8 text-[#181E33]">
      <Spinner className="text-[#1B4195]" />
      {label}
    </div>
  );
}

/** Shown when loading failed, with a retry button. */
export function ErrorState({
  error,
  onRetry,
}: {
  error: ApiClientError | null;
  onRetry?: () => void;
}) {
  return (
    <Alert tone="error">
      <span>{error?.message ?? "Something went wrong."}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-3 font-bold underline"
        >
          Try again
        </button>
      )}
    </Alert>
  );
}

/** Shown when a list has no items. */
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#D5DEE7] px-4 py-8 text-center">
      <p className="font-semibold text-[#0F1126]">{title}</p>
      {children && (
        <div className="mt-1 text-sm text-[#181E33]">{children}</div>
      )}
    </div>
  );
}

const ALERT_STYLES = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-[#C9D6F0] bg-[#EEF3FC] text-[#1B4195]",
} as const;

export function Alert({
  tone,
  children,
}: {
  tone: keyof typeof ALERT_STYLES;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${ALERT_STYLES[tone]}`}
    >
      {children}
    </div>
  );
}

/** Validation message under a form field. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-600">
      {message}
    </p>
  );
}

const ELIGIBILITY_STYLES: Record<Eligibility | "NOT_REGISTERED", string> = {
  PENDING: "bg-amber-100 text-amber-900",
  ELIGIBLE: "bg-emerald-100 text-emerald-800",
  INELIGIBLE: "bg-red-100 text-red-800",
  NOT_REGISTERED: "bg-slate-100 text-slate-700",
};

const ELIGIBILITY_LABELS: Record<Eligibility | "NOT_REGISTERED", string> = {
  PENDING: "Pending",
  ELIGIBLE: "Eligible",
  INELIGIBLE: "Not eligible",
  NOT_REGISTERED: "Not registered",
};

export function EligibilityBadge({
  value,
}: {
  value: Eligibility | "NOT_REGISTERED";
}) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${ELIGIBILITY_STYLES[value]}`}
    >
      {ELIGIBILITY_LABELS[value]}
    </span>
  );
}

export function ServedBadge({ served }: { served: boolean }) {
  return served ? (
    <span className="inline-block rounded-full bg-[#E6F4F4] px-2.5 py-0.5 text-xs font-bold text-[#007F80]">
      Served
    </span>
  ) : (
    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
      Not served
    </span>
  );
}

/** "Load more" button for cursor-paginated lists. */
export function LoadMore({
  hasMore,
  loading,
  error,
  onClick,
}: {
  hasMore: boolean;
  loading: boolean;
  error: ApiClientError | null;
  onClick: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-2">
      {error && <p className="text-sm text-red-600">{error.message}</p>}
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={buttonSecondary}
      >
        {loading && <Spinner />}
        {loading ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
