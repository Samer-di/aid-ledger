import jsQR from "jsqr";

/*
 * Reading AidLedger QR codes in the browser.
 * A card's QR contains only an opaque token: 43 URL-safe base64 characters
 * (same rule as QR_TOKEN_PATTERN in lib/validations/verification.ts).
 */

export const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isAidLedgerToken(text: string): boolean {
  return QR_TOKEN_PATTERN.test(text.trim());
}

/** Finds a QR code in raw pixels (from a camera frame or a photo). */
export function decodePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  thorough = false,
): string | null {
  const code = jsQR(data, width, height, {
    inversionAttempts: thorough ? "attemptBoth" : "dontInvert",
  });
  return code?.data ?? null;
}

/** Reads a QR code from a photo the user took or picked. */
export async function decodeImageFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    // Phone photos are large; scaling down keeps decoding fast and reliable.
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    return decodePixels(pixels.data, width, height, true);
  } finally {
    bitmap.close();
  }
}
