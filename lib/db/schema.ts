
import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  timestamp,
  boolean,
  jsonb,
  unique,
  check,
} from "drizzle-orm/pg-core";

// NI-17 enums
export const roleEnum = pgEnum("role", ["ADMIN", "VOLUNTEER"]);

export const eligibilityEnum = pgEnum("eligibility", [
  "PENDING",
  "ELIGIBLE",
  "INELIGIBLE",
]);

// Authentication tables
export const staffUser = pgTable("staff_user", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  role: roleEnum("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const authAccount = pgTable(
  "auth_account",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => staffUser.id),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique("auth_account_provider_account_unique").on(
      table.providerId,
      table.accountId,
    ),
    check(
      "auth_account_provider_id_check",
      sql`${table.providerId} = 'credential'`,
    ),
  ],
);

export const authSession = pgTable("auth_session", {
  id: text("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => staffUser.id),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const authVerification = pgTable("auth_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Business tables
export const beneficiary = pgTable("beneficiary", {
  id: uuid("id").primaryKey(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  reference: varchar("reference", { length: 40 }).notNull().unique(),
  qrToken: varchar("qr_token", { length: 43 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const campaign = pgTable("campaign", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

// 4. Enrollment
export const enrollment = pgTable(
  "enrollment",
  {
    id: uuid("id").primaryKey(),

    beneficiaryId: uuid("beneficiary_id")
      .notNull()
      .references(() => beneficiary.id),

    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaign.id),

    eligibility: eligibilityEnum("eligibility")
      .default("PENDING")
      .notNull(),

    decidedBy: uuid("decided_by")
      .references(() => staffUser.id),

    decidedAt: timestamp("decided_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    }).notNull(),
  },
  (table) => [
    unique("enrollment_beneficiary_campaign_unique").on(
      table.beneficiaryId,
      table.campaignId
    ),
  ]
);

// 5. Receipt
export const receipt = pgTable("receipt", {
  id: uuid("id").primaryKey(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const enrollment = pgTable("enrollment", {
  id: uuid("id").primaryKey(),
  beneficiaryId: uuid("beneficiary_id")
    .notNull()
    .references(() => beneficiary.id),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaign.id),
  eligibility: eligibilityEnum("eligibility").default("PENDING").notNull(),
  decidedBy: uuid("decided_by").references(() => staffUser.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const receipt = pgTable("receipt", {
  id: uuid("id").primaryKey(),
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .unique()
    .references(() => enrollment.id),
  recordedBy: uuid("recorded_by")
    .notNull()
    .references(() => staffUser.id),
  recordedAt: timestamp("recorded_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const auditEvent = pgTable("audit_event", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => staffUser.id),
  action: varchar("action", { length: 40 }).notNull(),
  changes: jsonb("changes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 7. Auth Session
export const authSession = pgTable("auth_session", {
  id: text("id").primaryKey(),

  userId: uuid("user_id")
    .notNull()
    .references(() => staffUser.id),

  token: text("token").notNull().unique(),

  expiresAt: timestamp("expires_at", {
    withTimezone: true,
  }).notNull(),

  ipAddress: text("ip_address"),

  userAgent: text("user_agent"),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  }).notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  }).notNull(),
});

// 8. Auth Account
export const authAccount = pgTable(
  "auth_account",
  {
    id: text("id").primaryKey(),

    userId: uuid("user_id")
      .notNull()
      .references(() => staffUser.id),

    providerId: text("provider_id").notNull(),

    accountId: text("account_id").notNull(),

    password: text("password"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    }).notNull(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    }).notNull(),
  },
  (table) => [
    unique("auth_account_provider_account_unique").on(
      table.providerId,
      table.accountId
    ),

    check(
      "auth_account_provider_check",
      sql`${table.providerId} = 'credential'`
    ),
  ]
);

// 9. Auth Verification
export const authVerification = pgTable("auth_verification", {
  id: text("id").primaryKey(),

  identifier: text("identifier").notNull(),

  value: text("value").notNull(),

  expiresAt: timestamp("expires_at", {
    withTimezone: true,
  }).notNull(),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  }).notNull(),

  updatedAt: timestamp("updated_at", {
    withTimezone: true,
  }).notNull(),
});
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
