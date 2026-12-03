import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { GroupStatus } from "../../shared/types";
import { ChristmasCountdown } from "@/components/Countdown";
import { DrawCeremony } from "@/components/DrawCeremony";
import { YouSection } from "@/components/YouSection";
import { OrganiserSections } from "@/components/OrganiserSections";
import { Notice, Page, Pill, TopBar } from "@/components/ui/layout";
import { useGroup, type ConnectionState } from "@/hooks/useGroup";
import { api } from "@/lib/api";
import { updateSaved } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { NotFound } from "./NotFound";

/**
 * Organiser links end in #admin=TOKEN, personal links in #me=TOKEN, and one-time links from the
 * organiser in #join=TOKEN. Store what we can, strip the hash so it isn't shared by accident, and
 * hand back a one-time token to redeem.
 */
function consumeHash(id: string): string | null {
  const params = new URLSearchParams(location.hash.slice(1));
  const adminToken = params.get("admin");
  const participantToken = params.get("me");
  const join = params.get("join");
  if (!adminToken && !participantToken && !join) return null;
  updateSaved(id, {
    ...(adminToken ? { adminToken } : {}),
    ...(participantToken ? { participantToken } : {}),
  });
  history.replaceState(null, "", location.pathname);
  return join;
}

export function GroupPage({ id }: { id: string }) {
  const [joinToken] = useState(() => consumeHash(id));
  const { group, loadError, connection, apply, resync } = useGroup(id);

  // Redeem a one-time link from the organiser.
  const [joinError, setJoinError] = useState<string | null>(null);
  const redeemed = useRef(false);
  useEffect(() => {
    if (!joinToken || redeemed.current) return;
    redeemed.current = true;
    api.join(id, joinToken).then(
      (res) => {
        updateSaved(id, { participantToken: res.participantToken });
        apply(res.group);
        resync();
      },
      (err: unknown) => setJoinError(err instanceof Error ? err.message : "That link didn't work."),
    );
  }, [id, joinToken, apply, resync]);

  // Play the build-up only when the draw happens while this page is open (open -> drawn),
  // not when someone arrives after the fact.
  const [seenStatus, setSeenStatus] = useState<GroupStatus | null>(null);
  const [ceremony, setCeremony] = useState<"running" | "done" | null>(null);
  if (group && group.status !== seenStatus) {
    setSeenStatus(group.status);
    if (seenStatus === "open" && group.status === "drawn") setCeremony("running");
    if (group.status === "open") setCeremony(null);
  }
  const endCeremony = useCallback(() => setCeremony("done"), []);

  const groupName = group?.name;
  useEffect(() => {
    if (!groupName) return;
    document.title = `${groupName} · Secret Santa`;
    return () => {
      document.title = "Secret Santa · Draw names together";
    };
  }, [groupName]);

  if (loadError === "notfound") {
    return <NotFound message="This Secret Santa doesn't exist. Check the link you were sent." />;
  }
  if (loadError === "deleted") {
    return <NotFound title="Deleted" message="The organiser deleted this Secret Santa." />;
  }

  const joined = group?.participants.filter((p) => p.joined).length ?? 0;

  return (
    <Page wide={!!group?.isAdmin}>
      <TopBar right={group && <Connection state={connection} />} />

      {loadError && <p className="pt-6 text-center text-sm text-ink-2">{loadError}</p>}
      {!group && !loadError && <p className="eyebrow animate-pulse pt-6 text-center">Loading</p>}

      {group && (
        <>
          <header className="pb-6">
            <h1 className="text-3xl font-semibold tracking-[-0.03em] break-words lg:text-4xl">{group.name}</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {group.status === "drawn" ? (
                <Pill tone="red" dot>
                  Names drawn
                </Pill>
              ) : (
                <Pill tone="green" dot>
                  Open
                </Pill>
              )}
              <Pill>
                {joined}/{group.participants.length} joined
              </Pill>
              {group.isAdmin && <Pill className="hidden lg:inline-flex">Organiser view · only you see the tools</Pill>}
            </div>
          </header>

          {/* Re-opening your own used link is fine; only worry people who aren't signed in. */}
          {joinError && !group.me && (
            <Notice className="mt-0 mb-4 border-red/30 bg-red-soft">
              <p className="text-[0.8125rem] text-ink-2">{joinError}</p>
            </Notice>
          )}

          {group.isAdmin ? (
            <OrganiserSections
              group={group}
              apply={apply}
              you={<YouSection group={group} apply={apply} resync={resync} justDrawn={ceremony === "done"} />}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <YouSection group={group} apply={apply} resync={resync} justDrawn={ceremony === "done"} />
              <ChristmasCountdown />
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {group && ceremony === "running" && (
          <DrawCeremony names={group.participants.map((p) => p.name)} hasMatch={!!group.me} onDone={endCeremony} />
        )}
      </AnimatePresence>
    </Page>
  );
}

function Connection({ state }: { state: ConnectionState }) {
  const live = state === "live";
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-2xs text-muted uppercase" aria-live="polite">
      <span className={cn("size-1.5 rounded-full", live ? "animate-pulse-dot bg-green" : "bg-muted")} aria-hidden />
      {live ? "Live" : state === "connecting" ? "Connecting" : "Reconnecting"}
    </span>
  );
}
