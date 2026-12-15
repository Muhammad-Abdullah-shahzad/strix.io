import { Providers } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";
import { IntroModal } from "@/components/intro/intro-modal";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AppShell>
        {children}
        <IntroModal />
      </AppShell>
    </Providers>
  );
}
