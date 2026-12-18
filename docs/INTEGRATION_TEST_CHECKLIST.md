# AidLedger – Frontend Integration Test Checklist

Use this checklist for final system testing of the staff portal. Run it with
`npm run dev` against the development database after `npm run db:migrate`,
one ADMIN and one VOLUNTEER account (`npm run staff -- create`), and
`npm run seed:demo`. Use a normal window for the ADMIN and a private
(Incognito) window for the VOLUNTEER.

Mark each row **Pass** / **Fail** and add notes for any failure.

## Automated checks

| Check                                  | Command                                       | Expected    | Result |
| -------------------------------------- | --------------------------------------------- | ----------- | ------ |
| TypeScript                             | `npm run typecheck`                           | No errors   |        |
| Lint                                   | `npm run lint`                                | No problems |        |
| Validation unit tests                  | `npm test`                                    | 15/15 pass  |        |
| Acceptance tests (disposable DB only!) | `TEST_DATABASE_URL=… npm run test:acceptance` | 14/14 pass  |        |

## 1. Login, logout and sessions

| ID   | Steps                                                         | Expected                                                                    | Result |
| ---- | ------------------------------------------------------------- | --------------------------------------------------------------------------- | ------ |
| A-01 | Signed out, open `/staff`                                     | Redirected to `/login?next=/staff`                                          |        |
| A-02 | Log in with a wrong password                                  | “Incorrect email or password.”                                              |        |
| A-03 | Log in as ADMIN                                               | Lands on `/staff` (Campaigns); menu shows Dashboard, Beneficiaries, Scan QR |        |
| A-04 | Log in as VOLUNTEER                                           | Lands on `/staff/scan`; menu shows only Scan QR                             |        |
| A-05 | Signed out, open `/staff/beneficiaries`, then log in as ADMIN | Returns to `/staff/beneficiaries`                                           |        |
| A-06 | Press Logout                                                  | Back on `/login`; `/staff` now redirects to login                           |        |
| A-07 | Open `/register`                                              | Redirected (no public sign-up)                                              |        |
| A-08 | Deactivate an account (`npm run staff -- deactivate`), log in | Login refused with the deactivated message                                  |        |

## 2. Role-based access

| ID   | Steps                                                           | Expected                                       | Result |
| ---- | --------------------------------------------------------------- | ---------------------------------------------- | ------ |
| R-01 | As VOLUNTEER, open `/staff`                                     | Redirected to `/staff/scan`                    |        |
| R-02 | As VOLUNTEER, open `/staff/beneficiaries` and a campaign page   | Redirected to `/staff/scan`                    |        |
| R-03 | As VOLUNTEER, open `/api/beneficiaries` in the browser          | `FORBIDDEN` (403)                              |        |
| R-04 | As VOLUNTEER, open a beneficiary's `/api/beneficiaries/{id}/qr` | `FORBIDDEN` (403) — volunteers can't get cards |        |

## 3. Campaigns (ADMIN)

| ID   | Steps                                                        | Expected                                                    | Result |
| ---- | ------------------------------------------------------------ | ----------------------------------------------------------- | ------ |
| C-01 | Open `/staff`                                                | Loading state, then campaigns from the database             |        |
| C-02 | New campaign → Create with an empty name                     | Red “Campaign name is required” under the field             |        |
| C-03 | Create with a name and date                                  | Green success message; campaign appears in the list at once |        |
| C-04 | Open the new campaign                                        | Totals all 0; “Nobody is registered…” empty state           |        |
| C-05 | Rename / reschedule → Save                                   | Success message; title and date update                      |        |
| C-06 | Open `/staff/campaigns/00000000-0000-0000-0000-000000000000` | “Campaign not found.” with a link back                      |        |

## 4. Beneficiaries and QR generation (ADMIN)

