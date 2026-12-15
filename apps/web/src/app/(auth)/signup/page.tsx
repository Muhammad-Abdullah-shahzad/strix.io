import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { googleConfig } from "@/lib/server/auth";
import { param, type SearchParams } from "../search";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return (
    <AuthForm
      mode="signup"
      topic={param(sp.topic, 200)}
      plan={param(sp.plan, 20)}
      google={Boolean(googleConfig())}
      oauthError={Boolean(param(sp.error))}
    />
  );
}
