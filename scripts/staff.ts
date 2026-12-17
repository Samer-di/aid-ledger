/*
 * Restricted operator command for staff accounts (TDD §6.1).
 * Public sign-up is disabled; staff are provisioned here after approval.
 * Passwords are entered interactively and never stored in files or logs.
 *
 *   npm run staff -- create          # prompts for name, email, role, password
 *   npm run staff -- reset-password  # prompts for email and new password
 *   npm run staff -- deactivate      # prompts for email; revokes sessions
 *   npm run staff -- activate        # prompts for email
 */
import { loadEnvConfig } from "@next/env";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

loadEnvConfig(process.cwd());

async function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

/** Reads a line without echoing it to the terminal. */
async function promptHidden(question: string): Promise<string> {
  if (!stdin.isTTY) {
    throw new Error("Passwords must be entered in an interactive terminal.");
  }
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");

  return new Promise((resolve, reject) => {
    let value = "";
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          reject(new Error("Cancelled."));
          return;
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else value += char;
      }
    };
    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    stdin.on("data", onData);
  });
}

async function promptNewPassword(): Promise<string> {
  const password = await promptHidden("Password (min 10 characters): ");
  if (password.length < 10) throw new Error("Password is too short.");
  const again = await promptHidden("Repeat password: ");
  if (password !== again) throw new Error("Passwords do not match.");
  return password;
}

async function main() {
  const command = process.argv[2];
  const { z } = await import("zod");
  const { and, eq } = await import("drizzle-orm");
  const { auth } = await import("@/lib/auth");
  const { db, pool } = await import("@/lib/db");
  const { authAccount, authSession, staffUser } =
    await import("@/lib/db/schema");
  const { createStaffSchema } = await import("@/lib/validations");

  const ctx = await auth.$context;

  async function findUser(email: string) {
    const [user] = await db
      .select({ id: staffUser.id, active: staffUser.active })
      .from(staffUser)
      .where(eq(staffUser.email, email.toLowerCase()))
      .limit(1);
    if (!user) throw new Error("No staff account has that email.");
    return user;
  }

  try {
    switch (command) {
      case "create": {
        const input = createStaffSchema.parse({
          name: await prompt("Name: "),
          email: (await prompt("Email: ")).toLowerCase(),
          role: (await prompt("Role (ADMIN or VOLUNTEER): ")).toUpperCase(),
        });
        const password = await promptNewPassword();

        const user = await ctx.internalAdapter.createUser(
          {
            name: input.name,
            email: input.email,
            emailVerified: false,
            role: input.role,
            active: true,
          },
          { method: "admin" },
        );
        await ctx.internalAdapter.linkAccount({
          userId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: await ctx.password.hash(password),
        });
        console.log(`Created ${input.role} account.`);
        break;
      }

      case "reset-password": {
        const email = z.email().parse(await prompt("Email: "));
        const user = await findUser(email);
        const password = await promptNewPassword();
        await db.transaction(async (tx) => {
          await tx
            .update(authAccount)
            .set({ password: await ctx.password.hash(password) })
            .where(
              and(
                eq(authAccount.userId, user.id),
                eq(authAccount.providerId, "credential"),
              ),
            );
          await tx.delete(authSession).where(eq(authSession.userId, user.id));
        });
        console.log("Password reset; existing sessions revoked.");
        break;
      }

      case "deactivate":
      case "activate": {
        const email = z.email().parse(await prompt("Email: "));
        const user = await findUser(email);
        const active = command === "activate";
        await db.transaction(async (tx) => {
          await tx
            .update(staffUser)
            .set({ active })
            .where(eq(staffUser.id, user.id));
          if (!active) {
            await tx.delete(authSession).where(eq(authSession.userId, user.id));
          }
        });
        console.log(
          active
            ? "Account activated."
            : "Account deactivated; sessions revoked.",
        );
        break;
      }

      default:
        console.error(
          "Usage: npm run staff -- <create|reset-password|deactivate|activate>",
        );
        process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Command failed.");
  process.exit(1);
});
