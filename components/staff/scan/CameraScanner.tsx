"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { decodePixels } from "@/lib/qr";
import { Spinner } from "@/components/staff/ui";

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access was blocked. Allow the camera for this site in the browser settings, or use “Take a photo” below.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera was found on this device. Use “Take a photo of the card” below.";
  }
  if (name === "NotReadableError") {
    return "The camera is being used by another app. Close it and reload this page.";
  }
  return "The camera could not be started. Use “Take a photo of the card” below.";
}

/**
 * Live camera view that looks for a QR code a few times per second.
 * While `paused` is true (a result is on screen) frames are ignored.
 * The camera is switched off when the page is left.
 */
export default function CameraScanner({
  paused,
  onCode,
}: {
  paused: boolean;
  onCode: (text: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pausedRef = useRef(paused);
  const [status, setStatus] = useState<"starting" | "running" | "error">(
    "starting",
  );
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const handleCode = useEffectEvent((text: string) => onCode(text));

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    let lastScan = 0;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    function tick(now: number) {
      if (stopped) return;
      frame = requestAnimationFrame(tick);
      if (pausedRef.current || now - lastScan < 150) return;
      lastScan = now;

      const video = videoRef.current;
      if (!video || !context || video.readyState < 2 || !video.videoWidth)
        return;
      const scale = Math.min(1, 720 / video.videoWidth);
      const width = Math.round(video.videoWidth * scale);
      const height = Math.round(video.videoHeight * scale);
      canvas.width = width;
      canvas.height = height;
      context.drawImage(video, 0, 0, width, height);
      const text = decodePixels(
        context.getImageData(0, 0, width, height).data,
        width,
        height,
      );
      if (text) handleCode(text);
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            window.isSecureContext
              ? "This browser can't use the camera. Use “Take a photo” below."
              : "The live camera only works on https:// or localhost. Use “Take a photo” below instead.",
          );
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        setStatus("running");
        frame = requestAnimationFrame(tick);
      } catch (error) {
        if (stopped) return;
        setErrorText(
          error instanceof DOMException
            ? cameraErrorMessage(error)
            : error instanceof Error
              ? error.message
              : cameraErrorMessage(error),
        );
        setStatus("error");
      }
    }

    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (status === "error") {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-[#0F1126] p-6 text-center text-sm text-white">
        {errorText}
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#0F1126]">
      <video
        ref={videoRef}
        muted
        playsInline
        aria-label="Camera view for scanning QR cards"
        className="size-full object-cover"
      />
      {/* Aiming frame */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="size-[55%] rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(15,17,38,0.35)]" />
      </div>
      {status === "starting" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-white">
          <Spinner /> Starting camera…
        </div>
      )}
      {paused && status === "running" && (
        <div className="absolute inset-x-0 bottom-0 bg-[#0F1126]/80 py-2 text-center text-sm font-semibold text-white">
          Paused — finish with this person, then press “Scan next person”
        </div>
      )}
    </div>
  );
}
