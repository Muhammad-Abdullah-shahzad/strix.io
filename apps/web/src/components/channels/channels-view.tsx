"use client";

import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api, qk } from "@/lib/api";
import { channelsFull, useMe } from "@/lib/account";
import { PageBody, PageHeader } from "@/components/shell/page-header";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { Button } from "@/components/ui/button";
import { EASE, SOFT } from "@/components/settings/feedback";
import { ChannelSlot } from "./channel-slot";
import { styleStill } from "./style-picker";
import { EngineErrorState } from "./engine-error";
import { YouTubeAccounts } from "./youtube-accounts";

/** Focus the page's create button ("New channel", or "Create a channel" when the list is empty) once a row has gone. */
function focusCreateButton(delay: number) {
  setTimeout(() => {
    (document.getElementById("new-channel") ?? document.getElementById("create-channel"))?.focus({
      preventScroll: true,
    });
  }, delay);
}

export function ChannelsView() {
  const channels = useQuery({ queryKey: qk.channels, queryFn: api.channels });
  const styles = useQuery({ queryKey: qk.styles, queryFn: api.styles, staleTime: 5 * 60_000 });
  const voices = useQuery({ queryKey: qk.voices, queryFn: api.voices, staleTime: 5 * 60_000 });
  // Warm the defaults a new channel starts from.
  useQuery({ queryKey: qk.settings, queryFn: api.settings });
  const me = useMe();
  const upgrade = useUpgrade();

  // The key of the open "new channel" slot, if any.
  const [creating, setCreating] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  // A created channel keeps its slot's key, so the open form settles into its banner instead of being replaced.
  const [aliases, setAliases] = useState<Record<string, string>>({});

  const list = channels.data ?? [];
  // Once the created channel is in the list, its row carries on under the same key and the "new" slot closes.
  // (Set during render so both happen in one commit; the slot must not come back if that channel is deleted.)
  const landed = createdId !== null && list.some((c) => c.id === createdId);
  if (creating !== null && landed) {
    setCreating(null);
    setCreatedId(null);
  }
  const showCreateSlot = creating !== null && !landed;
  const empty = !!channels.data && list.length === 0 && creating === null;

  function startCreating() {
    // Free includes one channel: ask before the form opens, not after it's filled in.
    if (!creating && channelsFull(me.data?.usage)) {
      upgrade.open("channel-limit", {
        from: "channels",
        onUpgraded: () => setCreating(`new-${Date.now().toString(36)}`),
      });
      return;
    }
    if (creating) {
      // Already open: bring it back into view.
      document.getElementById(`channel-${creating}-name`)?.focus({ preventScroll: true });
      document
        .getElementById(`channel-${creating}-slot`)
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    setCreating(`new-${Date.now().toString(36)}`);
  }

  return (
    <>
      <PageHeader
        title="Channels"
        description="The YouTube channels Strix posts to, and the presets every new video starts from."
        actions={
          list.length > 0 ? (
            <Button
              id="new-channel"
              onClick={startCreating}
              className="h-11 rounded-full px-5 text-[14.5px] font-semibold"
            >
              New preset
            </Button>
          ) : null
        }
      />
      <PageBody>
        <Suspense fallback={null}>
          <YouTubeAccounts />
        </Suspense>

        <section aria-labelledby="presets-heading" className="mt-12 pb-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <div className="min-w-0">
              <h2 id="presets-heading" className="text-[18px] leading-tight font-semibold text-foreground">
                Channel presets
                {list.length > 0 && (
                  <span className="ml-2 text-[14px] font-medium text-muted-foreground tabular-nums">
                    {list.length}
                  </span>
                )}
              </h2>
              <p className="mt-1 max-w-[70ch] text-[14px] text-pretty text-muted-foreground">
                Each preset remembers a channel&apos;s niche, voice, look and brand. Pick it when you make a
                video and everything fills itself in.
              </p>
            </div>
          </div>

          <div className="mt-5">
            {channels.isPending ? (
              <div className="grid gap-5 lg:grid-cols-2" role="status" aria-label="Loading channel presets">
                <CardPlaceholder />
                <CardPlaceholder />
              </div>
            ) : channels.isError && !channels.data ? (
              <EngineErrorState
                error={channels.error}
                what="your channels"
                onRetry={() => void channels.refetch()}
                retrying={channels.isFetching}
              />
            ) : (
              <AnimatePresence mode="popLayout" initial={false}>
                {empty ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22, ease: EASE }}
                  >
                    <EmptyState
                      onCreate={startCreating}
                      stills={STARTER_STYLES.map((s) => styleStill(s, styles.data))}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="list"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: EASE }}
                  >
                    <ul aria-label="Your channel presets" className="grid items-start gap-x-5 lg:grid-cols-2">
                      {/* Only additions and removals animate; the first load rises in once. */}
                      <AnimatePresence initial={false}>
                        {list.map((channel, i) => (
                          <BannerItem key={aliases[channel.id] ?? channel.id} index={i}>
                            <ChannelSlot
                              channel={channel}
                              formKey={`channel-${aliases[channel.id] ?? channel.id}`}
                              styles={styles.data}
                              voices={voices.data}
                              onDeleted={() => focusCreateButton(380)}
                            />
                          </BannerItem>
                        ))}
                        {showCreateSlot && creating && (
                          <BannerItem key={creating} index={0}>
                            <ChannelSlot
                              channel={null}
                              formKey={`channel-${creating}`}
                              styles={styles.data}
                              voices={voices.data}
                              onCreated={(saved) => {
                                setAliases((a) => ({ ...a, [saved.id]: creating }));
                                setCreatedId(saved.id);
                              }}
                              onCancelCreate={() => {
                                setCreating(null);
                                focusCreateButton(60);
                              }}
                            />
                          </BannerItem>
                        )}
                      </AnimatePresence>
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </section>
      </PageBody>
    </>
  );
}

