"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ApiClientError, api, type Page } from "@/lib/api-client";
import type { Campaign, VerificationResult } from "@/lib/api-types";
import { decodeImageFile, isAidLedgerToken } from "@/lib/qr";
import { usePagedList } from "@/lib/use-api";
import CameraScanner from "@/components/staff/scan/CameraScanner";
import ScanResult, {
  type ScanOutcome,
} from "@/components/staff/scan/ScanResult";
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Spinner,
  buttonSecondary,
  labelClass,
} from "@/components/staff/ui";

const STORAGE_KEY = "aidledger.scanCampaignId";

function readStoredCampaign(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeCampaign(id: string | null) {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable (private mode) — just don't remember */
  }
}

function verificationError(error: unknown): { title: string; message: string } {
  const code = error instanceof ApiClientError ? error.code : "";
  const message =
    error instanceof ApiClientError ? error.message : "Please try again.";
  switch (code) {
    case "NETWORK_ERROR":
      return { title: "Connection problem", message };
    case "UNKNOWN_QR":
      return {
        title: "Invalid QR code",
        message:
          "This card is not recognised by AidLedger. Ask the beneficiary for their own card.",
      };
    case "VALIDATION_ERROR":
      return {
        title: "Invalid QR code",
        message:
          "This card is not recognised by AidLedger. Ask the beneficiary for their own card.",
      };
    case "RATE_LIMITED":
      return { title: "Too many scans", message };
    default:
      return { title: "Something went wrong", message };
  }
}

/**
 * QR verification for ADMIN and VOLUNTEER (API-08, API-09):
 *  1. choose the campaign (GET /campaigns) — remembered on this device
 *  2. scan with the camera, or take a photo of the card
 *  3. POST /verifications shows who it is and whether they can receive aid
 *  4. "Confirm aid collected" records the receipt
 */
export default function Scanner() {
  const campaigns = usePagedList(
    (cursor, signal) =>
      api<Page<Campaign>>("/campaigns", {
        query: { cursor, limit: 100 },
        signal,
      }),
    [],
  );

  const [storedId] = useState(() =>
    typeof window === "undefined" ? null : readStoredCampaign(),
  );
  const [chosenId, setChosenId] = useState<string | null>(null);

  // Use the campaign picked earlier on this device, or the only one there is.
  const selected =
    campaigns.items.find((c) => c.id === chosenId) ??
    (chosenId === null
      ? (campaigns.items.find((c) => c.id === storedId) ??
        (campaigns.items.length === 1 ? campaigns.items[0] : undefined))
      : undefined);

  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [checking, setChecking] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const lastToken = useRef<string | null>(null);
  const busy = useRef(false); // blocks double scans of the same card

  function chooseCampaign(id: string | null) {
    busy.current = false;
    lastToken.current = null;
    setChosenId(id ?? "");
    storeCampaign(id);
    setOutcome(null);
  }

  async function verify(text: string) {
    if (!selected || busy.current) return;
    busy.current = true;
    const token = text.trim();
    lastToken.current = token;

    if (!isAidLedgerToken(token)) {
      setOutcome({
        kind: "error",
        title: "Invalid QR code",
        message:
          "This card is not recognised by AidLedger. Ask the beneficiary for their own card.",
      });
      setScanCount((n) => n + 1);
      return;
    }

    navigator.vibrate?.(80);
    setChecking(true);
    try {
      // The token travels only in the request body, never in the URL.
      const result = await api<VerificationResult>("/verifications", {
        method: "POST",
        body: { campaignId: selected.id, qrToken: token },
      });
      setOutcome({ kind: "verified", result });
    } catch (error) {
      if (
        error instanceof ApiClientError &&
        error.code === "UNKNOWN_CAMPAIGN"
      ) {
        chooseCampaign(null);
        campaigns.reload();
        busy.current = false;
        return;
      }
      setOutcome({ kind: "error", ...verificationError(error) });
    } finally {
      setChecking(false);
      setScanCount((n) => n + 1);
    }
  }

  function scanNext() {
    setOutcome(null);
    busy.current = false;
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy.current) return;
    setPhotoBusy(true);
    try {
      const text = await decodeImageFile(file);
      if (text) {
        await verify(text);
      } else {
        setOutcome({
          kind: "error",
          title: "No QR code found in the photo",
          message:
            "Take the photo closer, with the whole QR code in view and in focus.",
        });
        busy.current = true;
      }
    } catch {
      setOutcome({
        kind: "error",
        title: "Could not read the photo",
        message: "Please try again.",
      });
      busy.current = true;
    } finally {
      setPhotoBusy(false);
    }
  }

  /* ---------- campaign not chosen yet ---------- */

  if (!selected) {
    return (
      <>
        <PageHeader
          title="Scan QR"
          description="First, choose the campaign you are distributing for."
        />
        <Card>
          {campaigns.loading && campaigns.items.length === 0 ? (
            <LoadingState label="Loading campaigns…" />
          ) : campaigns.error ? (
            <ErrorState error={campaigns.error} onRetry={campaigns.reload} />
          ) : campaigns.items.length === 0 ? (
            <EmptyState title="No campaigns yet">
              An administrator needs to create a campaign before scanning can
              start.
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-2">
              {campaigns.items.map((campaign) => (
                <li key={campaign.id}>
                  <button
                    type="button"
                    onClick={() => chooseCampaign(campaign.id)}
                    className="w-full cursor-pointer rounded-xl border border-[#D5DEE7] bg-white p-4 text-left hover:border-[#1B4195] hover:bg-[#F3F7FA]"
                  >
                    <span className="block text-lg font-bold">
                      {campaign.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </>
    );
  }

  /* ---------- scanning ---------- */

  return (
    <>
      <PageHeader
        title="Scan QR"
        description={
          <>
            Campaign: <strong>{selected.name}</strong>
          </>
        }
        actions={
          <button
            type="button"
            disabled={checking || photoBusy}
            onClick={() => chooseCampaign(null)}
            className={buttonSecondary}
          >
            Change campaign
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CameraScanner
            paused={Boolean(outcome) || checking}
            onCode={(text) => void verify(text)}
          />

          <div className="mt-5 flex flex-col gap-4">
            <div>
              <p className={labelClass}>Camera not working?</p>
              <label className={`${buttonSecondary} w-full`}>
                {photoBusy && <Spinner />}
                {photoBusy ? "Reading photo…" : "Take a photo of the card"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhoto}
                  disabled={photoBusy || checking || Boolean(outcome)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </Card>

        <div>
          {checking ? (
            <Card>
              <LoadingState label="Checking card…" />
            </Card>
          ) : outcome ? (
            <ScanResult
              key={scanCount}
              outcome={outcome}
              campaignName={selected.name}
              onNext={scanNext}
              onRetry={
                outcome.kind === "error" &&
                outcome.title === "Connection problem"
                  ? () => {
                      const token = lastToken.current;
                      if (!token) return;
                      setOutcome(null);
                      busy.current = false;
                      void verify(token);
                    }
                  : undefined
              }
            />
          ) : (
            <Card>
              <p className="text-lg font-bold">Ready to scan</p>
              <p className="mt-1 text-[#181E33]">
                Hold the beneficiary&apos;s QR card inside the frame. The result
                appears here. Scanning only checks the card — aid is recorded
                only when you press “Confirm aid collected”.
              </p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
