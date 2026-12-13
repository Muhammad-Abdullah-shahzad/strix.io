"use client";

import { useState } from "react";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiRequestError } from "@/lib/api";
import { meKey } from "@/lib/account";
import { announcePaywall } from "@/lib/paywall";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => {
    const qc: QueryClient = new QueryClient({
      mutationCache: new MutationCache({
        // Any action the plan doesn't cover (the engine answers 402) opens the upgrade popup.
        onError: (err) => void announcePaywall(err),
        // Making a video or a channel changes the plan's usage: read the account again.
        onSuccess: () => void qc.invalidateQueries({ queryKey: meKey }),
      }),
      defaultOptions: {
        queries: {
          staleTime: 10_000,
          refetchOnWindowFocus: false,
          // Don't hammer an engine that isn't running; the shell shows the offline state.
          retry: (count, err) => !(err instanceof ApiRequestError && (err.offline || err.status < 500)) && count < 2,
        },
      },
    });
    return qc;
  });
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        {children}
      </TooltipProvider>
    </QueryClientProvider>
  );
}
