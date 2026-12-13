/**
 * Better Auth in the browser: sign up, sign in, sign out and the session (same origin, /api/auth).
 * The account itself (plan, usage, onboarding) comes from GET /api/me.
 */
import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "./server/auth";

export const authClient = createAuthClient({ plugins: [inferAdditionalFields<Auth>()] });

export const { signIn, signUp, signOut, useSession } = authClient;
