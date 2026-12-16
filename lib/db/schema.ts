
import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ==========================================
// BETTER AUTH TABLES
// ==========================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").default("volunteer").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("verification_identifier_idx").on(table.identifier),
  ],
);

// ==========================================
// BETTER AUTH RELATIONS
// ==========================================

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));


// ==========================================
// AIDLEDGER BUSINESS TABLES
// ==========================================

export const beneficiary = pgTable(
  "beneficiary",
  {
    id: text("id").primaryKey(),
    beneficiaryCode: text("beneficiary_code").notNull(),
    name: text("name").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("beneficiary_code_unique").on(table.beneficiaryCode),
    index("beneficiary_name_idx").on(table.name),
  ],
);

export const campaign = pgTable(
  "campaign",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    scheduledAt: timestamp("scheduled_at").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("campaign_name_idx").on(table.name),
    index("campaign_scheduled_at_idx").on(table.scheduledAt),
  ],
);

export const campaignRegistration = pgTable(
  "campaign_registration",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => campaign.id, { onDelete: "cascade" }),
    beneficiaryId: text("beneficiary_id")
      .notNull()
      .references(() => beneficiary.id, { onDelete: "cascade" }),
    eligibilityStatus: text("eligibility_status")
      .default("pending")
      .notNull(),
    enrolledBy: text("enrolled_by")
      .notNull()
      .references(() => user.id),
    enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("campaign_beneficiary_unique").on(
      table.campaignId,
      table.beneficiaryId,
    ),
    index("registration_campaign_idx").on(table.campaignId),
    index("registration_beneficiary_idx").on(table.beneficiaryId),
  ],
);

export const qrCode = pgTable(
  "qr_code",
  {
    id: text("id").primaryKey(),
    beneficiaryId: text("beneficiary_id")
      .notNull()
      .references(() => beneficiary.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("qr_code_code_unique").on(table.code),
    uniqueIndex("qr_beneficiary_unique").on(table.beneficiaryId),
  ],
);

export const receipt = pgTable(
  "receipt",
  {
    id: text("id").primaryKey(),
    registrationId: text("registration_id")
      .notNull()
      .references(() => campaignRegistration.id, { onDelete: "cascade" }),
    volunteerId: text("volunteer_id")
      .notNull()
      .references(() => user.id),
    status: text("status").default("served").notNull(),
    confirmedAt: timestamp("confirmed_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("receipt_registration_unique").on(table.registrationId),
    index("receipt_volunteer_idx").on(table.volunteerId),
  ],
);