/** The looks the empty state shows, as a hint of what a preset's videos look like. */
const STARTER_STYLES = ["cartoon-story", "blocky-3d", "toon-3d"] as const;

/**
 * A row of the list. It opens to its height when added and closes to nothing when removed, so the
 * banners around it slide together. The space under it is padding inside, so that closes too.
 */
function BannerItem({ index, children }: { index: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
      exit={
        reduce
          ? { opacity: 0 }
          : { opacity: 0, height: 0, x: -40, transition: { ...SOFT, opacity: { duration: 0.2 } } }
      }
      transition={SOFT}
      style={{ overflow: "clip", overflowClipMargin: 12 }}
      // A card that opens into its form takes the whole row.
      className="lg:has-[article[data-editing=true]]:col-span-2"
    >
      <motion.div
        className="pb-5"
        // The first load: banners rise in one after another.
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index, 6) * 0.06, duration: 0.5, ease: EASE }}
      >
        {children}
      </motion.div>
    </motion.li>
  );
}

function CardPlaceholder() {
  return (
    <div className="overflow-hidden rounded-[24px] bg-card shadow-card ring-1 ring-border" aria-hidden>
      <span className="block h-24 skeleton bg-sand/80" />
      <div className="px-6 pt-10 pb-6">
        <span className="block h-6 w-48 skeleton rounded-[8px] bg-sand" />
        <span className="mt-3 block h-4 w-72 max-w-full skeleton rounded-md bg-sand/70" />
        <span className="mt-6 grid grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block h-9 skeleton rounded-md bg-sand/60" />
          ))}
        </span>
      </div>
    </div>
  );
}

/** No presets yet: what one is, three looks a channel can have, and the one thing to do. */
function EmptyState({ onCreate, stills }: { onCreate: () => void; stills: Array<string | null> }) {
  const shown = stills.filter((s): s is string => !!s);
  return (
    <div className="grid items-center gap-8 overflow-hidden rounded-[24px] border border-dashed border-ink/15 bg-card px-6 py-8 sm:px-9 md:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <h3 className="display text-[clamp(22px,2.2vw,26px)] leading-[1.15]">No presets yet</h3>
        <p className="mt-2 max-w-[56ch] text-[15px] text-pretty text-muted-foreground">
          A preset is a channel you make videos for, like Tiny History or Night Owl Facts. It remembers the
          niche, audience, tone, language, voice, style and brand, so each new video for it starts filled in.
        </p>
        <Button
          id="create-channel"
          onClick={onCreate}
          className="mt-6 h-11 rounded-full px-6 text-[14.5px] font-semibold"
        >
          Create a preset
        </Button>
      </div>
      {shown.length > 0 && (
        <div aria-hidden className="hidden items-end gap-2.5 md:flex">
          {shown.map((src, i) => (
            <motion.img
              key={src}
              src={src}
              alt=""
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.08, duration: 0.5, ease: EASE }}
              className="aspect-[9/16] w-[88px] rounded-[14px] object-cover shadow-card ring-1 ring-border"
            />
          ))}
        </div>
      )}
    </div>
  );
}