| ID   | Steps                                                      | Expected                                                            | Result |
| ---- | ---------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| B-01 | Open Beneficiaries                                         | List loads from the database                                        |        |
| B-02 | Search a name prefix, then a full reference, then nonsense | Matching results; “No beneficiaries match your search” for nonsense |        |
| B-03 | Register beneficiary with an empty name                    | Red “Full name is required”                                         |        |
| B-04 | Register a new person                                      | Success with the generated reference; person appears in the list    |        |
| B-05 | Register a second person with the same name                | Yellow “Possible duplicate” warning listing the other record        |        |
| B-06 | Open the person's profile                                  | QR card image loads; “Not registered…” and “No aid recorded yet”    |        |
| B-07 | Download PNG / Download SVG                                | Image files named after the reference                               |        |
| B-08 | Print card                                                 | Print window with QR, name and reference only                       |        |
| B-09 | Correct name → Save                                        | Success message; new name shown; QR card unchanged                  |        |

## 5. Registration in campaigns and eligibility (ADMIN)

| ID   | Steps                                                   | Expected                                                 | Result |
| ---- | ------------------------------------------------------- | -------------------------------------------------------- | ------ |
| E-01 | Campaign → Register beneficiary → search → Register     | Success; person listed as Pending; Registered total +1   |        |
| E-02 | Register the same person again                          | Yellow “already registered in this campaign”             |        |
| E-03 | Mark eligible                                           | Badge Eligible; Eligible total +1                        |        |
| E-04 | Mark not eligible                                       | Badge Not eligible; totals update                        |        |
| E-05 | Switch tabs Registered / Eligible / Served / Not served | Each list matches the totals; empty lists show a message |        |
| E-06 | Profile of that person                                  | Campaign registration with the same status               |        |

## 6. QR verification and receipts (VOLUNTEER, also works for ADMIN)

Prepare one person per state in one campaign: Eligible, Pending,
Not eligible, and one person not registered in it.

| ID   | Steps                                                   | Expected                                                 | Result |
| ---- | ------------------------------------------------------- | -------------------------------------------------------- | ------ |
| S-01 | Open Scan QR                                            | Campaign picker; choosing one shows the camera           |        |
| S-02 | Reload the page                                         | Same campaign still selected                             |        |
| S-03 | Scan the Eligible person's card with the camera         | Green “Eligible — hand over aid” with name and reference |        |
| S-04 | Confirm aid collected                                   | Green “Aid recorded ✓” with the time                     |        |
| S-05 | Scan next person → scan the same card again             | Red “Already served” with the time — no second receipt   |        |
| S-06 | Scan the Pending person's card                          | Amber “Eligibility not decided yet”; no confirm button   |        |
| S-07 | Scan the Not eligible person's card                     | Red “Not eligible”; no confirm button                    |        |
| S-08 | Scan the card of a person not in this campaign          | Amber “Not registered in this campaign”                  |        |
| S-09 | Scan any other QR code (e.g. a website QR)              | “Not an AidLedger QR code”                               |        |
| S-10 | Block camera permission and reload                      | Clear message pointing to “Take a photo of the card”     |        |
| S-11 | Take a photo of a card                                  | Same result as scanning it live                          |        |
| S-12 | Two volunteers confirm the same eligible person at once | One gets “Aid recorded”, the other “Already served”      |        |
| S-13 | As ADMIN, open the campaign report → Served             | Person listed as served, with time and volunteer name    |        |
| S-14 | As ADMIN, open the person's profile                     | Receipt history shows the campaign, time and volunteer   |        |

## 7. Error and offline handling

| ID   | Steps                                                                                                    | Expected                                                 | Result |
| ---- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------ |
| X-01 | With a staff page open, stop the database or disconnect the network, then press a button or switch a tab | Red error message (with “Try again” for lists), no crash |        |
| X-02 | Delete the session cookie, then press any button                                                         | Sent to `/login`, then back to the same page after login |        |
| X-03 | Mobile width (≈ 380 px)                                                                                  | All staff pages usable without horizontal scrolling      |        |
