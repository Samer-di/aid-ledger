
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import type { BetterAuthOptions } from "better-auth";
import { db } from "./db";
import {
  staffUser,
  authSession,
  authAccount,
  authVerification,
} from "./db/schema";

const authSchema = {
  user: staffUser,
  session: authSession,
  account: authAccount,
  verification: authVerification,
};

const baseDrizzleAdapter = drizzleAdapter(db, {
  provider: "pg",
  schema: authSchema,
});

const databaseAdapter = (options: BetterAuthOptions) => {
  const adapter = baseDrizzleAdapter(options);

  return {
    ...adapter,
    create: async (data: Parameters<typeof adapter.create>[0]) => {
if (data.model === "staff_user") {
        const { image, ...userData } = data.data;
        return adapter.create({
          ...data,
          data: userData,
        });
      }

      return adapter.create(data);
    },
  };
};

export const auth = betterAuth({
  database: databaseAdapter,

  advanced: {
    database: {
      generateId: "uuid",
    },
  },

  user: {
    modelName: "staff_user",
    fields: {
      emailVerified: "email_verified",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "VOLUNTEER",
        input: false,
      },
    },
  },

  session: {
    modelName: "auth_session",
    fields: {
      userId: "user_id",
      expiresAt: "expires_at",
      ipAddress: "ip_address",
      userAgent: "user_agent",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 5,
  },

  account: {
    modelName: "auth_account",
    fields: {
      userId: "user_id",
      accountId: "account_id",
      providerId: "provider_id",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },

  verification: {
    modelName: "auth_verification",
    fields: {
      createdAt: "created_at",
      updatedAt: "updated_at",
      expiresAt: "expires_at",
    },
  },

  emailAndPassword: {
    enabled: true,
  },
});
