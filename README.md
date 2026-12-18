This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Database

The application uses PostgreSQL on the existing Neon project's `development`
branch with Drizzle ORM and the Node-Postgres (`pg`) driver. Set `DATABASE_URL`
to the pooled connection string and `DIRECT_URL` to the direct connection string
in `.env.local`. This file is excluded from Git; do not commit database
credentials.

The Drizzle Kit configuration uses `DIRECT_URL`. Versioned migrations live in
`drizzle/`; apply them with `npm run db:migrate`. Start the app and request
`http://localhost:3000/api/db-check` to run a Node.js `SELECT 1` connectivity
check. The endpoint returns only the connection status and does not expose
credentials.

Other required environment variables (names only — never commit values):
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `APP_ORIGIN`.

## Staff accounts and demo data

Public sign-up is disabled (PRD R1). Staff accounts are provisioned by an
operator with an interactive command; passwords are typed in the terminal and
never stored in files:

```bash
npm run staff -- create          # name, email, ADMIN or VOLUNTEER, password
npm run staff -- reset-password  # revokes existing sessions
npm run staff -- deactivate      # blocks sign-in and revokes sessions
npm run staff -- activate
npm run seed:demo                # fictional PRD §6 records; refuses production
```

## API (TDD §5)

All endpoints are under `/api`, accept and return JSON, and require a staff
session cookie (sign in with `POST /api/auth/sign-in/email`). Mutations must
come from the app's own origin. Responses are `Cache-Control: no-store` and use
`{ "success": true, "data": … }` or
`{ "success": false, "error": { "code", "message", "details?" } }`.
Lists use cursor pagination: `?limit=` (default 25, max 100) and
`?cursor=` from the previous response's `nextCursor`.

| ID     | Method and path                          | Role | Purpose                                                   |
| ------ | ---------------------------------------- | ---- | --------------------------------------------------------- |
| API-01 | POST /auth/sign-in/email, /auth/sign-out | Any  | Better Auth login/logout                                  |
| API-02 | GET /beneficiaries?q=                    | A    | Search by reference or name prefix                        |
| API-02 | POST /beneficiaries                      | A    | Create `{ fullName }`; reference and QR generated         |
| API-02 | GET, PATCH /beneficiaries/{id}           | A    | Detail with registrations; rename `{ fullName }`          |
| API-03 | GET /beneficiaries/{id}/qr               | A    | QR card image, `?format=png\|svg&download=0\|1`           |
| API-04 | GET /campaigns, GET /campaigns/{id}      | A, V | Campaign selection                                        |
| API-05 | POST /campaigns, PATCH /campaigns/{id}   | A    | Create/rename `{ name, scheduledAt? }`                    |
| API-06 | POST /campaigns/{id}/enrollments         | A    | Enroll once `{ beneficiaryId }` → PENDING                 |
| API-07 | PATCH /enrollments/{id}/eligibility      | A    | `{ eligibility: "ELIGIBLE" \| "INELIGIBLE" }`             |
| API-08 | POST /verifications                      | A, V | Scan `{ campaignId, qrToken }`; read only                 |
| API-09 | POST /enrollments/{id}/receipt           | A, V | Confirm collection `{ confirmed: true }`                  |
| API-10 | GET /campaigns/{id}/report               | A    | Totals + `?list=REGISTERED\|ELIGIBLE\|SERVED\|NOT_SERVED` |
| API-11 | GET /beneficiaries/{id}/receipts         | A    | Receipt history                                           |

A = ADMIN, V = VOLUNTEER. Conflict codes: `ALREADY_REGISTERED`,
`ALREADY_SERVED` (includes the existing `receiptId`), `NOT_ELIGIBLE`,
`RECEIPT_EXISTS`. Receipt confirmation locks the enrollment row and the
database allows one receipt per enrollment, so competing confirmations and
retries never create a second receipt.

## Staff portal (frontend integration)

The staff portal lives under `/staff` and talks to the API above through
`lib/api-client.ts` (unwraps the response envelope, sends JSON, maps error
codes and field errors, and sends expired sessions back to `/login`).

| Page                        | Role | Uses                                                          |
| --------------------------- | ---- | ------------------------------------------------------------- |
| `/login`                    | Any  | API-01 sign-in; ADMIN → `/staff`, VOLUNTEER → `/staff/scan`   |
| `/staff`                    | A    | API-04/05 list and create campaigns                           |
| `/staff/campaigns/{id}`     | A    | API-04/05 rename, API-06 register, API-07 eligibility, API-10 |
| `/staff/beneficiaries`      | A    | API-02 search and register beneficiaries                      |
| `/staff/beneficiaries/{id}` | A    | API-02 rename, API-03 QR card, API-11 receipt history         |
| `/staff/scan`               | A, V | API-04 campaign choice, API-08 verify, API-09 confirm receipt |

Access control has three layers: `proxy.ts` sends visitors without a session
cookie to `/login`; every staff page calls `requireStaffPage()`
(`lib/session.ts`) to check the session, active flag and role on the server;
and every API route checks again with `requireStaff()`. `/register` redirects
to the Beneficiaries page — there is no public sign-up.

QR scanning uses [`jsqr`](https://www.npmjs.com/package/jsqr) in the browser
(live camera, or a photo of the card).
The live camera needs `https://` or `localhost`; to test on a phone over the
local network run `npm run dev -- --experimental-https`, or use “Take a photo”,
which works without HTTPS. The QR token is only ever sent in request bodies.

Shared UI states (loading, error with retry, empty, success, field errors)
are in `components/staff/ui.tsx`; data loading hooks are in `lib/use-api.ts`.
The manual test checklist for final system testing is
`docs/INTEGRATION_TEST_CHECKLIST.md`.

## Tests

```bash
npm test                                             # validation unit tests
TEST_DATABASE_URL=postgres://… npm run test:acceptance # PRD §6 end-to-end
```

The acceptance test migrates and **truncates** the database it is given. Use a
disposable test database only — never the shared Neon development branch.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
