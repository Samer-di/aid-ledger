import { test } from "node:test";
import assert from "node:assert/strict";

import { createBeneficiarySchema } from "./beneficiary.ts";
import { createCampaignSchema } from "./campaign.ts";
import {
  createEnrollmentSchema,
  updateEligibilitySchema,
} from "./enrollment.ts";
import { createReceiptSchema } from "./receipt.ts";
import { createStaffSchema, loginSchema } from "./staff.ts";

const validId = "00000000-0000-4000-8000-000000000001";

test("Beneficiary: valid input", () => {
  assert.equal(
    createBeneficiarySchema.safeParse({
      fullName: "Test Beneficiary",
      reference: "REF-001",
    }).success,
    true
  );
});

test("Beneficiary: invalid name", () => {
  assert.equal(
    createBeneficiarySchema.safeParse({
      fullName: "",
      reference: "REF-001",
    }).success,
    false
  );
});

test("Beneficiary: reference too long", () => {
  assert.equal(
    createBeneficiarySchema.safeParse({
      fullName: "Test",
      reference: "A".repeat(41),
    }).success,
    false
  );
});

test("Campaign: valid input", () => {
  assert.equal(
    createCampaignSchema.safeParse({
      name: "Food Campaign",
    }).success,
    true
  );
});

test("Campaign: invalid date", () => {
  assert.equal(
    createCampaignSchema.safeParse({
      name: "Food Campaign",
      scheduledAt: "invalid-date",
    }).success,
    false
  );
});

test("Enrollment: valid IDs", () => {
  assert.equal(
    createEnrollmentSchema.safeParse({
      beneficiaryId: validId,
      campaignId: validId,
    }).success,
    true
  );
});

test("Enrollment: invalid ID", () => {
  assert.equal(
    createEnrollmentSchema.safeParse({
      beneficiaryId: "invalid",
      campaignId: validId,
    }).success,
    false
  );
});

test("Eligibility: valid status", () => {
  assert.equal(
    updateEligibilitySchema.safeParse({
      eligibility: "ELIGIBLE",
    }).success,
    true
  );
});

test("Eligibility: invalid status", () => {
  assert.equal(
    updateEligibilitySchema.safeParse({
      eligibility: "UNKNOWN",
    }).success,
    false
  );
});

test("Receipt: valid enrollment ID", () => {
  assert.equal(
    createReceiptSchema.safeParse({
      enrollmentId: validId,
    }).success,
    true
  );
});

test("Receipt: invalid enrollment ID", () => {
  assert.equal(
    createReceiptSchema.safeParse({
      enrollmentId: "123",
    }).success,
    false
  );
});

test("Staff: valid input", () => {
  assert.equal(
    createStaffSchema.safeParse({
      name: "Test Staff",
      email: "staff@example.com",
      role: "VOLUNTEER",
    }).success,
    true
  );
});

test("Staff: invalid role", () => {
  assert.equal(
    createStaffSchema.safeParse({
      name: "Test Staff",
      email: "staff@example.com",
      role: "MANAGER",
    }).success,
    false
  );
});

test("Login: invalid email", () => {
  assert.equal(
    loginSchema.safeParse({
      email: "invalid-email",
      password: "TestPassword",
    }).success,
    false
  );
});

test("Login: empty password", () => {
  assert.equal(
    loginSchema.safeParse({
      email: "staff@example.com",
      password: "",
    }).success,
    false
  );
});