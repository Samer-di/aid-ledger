import QRCode from "qrcode";
import { z } from "zod";
import { apiRoute } from "@/lib/api/handler";
import { readQuery } from "@/lib/api/http";
import { ADMIN_ONLY, requireStaff } from "@/lib/api/guard";
import { routeId } from "@/lib/api/params";
import { getQrCardData } from "@/lib/services/beneficiaries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const qrQuerySchema = z.strictObject({
  format: z.enum(["png", "svg"]).default("png"),
  download: z.enum(["0", "1"]).default("0"),
});

/**
 * API-03 — render the beneficiary's private QR card image (ADMIN).
 * The QR encodes only the opaque token, never names or eligibility (BR-06).
 * Rendered on demand and never cached.
 */
export const GET = apiRoute<{ id: string }>(
  "beneficiaries.qr",
  async (request, ctx) => {
    await requireStaff(request, ADMIN_ONLY);
    const id = routeId(ctx.params);
    const query = readQuery(request, qrQuerySchema);
    const card = await getQrCardData(id);

    const options = { errorCorrectionLevel: "M" as const, margin: 2 };
    const filename = `${card.reference}.${query.format}`;
    const headers = {
      "Cache-Control": "no-store",
      "X-Request-Id": ctx.requestId,
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `${query.download === "1" ? "attachment" : "inline"}; filename="${filename}"`,
    };

    if (query.format === "svg") {
      const svg = await QRCode.toString(card.qrToken, {
        ...options,
        type: "svg",
      });
      return new Response(svg, {
        headers: { ...headers, "Content-Type": "image/svg+xml" },
      });
    }

    const png = await QRCode.toBuffer(card.qrToken, {
      ...options,
      type: "png",
      width: 512,
    });
    return new Response(new Uint8Array(png), {
      headers: { ...headers, "Content-Type": "image/png" },
    });
  },
);
