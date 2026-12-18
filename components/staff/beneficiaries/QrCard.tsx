"use client";

import { useState } from "react";
import {
  Alert,
  Spinner,
  buttonPrimary,
  buttonSecondary,
} from "@/components/staff/ui";

/**
 * Shows a beneficiary's private QR card (API-03, ADMIN only).
 *
 * The image is loaded straight from GET /api/beneficiaries/{id}/qr — the
 * browser sends the login cookie with it, and the QR itself contains only an
 * opaque token, never the person's name or status.
 */
export default function QrCard({
  beneficiaryId,
  fullName,
  reference,
}: {
  beneficiaryId: string;
  fullName: string;
  reference: string;
}) {
  const base = `/api/beneficiaries/${beneficiaryId}/qr`;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  // Only `format` and `download` are allowed in the URL (the API rejects
  // anything else), so a retry remounts the <img> instead of changing the URL.
  const src = `${base}?format=svg`;

  function retry() {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }

  /** Opens a clean page with just the card and prints it. */
  function printCard() {
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) return;
    const doc = win.document;
    doc.title = `QR card – ${reference}`;

    const style = doc.createElement("style");
    style.textContent =
      "body{font-family:Arial,Helvetica,sans-serif;text-align:center;margin:24px;color:#0F1126}" +
      ".card{border:2px solid #0F1126;border-radius:16px;padding:20px;display:inline-block}" +
      "img{width:260px;height:260px}h1{font-size:20px;margin:12px 0 4px}p{margin:0;font-size:14px}";
    doc.head.appendChild(style);

    const card = doc.createElement("div");
    card.className = "card";
    const img = doc.createElement("img");
    img.alt = `QR code for ${reference}`;
    const name = doc.createElement("h1");
    name.textContent = fullName; // textContent: the name is never parsed as HTML
    const ref = doc.createElement("p");
    ref.textContent = reference;
    card.append(img, name, ref);
    doc.body.appendChild(card);

    img.onload = () => {
      win.focus();
      win.print();
    };
    img.src = `${window.location.origin}${base}?format=svg`;
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="relative flex size-64 items-center justify-center rounded-xl border border-[#D5DEE7] bg-white p-3">
        {status === "loading" && (
          <Spinner className="absolute size-6 text-[#1B4195]" />
        )}
        {status !== "error" && (
          // eslint-disable-next-line @next/next/no-img-element -- private, uncached image behind the login cookie; next/image would try to optimise and cache it
          <img
            key={attempt}
            src={src}
            alt={`QR code for ${reference}`}
            width={232}
            height={232}
            onLoad={() => setStatus("ready")}
            onError={() => setStatus("error")}
            className={status === "ready" ? "opacity-100" : "opacity-0"}
          />
        )}
        {status === "error" && (
          <div className="flex flex-col items-center gap-2 px-4">
            <Alert tone="error">The QR code could not be loaded.</Alert>
            <button type="button" onClick={retry} className={buttonSecondary}>
              Try again
            </button>
          </div>
        )}
      </div>

      <div>
        <p className="font-bold">{fullName}</p>
        <p className="text-sm break-all text-[#5B6478]">{reference}</p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <a
          href={`${base}?format=png&download=1`}
          className={buttonPrimary}
          download
        >
          Download PNG
        </a>
        <a
          href={`${base}?format=svg&download=1`}
          className={buttonSecondary}
          download
        >
          Download SVG
        </a>
        <button
          type="button"
          onClick={printCard}
          disabled={status !== "ready"}
          className={buttonSecondary}
        >
          Print card
        </button>
      </div>

      <p className="max-w-xs text-xs text-[#5B6478]">
        Give this card only to {fullName}. Volunteers scan it to check
        eligibility and record aid.
      </p>
    </div>
  );
}
