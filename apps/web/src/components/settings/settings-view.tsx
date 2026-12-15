"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qk } from "@/lib/api";
import { PageBody, PageHeader } from "@/components/shell/page-header";
import { EngineErrorState } from "@/components/channels/engine-error";
import { DefaultsSection } from "./defaults-section";
import { HarnessSection } from "./harness-section";
import { SettingsRow, SettingsSection } from "./section";
import { SystemSection } from "./system-section";

export function SettingsView() {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: qk.settings, queryFn: api.settings });

  function retryAll() {
    void settings.refetch();
    void qc.invalidateQueries({ queryKey: qk.status });
    void qc.invalidateQueries({ queryKey: qk.harnesses(false) });
  }

  return (
    <>
      {/* One calm, narrower column (800px). The account and plan are in the sidebar. */}
      <PageHeader
        width="narrow"
        title="Settings"
        description="The AI that writes your videos, what new videos start with, and how this computer is doing."
      />
      <PageBody width="narrow">
        {/* Once loaded, keep showing the settings through a failed refresh (the engine restarting); System says it's offline. */}
        {settings.data ? (
          <>
            <HarnessSection settings={settings.data} />
            <DefaultsSection settings={settings.data} />
            <SystemSection />
          </>
        ) : settings.isError ? (
          <EngineErrorState
            className="mt-4"
            error={settings.error}
            what="your settings"
            onRetry={retryAll}
            retrying={settings.isFetching}
          />
        ) : (
          <>
            <SectionPlaceholder id="ai-loading" index={0} title="AI" rows={["", "", ""]} />
            <SectionPlaceholder
              id="defaults-loading"
              index={1}
              title="Defaults"
              rows={["Style", "Language", "Voice"]}
            />
            <SystemSection />
          </>
        )}
      </PageBody>
    </>
  );
}

function SectionPlaceholder({
  id,
  index,
  title,
  rows,
}: {
  id: string;
  index: number;
  title: string;
  rows: string[];
}) {
  return (
    <SettingsSection id={id} index={index} title={title}>
      <div role="status" aria-label={`Loading ${title.toLowerCase()}`}>
        {rows.map((label, i) => (
          <SettingsRow key={i} label={label}>
            <span className="block h-10 w-full max-w-[420px] skeleton rounded-[10px] bg-sand" />
          </SettingsRow>
        ))}
      </div>
    </SettingsSection>
  );
}
