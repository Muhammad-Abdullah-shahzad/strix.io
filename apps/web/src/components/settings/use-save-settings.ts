"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AppSettings, AppSettingsUpdate } from "@strix/shared";
import { api, qk } from "@/lib/api";

/**
 * PUT /api/settings. The answer replaces the cached settings at once; afterwards settings, status
 * (the sidebar shows the active harness) and the harness list are refreshed.
 */
export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: AppSettingsUpdate) => api.updateSettings(patch),
    onSuccess: (settings) => {
      qc.setQueryData<AppSettings>(qk.settings, settings);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.settings });
      void qc.invalidateQueries({ queryKey: qk.status });
      void qc.invalidateQueries({ queryKey: qk.harnesses(false) });
      // The login check is never re-run on its own (it costs a tiny prompt); this only marks it stale.
      void qc.invalidateQueries({ queryKey: qk.harnesses(true) });
    },
  });
}
