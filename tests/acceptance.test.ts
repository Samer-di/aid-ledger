/*
 * PRD §6 / TDD §8.3 end-to-end acceptance test, run against the real API
 * route handlers and a real PostgreSQL database.
 *
 *   TEST_DATABASE_URL=postgres://… npm run test:acceptance
 *
 * DESTRUCTIVE: migrates the target database and TRUNCATES every AidLedger
 * table. Point TEST_DATABASE_URL only at a disposable test database — never
 * at a shared development, staging or production database. No .env file is
 * loaded by this test.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error("Set TEST_DATABASE_URL to a disposable test database.");
}
process.env.DATABASE_URL = testDatabaseUrl;
process.env.BETTER_AUTH_SECRET ??= randomBytes(32).toString("hex");
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.APP_ORIGIN = "http://localhost:3000";

const ORIGIN = "http://localhost:3000";
const CAMPAIGN_NAME = "Food Aid Test 01";

type Handler = (
  request: Request,
  context?: { params?: Promise<Record<string, string>> },
) => Promise<Response>;

type Json = {
  success: boolean;
  data?: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  error?: { code: string; message: string; details?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
};

async function call(
  handler: Handler,
  options: {
    method: string;
    path: string;
    cookie?: string;
    body?: unknown;
    params?: Record<string, string>;
    origin?: string | null;
  },
): Promise<{ status: number; json: Json; response: Response }> {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.body !== undefined)
    headers.set("content-type", "application/json");

  const response = await handler(
    new Request(`${ORIGIN}${options.path}`, {
      method: options.method,
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    { params: Promise.resolve(options.params ?? {}) },
  );

  const isJson = response.headers.get("content-type")?.includes("json");
  const json = (isJson ? await response.json() : {}) as Json;
  return { status: response.status, json, response };
}

describe("AidLedger MVP acceptance (PRD §6)", () => {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  let m: any;
  const staff: Record<
    "admin" | "volunteer1" | "volunteer2",
    { email: string; password: string; cookie: string }
  > = {
    admin: { email: "admin@test.invalid", password: "", cookie: "" },
    volunteer1: { email: "volunteer1@test.invalid", password: "", cookie: "" },
    volunteer2: { email: "volunteer2@test.invalid", password: "", cookie: "" },
  };
  const state: Record<string, string> = {};

  async function signIn(email: string, password: string) {
    const response: Response = await m.auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    });
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { status: response.status, cookie };
  }

  async function count(table: string): Promise<number> {
    const result = await m.pool.query(
      `SELECT count(*)::int AS n FROM ${table}`,
    );
    return result.rows[0].n;
  }

  before(async () => {
    const [{ migrate }, db, auth, schema] = await Promise.all([
      import("drizzle-orm/node-postgres/migrator"),
      import("@/lib/db"),
      import("@/lib/auth"),
      import("@/lib/db/schema"),
    ]);
    m = {
      ...db,
      ...auth,
      schema,
      beneficiaries: await import("@/app/api/beneficiaries/route"),
      beneficiary: await import("@/app/api/beneficiaries/[id]/route"),
      qr: await import("@/app/api/beneficiaries/[id]/qr/route"),
      receiptsHistory:
        await import("@/app/api/beneficiaries/[id]/receipts/route"),
      campaigns: await import("@/app/api/campaigns/route"),
      enrollments: await import("@/app/api/campaigns/[id]/enrollments/route"),
      report: await import("@/app/api/campaigns/[id]/report/route"),
      eligibility: await import("@/app/api/enrollments/[id]/eligibility/route"),
      receipt: await import("@/app/api/enrollments/[id]/receipt/route"),
      verifications: await import("@/app/api/verifications/route"),
    };

    await migrate(m.db, { migrationsFolder: "drizzle" });
    await m.pool.query(
      `TRUNCATE audit_event, receipt, enrollment, beneficiary, campaign,
        auth_session, auth_account, auth_verification, rate_limit, staff_user CASCADE`,
    );

    const ctx = await m.auth.$context;
    for (const [key, account] of Object.entries(staff)) {
      account.password = randomBytes(18).toString("base64url");
      const user = await ctx.internalAdapter.createUser(
        {
          name: `Test ${key}`,
          email: account.email,
          emailVerified: false,
          role: key === "admin" ? "ADMIN" : "VOLUNTEER",
          active: true,
        },
        { method: "admin" },
      );
      await ctx.internalAdapter.linkAccount({
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: await ctx.password.hash(account.password),
      });
      const result = await signIn(account.email, account.password);
      assert.equal(result.status, 200, `${key} sign-in`);
      account.cookie = result.cookie;
    }
  });

  after(async () => {
    await m?.pool.end();
  });

  test("R1: wrong password is rejected; public sign-up is disabled", async () => {
    const wrong = await signIn(staff.admin.email, "not-the-password");
    assert.notEqual(wrong.status, 200);

    const signUp: Response = await m.auth.handler(
      new Request(`${ORIGIN}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({
          name: "Intruder",
          email: "intruder@test.invalid",
          password: "long-enough-password",
        }),
      }),
    );
    assert.notEqual(signUp.status, 200);
    assert.equal(await count("staff_user"), 3);
  });

  test("Step 1: create campaign; reject beneficiary without a name", async () => {
    const created = await call(m.campaigns.POST, {
      method: "POST",
      path: "/api/campaigns",
      cookie: staff.admin.cookie,
      body: { name: CAMPAIGN_NAME },
    });
    assert.equal(created.status, 201);
    state.campaignId = created.json.data.id;

    const noName = await call(m.beneficiaries.POST, {
      method: "POST",
      path: "/api/beneficiaries",
      cookie: staff.admin.cookie,
      body: { fullName: "   " },
    });
    assert.equal(noName.status, 400);
    assert.equal(noName.json.error?.code, "VALIDATION_ERROR");
    assert.ok(noName.json.error?.details.fields.fullName);
    assert.equal(await count("beneficiary"), 0);
  });

  test("Step 2: search, create and enroll A; mark Eligible; reject re-enrollment", async () => {
    const search = await call(m.beneficiaries.GET, {
      method: "GET",
      path: "/api/beneficiaries?q=Test%20Beneficiary%20A",
      cookie: staff.admin.cookie,
    });
    assert.equal(search.status, 200);
    assert.deepEqual(search.json.data.items, []);

    const a = await call(m.beneficiaries.POST, {
      method: "POST",
      path: "/api/beneficiaries",
      cookie: staff.admin.cookie,
      body: { fullName: "Test Beneficiary A" },
    });
    assert.equal(a.status, 201);
    assert.match(a.json.data.beneficiary.reference, /^AL-[0-9A-F]{32}$/);
    assert.equal(a.json.data.beneficiary.qrToken, undefined);
    state.aId = a.json.data.beneficiary.id;

    const found = await call(m.beneficiaries.GET, {
      method: "GET",
      path: `/api/beneficiaries?q=${a.json.data.beneficiary.reference}`,
      cookie: staff.admin.cookie,
    });
    assert.equal(found.json.data.items.length, 1);
    assert.equal(found.json.data.items[0].id, state.aId);

    const enroll = await call(m.enrollments.POST, {
      method: "POST",
      path: `/api/campaigns/${state.campaignId}/enrollments`,
      cookie: staff.admin.cookie,
      params: { id: state.campaignId },
      body: { beneficiaryId: state.aId },
    });
    assert.equal(enroll.status, 201);
    assert.equal(enroll.json.data.eligibility, "PENDING");
    state.aEnrollmentId = enroll.json.data.id;

    const decide = await call(m.eligibility.PATCH, {
      method: "PATCH",
      path: `/api/enrollments/${state.aEnrollmentId}/eligibility`,
      cookie: staff.admin.cookie,
      params: { id: state.aEnrollmentId },
      body: { eligibility: "ELIGIBLE" },
    });
    assert.equal(decide.status, 200);
    assert.equal(decide.json.data.enrollment.eligibility, "ELIGIBLE");

    const again = await call(m.enrollments.POST, {
      method: "POST",
      path: `/api/campaigns/${state.campaignId}/enrollments`,
      cookie: staff.admin.cookie,
      params: { id: state.campaignId },
      body: { beneficiaryId: state.aId },
    });
    assert.equal(again.status, 409);
    assert.equal(again.json.error?.code, "ALREADY_REGISTERED");
    assert.equal(again.json.error?.details.enrollmentId, state.aEnrollmentId);
    assert.equal(await count("enrollment"), 1);
  });

  test("Step 3: create and enroll B (Pending); QR codes differ", async () => {
    const b = await call(m.beneficiaries.POST, {
      method: "POST",
      path: "/api/beneficiaries",
      cookie: staff.admin.cookie,
      body: { fullName: "Test Beneficiary B" },
    });
    assert.equal(b.status, 201);
    state.bId = b.json.data.beneficiary.id;

    const enroll = await call(m.enrollments.POST, {
      method: "POST",
      path: `/api/campaigns/${state.campaignId}/enrollments`,
      cookie: staff.admin.cookie,
      params: { id: state.campaignId },
      body: { beneficiaryId: state.bId },
    });
    assert.equal(enroll.status, 201);
    state.bEnrollmentId = enroll.json.data.id;

    const qrA = await call(m.qr.GET, {
      method: "GET",
      path: `/api/beneficiaries/${state.aId}/qr`,
      cookie: staff.admin.cookie,
      params: { id: state.aId },
    });
    const qrB = await call(m.qr.GET, {
      method: "GET",
      path: `/api/beneficiaries/${state.bId}/qr?format=svg`,
      cookie: staff.admin.cookie,
      params: { id: state.bId },
    });
    assert.equal(qrA.status, 200);
    assert.equal(qrA.response.headers.get("content-type"), "image/png");
    assert.equal(qrA.response.headers.get("cache-control"), "no-store");
    assert.equal(qrB.response.headers.get("content-type"), "image/svg+xml");

    // A scanner reads the token encoded in each card; take it from the DB.
    const tokens = await m.pool.query(
      "SELECT id, qr_token FROM beneficiary WHERE id = ANY($1::uuid[])",
      [[state.aId, state.bId]],
    );
    for (const row of tokens.rows) {
      state[row.id === state.aId ? "aToken" : "bToken"] = row.qr_token;
    }
    assert.notEqual(state.aToken, state.bToken);
    assert.match(state.aToken, /^[A-Za-z0-9_-]{43}$/);
  });

  test("Step 4: both volunteers scan A — Eligible, not served, no receipt", async () => {
    for (const volunteer of [staff.volunteer1, staff.volunteer2]) {
      const scan = await call(m.verifications.POST, {
        method: "POST",
        path: "/api/verifications",
        cookie: volunteer.cookie,
        body: { campaignId: state.campaignId, qrToken: state.aToken },
      });
      assert.equal(scan.status, 200);
      assert.equal(scan.json.data.beneficiary.fullName, "Test Beneficiary A");
      assert.equal(scan.json.data.eligibility, "ELIGIBLE");
      assert.equal(scan.json.data.served, false);
      assert.equal(scan.json.data.enrollmentId, state.aEnrollmentId);
    }
    assert.equal(await count("receipt"), 0);
  });

  test("Step 5: competing confirmations — exactly one succeeds", async () => {
    const confirm = (cookie: string) =>
      call(m.receipt.POST, {
        method: "POST",
        path: `/api/enrollments/${state.aEnrollmentId}/receipt`,
        cookie,
        params: { id: state.aEnrollmentId },
        body: { confirmed: true },
      });

    const results = await Promise.all([
      confirm(staff.volunteer1.cookie),
      confirm(staff.volunteer2.cookie),
    ]);
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 409]);

    const success = results.find((r) => r.status === 201)!;
    const rejected = results.find((r) => r.status === 409)!;
    assert.equal(success.json.data.status, "SERVED");
    assert.equal(rejected.json.error?.code, "ALREADY_SERVED");
    assert.equal(rejected.json.error?.details.receiptId, success.json.data.id);
    state.receiptId = success.json.data.id;

    assert.equal(await count("receipt"), 1);
    const audits = await m.pool.query(
      "SELECT count(*)::int AS n FROM audit_event WHERE action = 'RECEIPT_RECORDED'",
    );
    assert.equal(audits.rows[0].n, 1);
  });

  test("Step 6: rescan shows served; retry is rejected", async () => {
    const scan = await call(m.verifications.POST, {
      method: "POST",
      path: "/api/verifications",
      cookie: staff.volunteer1.cookie,
      body: { campaignId: state.campaignId, qrToken: state.aToken },
    });
    assert.equal(scan.json.data.served, true);
    assert.equal(scan.json.data.receiptId, state.receiptId);

    const retry = await call(m.receipt.POST, {
      method: "POST",
      path: `/api/enrollments/${state.aEnrollmentId}/receipt`,
      cookie: staff.volunteer1.cookie,
      params: { id: state.aEnrollmentId },
      body: { confirmed: true },
    });
    assert.equal(retry.status, 409);
    assert.equal(retry.json.error?.details.receiptId, state.receiptId);
    assert.equal(await count("receipt"), 1);
  });

  test("Step 7: Pending B cannot be served; invalid QR is rejected", async () => {
    const scan = await call(m.verifications.POST, {
      method: "POST",
      path: "/api/verifications",
      cookie: staff.volunteer1.cookie,
      body: { campaignId: state.campaignId, qrToken: state.bToken },
    });
    assert.equal(scan.json.data.eligibility, "PENDING");

    const confirm = await call(m.receipt.POST, {
      method: "POST",
      path: `/api/enrollments/${state.bEnrollmentId}/receipt`,
      cookie: staff.volunteer1.cookie,
      params: { id: state.bEnrollmentId },
      body: { confirmed: true },
    });
    assert.equal(confirm.status, 409);
    assert.equal(confirm.json.error?.code, "NOT_ELIGIBLE");

    const invalid = await call(m.verifications.POST, {
      method: "POST",
      path: "/api/verifications",
      cookie: staff.volunteer1.cookie,
      body: { campaignId: state.campaignId, qrToken: "INVALID-AIDLEDGER-TEST" },
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.data, undefined);

    const unknown = await call(m.verifications.POST, {
      method: "POST",
      path: "/api/verifications",
      cookie: staff.volunteer1.cookie,
      body: {
        campaignId: state.campaignId,
        qrToken: randomBytes(32).toString("base64url"),
      },
    });
    assert.equal(unknown.status, 404);
    assert.equal(unknown.json.error?.code, "UNKNOWN_QR");

    const unconfirmed = await call(m.receipt.POST, {
      method: "POST",
      path: `/api/enrollments/${state.aEnrollmentId}/receipt`,
      cookie: staff.volunteer1.cookie,
      params: { id: state.aEnrollmentId },
      body: { confirmed: false },
    });
    assert.equal(unconfirmed.status, 400);
    assert.equal(await count("receipt"), 1);
  });

  test("Step 8: volunteer cannot change eligibility or open reports", async () => {
    const change = await call(m.eligibility.PATCH, {
      method: "PATCH",
      path: `/api/enrollments/${state.bEnrollmentId}/eligibility`,
      cookie: staff.volunteer1.cookie,
      params: { id: state.bEnrollmentId },
      body: { eligibility: "ELIGIBLE" },
    });
    assert.equal(change.status, 403);

    const report = await call(m.report.GET, {
      method: "GET",
      path: `/api/campaigns/${state.campaignId}/report`,
      cookie: staff.volunteer1.cookie,
      params: { id: state.campaignId },
    });
    assert.equal(report.status, 403);

    const b = await m.pool.query(
      "SELECT eligibility FROM enrollment WHERE id = $1",
      [state.bEnrollmentId],
    );
    assert.equal(b.rows[0].eligibility, "PENDING");
  });

  test("Step 9: report totals 2/1/1/1 and lists/history agree", async () => {
    const report = await call(m.report.GET, {
      method: "GET",
      path: `/api/campaigns/${state.campaignId}/report?list=NOT_SERVED`,
      cookie: staff.admin.cookie,
      params: { id: state.campaignId },
    });
    assert.equal(report.status, 200);
    assert.deepEqual(report.json.data.totals, {
      registered: 2,
      eligible: 1,
      served: 1,
      registeredNotServed: 1,
    });
    assert.deepEqual(
      report.json.data.list.items.map(
        (i: { beneficiary: { id: string } }) => i.beneficiary.id,
      ),
      [state.bId],
    );

    const expected = { REGISTERED: 2, ELIGIBLE: 1, SERVED: 1 } as const;
    for (const [list, size] of Object.entries(expected)) {
      const r = await call(m.report.GET, {
        method: "GET",
        path: `/api/campaigns/${state.campaignId}/report?list=${list}`,
        cookie: staff.admin.cookie,
        params: { id: state.campaignId },
      });
      assert.equal(r.json.data.list.items.length, size, list);
    }

    const historyA = await call(m.receiptsHistory.GET, {
      method: "GET",
      path: `/api/beneficiaries/${state.aId}/receipts`,
      cookie: staff.admin.cookie,
      params: { id: state.aId },
    });
    assert.equal(historyA.json.data.items.length, 1);
    assert.equal(historyA.json.data.items[0].campaign.name, CAMPAIGN_NAME);
    assert.ok(historyA.json.data.items[0].recordedBy.name);
    assert.ok(historyA.json.data.items[0].recordedAt);

    const historyB = await call(m.receiptsHistory.GET, {
      method: "GET",
      path: `/api/beneficiaries/${state.bId}/receipts`,
      cookie: staff.admin.cookie,
      params: { id: state.bId },
    });
    assert.equal(historyB.json.data.items.length, 0);
  });

  test("Eligibility cannot change after a receipt", async () => {
    const change = await call(m.eligibility.PATCH, {
      method: "PATCH",
      path: `/api/enrollments/${state.aEnrollmentId}/eligibility`,
      cookie: staff.admin.cookie,
      params: { id: state.aEnrollmentId },
      body: { eligibility: "INELIGIBLE" },
    });
    assert.equal(change.status, 409);
    assert.equal(change.json.error?.code, "RECEIPT_EXISTS");
  });

  test("Cross-origin mutations are rejected", async () => {
    const result = await call(m.campaigns.POST, {
      method: "POST",
      path: "/api/campaigns",
      cookie: staff.admin.cookie,
      body: { name: "Cross origin" },
      origin: "https://evil.example",
    });
    assert.equal(result.status, 403);
  });

  test("Deactivated staff lose access and cannot sign in", async () => {
    await m.pool.query(
      "UPDATE staff_user SET active = false WHERE email = $1",
      [staff.volunteer2.email],
    );
    const list = await call(m.campaigns.GET, {
      method: "GET",
      path: "/api/campaigns",
      cookie: staff.volunteer2.cookie,
    });
    assert.equal(list.status, 401);

    const again = await signIn(
      staff.volunteer2.email,
      staff.volunteer2.password,
    );
    assert.equal(again.status, 403);
    assert.equal(again.cookie, "");
  });

  test("Step 10: after sign-out, protected data is not shown", async () => {
    await m.auth.api.signOut({
      headers: new Headers({ cookie: staff.admin.cookie }),
    });

    for (const cookie of [staff.admin.cookie, undefined]) {
      const view = await call(m.beneficiary.GET, {
        method: "GET",
        path: `/api/beneficiaries/${state.aId}`,
        cookie,
        params: { id: state.aId },
      });
      assert.equal(view.status, 401);
      assert.equal(view.json.data, undefined);
    }
    assert.equal(await count("receipt"), 1);
    assert.equal(await count("enrollment"), 2);
  });
});
