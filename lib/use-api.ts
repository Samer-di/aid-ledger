"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { ApiClientError, errorMessage, type Page } from "@/lib/api-client";

/*
 * Small React hooks for the staff pages:
 *
 *   useApiData   — load one thing (e.g. a campaign) with loading/error/reload
 *   usePagedList — load a cursor-paginated list with "Load more"
 *   useSubmit    — run a POST/PATCH with pending/error/field errors
 *
 * Every load is keyed by its inputs, so changing a search term or calling
 * reload() fetches fresh data from the database, and slow old responses can't
 * overwrite newer ones.
 */

function asApiError(error: unknown): ApiClientError {
  return error instanceof ApiClientError
    ? error
    : new ApiClientError("INTERNAL_ERROR", errorMessage(error), 0);
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

/* ---------------------------------------------------------------- */

type DataState<T> = {
  key: string;
  data: T | null;
  error: ApiClientError | null;
};

export function useApiData<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
) {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([deps, version]);
  const [state, setState] = useState<DataState<T> | null>(null);

  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => setState({ key, data, error: null }),
      (error) => {
        if (isAbort(error) || controller.signal.aborted) return;
        setState({ key, data: null, error: asApiError(error) });
      },
    );
    return () => controller.abort();
  }, [key]);

  const loading = state?.key !== key;

  return {
    /** Latest data (kept on screen while a reload is in progress). */
    data: state?.data ?? null,
    error: loading ? null : (state?.error ?? null),
    /** True while the first load or a reload is running. */
    loading,
    reload: () => setVersion((v) => v + 1),
    /** Replace the data locally, e.g. with the result of a PATCH. */
    setData: (data: T) =>
      setState((current) => (current ? { ...current, data } : current)),
  };
}

/* ---------------------------------------------------------------- */

type ListState<T> = {
  key: string;
  items: T[];
  nextCursor: string | null;
  error: ApiClientError | null;
};

export function usePagedList<T>(
  fetchPage: (
    cursor: string | undefined,
    signal: AbortSignal,
  ) => Promise<Page<T>>,
  deps: readonly unknown[],
) {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([deps, version]);
  const [state, setState] = useState<ListState<T> | null>(null);
  const [more, setMore] = useState<{
    loading: boolean;
    error: ApiClientError | null;
  }>({ loading: false, error: null });

  const loadFirst = useEffectEvent((signal: AbortSignal) =>
    fetchPage(undefined, signal),
  );

  useEffect(() => {
    const controller = new AbortController();
    loadFirst(controller.signal).then(
      (page) =>
        setState({
          key,
          items: page.items,
          nextCursor: page.nextCursor,
          error: null,
        }),
      (error) => {
        if (isAbort(error) || controller.signal.aborted) return;
        setState({
          key,
          items: [],
          nextCursor: null,
          error: asApiError(error),
        });
      },
    );
    return () => controller.abort();
  }, [key]);

  const loading = state?.key !== key;

  async function loadMore() {
    if (!state?.nextCursor || more.loading) return;
    const forKey = state.key;
    setMore({ loading: true, error: null });
    try {
      const page = await fetchPage(
        state.nextCursor,
        new AbortController().signal,
      );
      setState((current) =>
        current && current.key === forKey
          ? {
              ...current,
              items: [...current.items, ...page.items],
              nextCursor: page.nextCursor,
            }
          : current,
      );
      setMore({ loading: false, error: null });
    } catch (error) {
      setMore({ loading: false, error: asApiError(error) });
    }
  }

  return {
    items: state?.items ?? [],
    /** True until the first page for the current inputs has arrived. */
    loading,
    error: loading ? null : (state?.error ?? null),
    hasMore: !loading && Boolean(state?.nextCursor),
    loadMore,
    loadingMore: more.loading,
    loadMoreError: more.error,
    reload: () => setVersion((v) => v + 1),
  };
}

/* ---------------------------------------------------------------- */

export type SubmitResult<R> =
  { ok: true; data: R } | { ok: false; error: ApiClientError };

export function useSubmit<A extends unknown[], R>(
  action: (...args: A) => Promise<R>,
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function run(...args: A): Promise<SubmitResult<R>> {
    setPending(true);
    setError(null);
    try {
      const data = await action(...args);
      return { ok: true, data };
    } catch (caught) {
      const apiError = asApiError(caught);
      setError(apiError);
      return { ok: false, error: apiError };
    } finally {
      setPending(false);
    }
  }

  return {
    run,
    pending,
    error,
    /** Validation messages per field, e.g. fields.name */
    fields: error?.fields ?? {},
    clearError: () => setError(null),
  };
}
