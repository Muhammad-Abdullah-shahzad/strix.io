/** Sign-up and log-in: their own frame, without the app dock (docs/decisions/phase-5.md §2). */
import { AuthFrame } from "@/components/auth/auth-frame";
import { Providers } from "@/components/providers";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AuthFrame>{children}</AuthFrame>
    </Providers>
  );
}
