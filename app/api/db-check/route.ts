import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await db.execute(sql`SELECT 1`);

  return Response.json({ status: "connected" });
}
