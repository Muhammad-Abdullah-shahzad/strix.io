"use client";

import { useState } from "react";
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
      upgrade.open("channel-limit", { from: "channels", onUpgraded: () => setCreating(`new-${Date.now().toString(36)}`) });
      return;
    }
    if (creating) {
      // Already open: bring it back into view.
      document.getElementById(`channel-${creating}-name`)?.focus({ preventScroll: true });
      document.getElementById(`channel-${creating}-slot`)?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    setCreating(`new-${Date.now().toString(36)}`);
  }

  return (
    <>
      <PageHeader
        title="Channels"
        description="Presets for the channels you make videos for. Pick one when you make a video and everything fills itself in."
        actions={
          list.length > 0 ? (
            <Button id="new-channel" variant="outline" onClick={startCreating} className="h-11 rounded-[12px] px-5 text-[15px]">
              New channel
            </Button>
          ) : null
        }
      />
      <PageBody>
        {channels.isPending ? (
          <div className="grid gap-5" role="status" aria-label="Loading channels">
            <BannerPlaceholder />
            <BannerPlaceholder />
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
                <EmptyState onCreate={startCreating} still={styleStill("cartoon-story", styles.data)} />
              </motion.div>
            ) : (
              <motion.section
                key="list"
                aria-label="Your channels"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
              >
                <ul className="grid">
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
              </motion.section>
            )}
          </AnimatePresence>
        )}
      </PageBody>
    </>
  );
}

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
      exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, x: -40, transition: { ...SOFT, opacity: { duration: 0.2 } } }}
      transition={SOFT}
      style={{ overflow: "clip", overflowClipMargin: 12 }}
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

function BannerPlaceholder() {
  return (
    <div className="rounded-[26px] bg-card px-11 py-8 shadow-card ring-1 ring-border" aria-hidden>
      <span className="block h-10 w-64 skeleton rounded-[10px] bg-sand" />
      <span className="mt-3 block h-4 w-96 max-w-full skeleton rounded-md bg-sand/70" />
      <span className="mt-8 flex gap-10">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="block h-8 w-24 skeleton rounded-md bg-sand/70" />
        ))}
      </span>
    </div>
  );
}

/** No channels yet: an empty banner that says what a channel is, and the one thing to do. */
function EmptyState({ onCreate, still }: { onCreate: () => void; still: string | null }) {
  return (
    <div className="relative isolate overflow-hidden rounded-[26px] border border-dashed border-foreground/20 bg-card px-8 py-12 shadow-card sm:px-11">
      {still && (
        <motion.img
          src={still}
          alt=""
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.16 }}
          transition={{ duration: 0.6 }}
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-[45%] object-cover object-[50%_18%] [mask-image:linear-gradient(90deg,transparent,#000_70%)]"
        />
      )}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-[70%] opacity-[.16]"
        style={{ background: "radial-gradient(55% 130% at 0% 50%, var(--orange), transparent 72%)" }}
      />
      <span
        aria-hidden
        className="absolute top-10 bottom-10 left-0 w-[3px] rounded-r-full bg-orange"
      />
      <h2 className="display text-[clamp(24px,2.4vw,30px)] leading-[1.1]">No channels yet</h2>
      <p className="mt-3 max-w-[58ch] text-[16px] text-pretty text-muted-foreground">
        A channel is a preset for a series you make often, like Tiny History or Night Owl Facts. It remembers the
        niche, audience, tone, language, voice, style and brand, so each new video starts filled in.
      </p>
      <Button id="create-channel" onClick={onCreate} className="mt-8 h-12 rounded-[14px] px-6 text-[15px]">
        Create a channel
      </Button>
    </div>
  );
}
