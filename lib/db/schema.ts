import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/*
 * AidLedger database schema (TDD §3–4).
 *
 * Column names are snake_case in PostgreSQL; TypeScript keys are camelCase.
 * Better Auth reads the auth tables through these TypeScript keys, so the
 * auth table keys must keep Better Auth's default field names.
 */

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

const newId = () => crypto.randomUUID();

// Enums
export const roleEnum = pgEnum("role", ["ADMIN", "VOLUNTEER"]);

export const eligibilityEnum = pgEnum("eligibility", [
  "PENDING",
  "ELIGIBLE",
  "INELIGIBLE",
]);

export const auditTargetEnum = pgEnum("audit_target", [
  "BENEFICIARY",
  "CAMPAIGN",
  "ENROLLMENT",
  "RECEIPT",
]);

// Authentication tables (R1) — managed by Better Auth
export const staffUser = pgTable("staff_user", {
  id: uuid("id").primaryKey().$defaultFn(newId),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  /** Required by Better Auth's user model; unused and always null. */
  image: text("image"),
  role: roleEnum("role").notNull(),
  active: boolean("active").default(true).notNull(),
  ...timestamps,
});

export const authSession = pgTable(
  "auth_session",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => staffUser.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (table) => [
    index("auth_session_user_id_idx").on(table.userId),
    index("auth_session_expires_at_idx").on(table.expiresAt),
  ],
);

export const authAccount = pgTable(
  "auth_account",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => staffUser.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    password: text("password"),
    // OAuth columns required by Better Auth's account model. Only the
    // credential provider is allowed, so these always stay null.
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    ...timestamps,
  },
  (table) => [
    unique("auth_account_provider_account_unique").on(
      table.providerId,
      table.accountId,
    ),
    check(
      "auth_account_provider_check",
      sql`${table.providerId} = 'credential'`,
    ),
    index("auth_account_user_id_idx").on(table.userId),
  ],
);

export const authVerification = pgTable(
  "auth_verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    index("auth_verification_identifier_idx").on(table.identifier),
    index("auth_verification_expires_at_idx").on(table.expiresAt),
  ],
);

/**
 * Shared, database-backed rate-limit counters (TDD §6.3). Used by Better Auth
 * (sign-in) and by the verification API, so limits hold across serverless
 * instances.
 */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey().$defaultFn(newId),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// Domain tables (R2–R5)
export const beneficiary = pgTable(
  "beneficiary",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    reference: varchar("reference", { length: 40 }).notNull().unique(),
    qrToken: varchar("qr_token", { length: 43 }).notNull().unique(),
    ...timestamps,
  },
  (table) => [
    index("beneficiary_name_search_idx").using(
      "btree",
      sql`lower(${table.fullName}) text_pattern_ops`,
    ),
    index("beneficiary_created_at_idx").on(table.createdAt, table.id),
  ],
);

export const campaign = pgTable(
  "campaign",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    name: varchar("name", { length: 120 }).notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index("campaign_created_at_idx").on(table.createdAt, table.id)],
);

export const enrollment = pgTable(
  "enrollment",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    beneficiaryId: uuid("beneficiary_id")
      .notNull()
      .references(() => beneficiary.id, { onDelete: "restrict" }),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "restrict" }),
    eligibility: eligibilityEnum("eligibility").default("PENDING").notNull(),
    decidedBy: uuid("decided_by").references(() => staffUser.id, {
      onDelete: "restrict",
    }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    unique("enrollment_beneficiary_campaign_unique").on(
      table.beneficiaryId,
      table.campaignId,
    ),
    index("enrollment_campaign_eligibility_idx").on(
      table.campaignId,
      table.eligibility,
    ),
    index("enrollment_beneficiary_id_idx").on(table.beneficiaryId),
    check(
      "enrollment_decision_check",
      sql`(${table.eligibility} = 'PENDING' AND ${table.decidedBy} IS NULL AND ${table.decidedAt} IS NULL)
        OR (${table.eligibility} <> 'PENDING' AND ${table.decidedBy} IS NOT NULL AND ${table.decidedAt} IS NOT NULL)`,
    ),
  ],
);

export const receipt = pgTable(
  "receipt",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .unique()
      .references(() => enrollment.id, { onDelete: "restrict" }),
    recordedBy: uuid("recorded_by")
      .notNull()
      .references(() => staffUser.id, { onDelete: "restrict" }),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("receipt_recorded_by_idx").on(table.recordedBy)],
);

/** `userId` is the acting staff member (TDD `actor_id`). */
export const auditEvent = pgTable(
  "audit_event",
  {
    id: uuid("id").primaryKey().$defaultFn(newId),
    userId: uuid("user_id")
      .notNull()
      .references(() => staffUser.id, { onDelete: "restrict" }),
    action: varchar("action", { length: 40 }).notNull(),
    targetType: auditTargetEnum("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    changes: jsonb("changes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_event_target_idx").on(
      table.targetType,
      table.targetId,
      table.createdAt,
    ),
    index("audit_event_user_id_idx").on(table.userId),
  ],
);

// Relations
export const staffUserRelations = relations(staffUser, ({ many }) => ({
  accounts: many(authAccount),
  sessions: many(authSession),
  auditEvents: many(auditEvent),
}));

export const authAccountRelations = relations(authAccount, ({ one }) => ({
  user: one(staffUser, {
    fields: [authAccount.userId],
    references: [staffUser.id],
  }),
}));

export const authSessionRelations = relations(authSession, ({ one }) => ({
  user: one(staffUser, {
    fields: [authSession.userId],
    references: [staffUser.id],
  }),
}));

export const beneficiaryRelations = relations(beneficiary, ({ many }) => ({
  enrollments: many(enrollment),
}));

export const campaignRelations = relations(campaign, ({ many }) => ({
  enrollments: many(enrollment),
}));

export const enrollmentRelations = relations(enrollment, ({ one }) => ({
  beneficiary: one(beneficiary, {
    fields: [enrollment.beneficiaryId],
    references: [beneficiary.id],
  }),
  campaign: one(campaign, {
    fields: [enrollment.campaignId],
    references: [campaign.id],
  }),
  decider: one(staffUser, {
    fields: [enrollment.decidedBy],
    references: [staffUser.id],
  }),
  receipt: one(receipt),
}));

export const receiptRelations = relations(receipt, ({ one }) => ({
  enrollment: one(enrollment, {
    fields: [receipt.enrollmentId],
    references: [enrollment.id],
  }),
  recorder: one(staffUser, {
    fields: [receipt.recordedBy],
    references: [staffUser.id],
  }),
}));

export const auditEventRelations = relations(auditEvent, ({ one }) => ({
  user: one(staffUser, {
    fields: [auditEvent.userId],
    references: [staffUser.id],
  }),
}));

export type Role = (typeof roleEnum.enumValues)[number];
export type Eligibility = (typeof eligibilityEnum.enumValues)[number];
export type AuditTarget = (typeof auditTargetEnum.enumValues)[number];
