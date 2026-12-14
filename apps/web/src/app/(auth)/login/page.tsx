import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { googleConfig } from "@/lib/server/auth";
import { param, type SearchParams } from "../search";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return (
    <AuthForm
      mode="login"
      next={param(sp.next, 2000)}
      topic={param(sp.topic, 200)}
      plan={param(sp.plan, 20)}
      google={Boolean(googleConfig())}
      oauthError={Boolean(param(sp.error))}
    />
  );
}
