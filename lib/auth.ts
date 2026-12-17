import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { db } from "./db";
import {
  authAccount,
  authSession,
  authVerification,
  rateLimit,
  staffUser,
} from "./db/schema";

/*
 * Staff authentication (TDD §6, PRD R1).
 *
 * - Email/password only; public sign-up is disabled. Staff accounts are
 *   provisioned by the restricted operator command (`npm run staff:create`).
 * - Opaque database sessions, fixed 8-hour lifetime, no cookie cache, so every
 *   protected request re-reads the session and the staff member's active flag.
 * - Rate-limit counters live in PostgreSQL so limits hold across instances.
 *
 * The adapter schema keys are Better Auth's default model names, and the
 * Drizzle tables use Better Auth's default field names as their TypeScript
 * keys; the SQL table/column names are defined in `lib/db/schema.ts`.
 */

const appOrigin = process.env.APP_ORIGIN ?? process.env.BETTER_AUTH_URL;

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: appOrigin ? [appOrigin] : [],

  // Account changes go through the restricted operator command only
  // (TDD §4.1 staff_user, §6.1).
  disabledPaths: [
    "/sign-up/email",
    "/update-user",
    "/change-email",
    "/delete-user",
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/verify-email",
  ],

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: staffUser,
      session: authSession,
      account: authAccount,
      verification: authVerification,
      rateLimit,
    },
  }),

  advanced: {
    database: {
      // UUIDs fit both the uuid (staff_user) and text (auth_*) id columns.
      generateId: () => crypto.randomUUID(),
    },
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        input: false,
      },
      active: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 8,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
  },

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    autoSignIn: false,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
  },

  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 15 * 60, max: 5 },
    },
  },

  databaseHooks: {
    session: {
      create: {
        // Deactivated staff cannot start a session.
        before: async (session) => {
          const [user] = await db
            .select({ active: staffUser.active })
            .from(staffUser)
            .where(eq(staffUser.id, session.userId))
            .limit(1);

          if (!user?.active) {
            throw new APIError("FORBIDDEN", {
              message: "This staff account is deactivated.",
            });
          }
        },
      },
    },
  },
});

export type AuthSession = typeof auth.$Infer.Session;
