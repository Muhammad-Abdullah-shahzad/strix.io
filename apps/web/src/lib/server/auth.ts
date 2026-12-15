/**
 * Accounts (docs/decisions/phase-5.md §2): Better Auth on Strix's own SQLite database, telemetry off.
 * Email and password always; Google only when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 * The secret is BETTER_AUTH_SECRET, else generated once into .strix/auth.secret. Server code only.
 *
 * Better Auth's user is SPEC's `users` row (packages/db/src/schema.ts); its sessions, sign-in methods and
 * verification tokens have their own tables. The first real account adopts the library made before
 * accounts existed; @strix.test accounts (builders' tests) never do.
 */
import { withBase } from "@/lib/base-path";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import {
  accounts,
  adoptLocalLibrary,
  AUTH_SECRET_FILE,
  ensureUserProject,
  readOrCreateSecret,
  recordEvent,
  sessions,
  users,
  verifications,
  type DB,
} from "@strix/db";
import { WEB_PORT } from "@strix/shared";
import { getDb, repoRoot } from "./db";

/** Google sign-in, when the owner has set it up (they create the OAuth client; Strix never does). */
export function googleConfig(): { clientId: string; clientSecret: string } | null {
  repoRoot(); // the repo's .env, where the owner puts them
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** A sign-up via the email form or an OAuth callback. */
const methodOf = (path: string | undefined) =>
  path?.startsWith("/callback/") ? path.slice("/callback/".length) : "email";

function createAuth(db: DB) {
  const google = googleConfig();
  return betterAuth({
    appName: "Strix",
    // Hosted under a path (/strix), the auth routes are too.
    basePath: withBase("/api/auth"),
    secret: readOrCreateSecret(repoRoot(), AUTH_SECRET_FILE, process.env.BETTER_AUTH_SECRET),
    // Strix runs on this computer: any local host name on any port (BETTER_AUTH_URL pins one when hosted).
    baseURL: process.env.BETTER_AUTH_URL?.trim() || {
      allowedHosts: ["localhost:*", "127.0.0.1:*", "[::1]:*"],
      protocol: "http",
      fallback: `http://localhost:${WEB_PORT}`,
    },
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    telemetry: { enabled: false },
    emailAndPassword: { enabled: true, autoSignIn: true, minPasswordLength: 8, maxPasswordLength: 128 },
    ...(google
      ? { socialProviders: { google: { clientId: google.clientId, clientSecret: google.clientSecret } } }
      : {}),
    user: {
      additionalFields: {
        // New accounts start onboarding at its first step; only the server moves it (PATCH /api/me/onboarding).
        onboardingStep: { type: "string", required: false, defaultValue: "welcome", input: false },
      },
    },
    advanced: { cookiePrefix: "strix" },
    databaseHooks: {
      user: {
        create: {
          after: async (user, ctx) => {
            try {
              await ensureUserProject(db, user.id);
              const owner = await adoptLocalLibrary(db, user);
              await recordEvent(db, user.id, "signup", {
                method: methodOf(ctx?.path),
                ...(owner ? { owner: true } : {}),
              });
            } catch (e) {
              console.error(`Setting up the new account failed: ${(e as Error).message.split("\n")[0]}`);
            }
          },
        },
      },
    },
    hooks: {
      after: createAuthMiddleware(async (ctx) => {
        const session = ctx.context.newSession;
        if (!session) return;
        if (ctx.path === "/sign-in/email")
          return recordEvent(db, session.user.id, "login", { method: "email" });
        // An OAuth callback signs in an existing account, or signs up a new one (already a "signup").
        if (
          ctx.path.startsWith("/callback/") &&
          Date.now() - new Date(session.user.createdAt).getTime() > 60_000
        ) {
          return recordEvent(db, session.user.id, "login", { method: methodOf(ctx.path) });
        }
      }),
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

const g = globalThis as typeof globalThis & { __strixAuth?: Promise<Auth> };

/** The Better Auth instance (created once the database is open; kept across hot reloads). */
export function getAuth(): Promise<Auth> {
  g.__strixAuth ??= getDb()
    .then(createAuth)
    .catch((e: unknown) => {
      g.__strixAuth = undefined;
      throw e;
    });
  return g.__strixAuth;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

/** The signed-in user of a request, or null. */
export async function sessionUser(headers: Headers): Promise<SessionUser | null> {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}
