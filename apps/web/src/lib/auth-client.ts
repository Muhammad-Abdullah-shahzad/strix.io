/**
 * Better Auth in the browser: sign up, sign in, sign out and the session (same origin, /api/auth).
 * The account itself (plan, usage, onboarding) comes from GET /api/me.
 */
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "./server/auth";
import { withBase } from "@/lib/base-path";

export const authClient = createAuthClient({
  basePath: withBase("/api/auth"),
  plugins: [inferAdditionalFields<Auth>()],
});

export const { signIn, signUp, signOut, useSession } = authClient;
