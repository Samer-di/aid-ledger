/*
 * Synthetic demo data (TDD §9.2). Creates the PRD §6 fictional records:
 * campaign "Food Aid Test 01" and beneficiaries "Test Beneficiary A" and
 * "Test Beneficiary B". Refuses to run in production. Staff accounts are not
 * seeded; create them with `npm run staff -- create`.
 *
 *   npm run seed:demo
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production"
  ) {
    throw new Error("Refusing to seed demo data in production.");
  }

  const { eq } = await import("drizzle-orm");
  const { db, pool } = await import("@/lib/db");
  const { beneficiary, campaign } = await import("@/lib/db/schema");
  const { generateQrToken, generateReference } =
    await import("@/lib/services/identifiers");

  try {
    const campaignName = "Food Aid Test 01";
    const [existing] = await db
      .select({ id: campaign.id })
      .from(campaign)
      .where(eq(campaign.name, campaignName))
      .limit(1);
    if (existing) {
      console.log("Demo data already present; nothing to do.");
      return;
    }

    await db.transaction(async (tx) => {
      await tx.insert(campaign).values({ name: campaignName });
      await tx.insert(beneficiary).values(
        ["Test Beneficiary A", "Test Beneficiary B"].map((fullName) => ({
          fullName,
          reference: generateReference(),
          qrToken: generateQrToken(),
        })),
      );
    });

    console.log("Seeded 1 campaign and 2 fictional beneficiaries.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed failed.");
  process.exit(1);
});
