import { useCallback, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MIN_PARTICIPANTS, type GroupView, type ParticipantView } from "../../shared/types";
import { canDraw } from "../../shared/draw";
import { ChristmasCountdown } from "@/components/Countdown";
import { Button, TextButton } from "@/components/ui/button";
import { Input, Switch } from "@/components/ui/field";
import { Avatar, Card, Check, ErrorText, Notice, Pill, Rows } from "@/components/ui/layout";
import { useAction } from "@/hooks/useAction";
import { useCopy } from "@/hooks/useCopy";
import { api } from "@/lib/api";
import { forgetGroup, getSaved } from "@/lib/storage";
import { navigate } from "@/lib/navigate";
import { cn } from "@/lib/utils";

interface Props {
  group: GroupView;
  apply: (g: GroupView) => void;
}

const expand = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.2 },
} as const;

// Spelled out in full so Tailwind can see the class names.
const ORDER = {
  1: "order-1 lg:order-none",
  2: "order-2 lg:order-none",
  3: "order-3 lg:order-none",
  4: "order-4 lg:order-none",
  5: "order-5 lg:order-none",
  6: "order-6 lg:order-none",
  7: "order-7 lg:order-none",
  8: "order-8 lg:order-none",
} as const;

/**
 * Organiser view. On phones it's one column in setup order; on large screens it splits into
 * actions (you, share, draw) on the left and setup on the right. The column wrappers are
 * `display: contents` on phones so `order` can interleave their cards.
 */
export function OrganiserSections({ group, apply, you }: Props & { you: ReactNode }) {
  const open = group.status === "open";
  const at = (n: keyof typeof ORDER) => ORDER[n];
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        <div className={cn(at(1), "empty:hidden")}>{you}</div>
        <div className={cn(at(2), "mt-4 flex items-center gap-3 lg:hidden")} role="separator">
          <span className="eyebrow">Organiser</span>
          <span className="h-px flex-1 bg-rule" />
          <span className="eyebrow">Only you see this</span>
        </div>
        <InviteSection group={group} className={at(open ? 3 : 4)} />
        {open && <DrawSection group={group} apply={apply} className={at(6)} />}
        <ChristmasCountdown className={at(8)} />
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        {open ? (
          <>
            <PeopleSection group={group} apply={apply} className={at(4)} />
            {group.participants.length >= 2 && <RestrictionsSection group={group} apply={apply} className={at(5)} />}
          </>
        ) : (
          <DrawnSection group={group} apply={apply} className={at(3)} />
        )}
        <DeleteSection group={group} className={at(7)} />
      </div>
    </div>
  );
}

const personalUrl = (groupId: string, invite: string) => `${location.origin}/g/${groupId}#join=${invite}`;

/**
 * Copies someone's one-time link. Reuses the unused one if there is one; `fresh` always makes a new
 * one (for someone who lost access), which stops any older unused link working.
 */
function useInviteCopy(group: GroupView) {
  const { copied, copy } = useCopy();
  const [error, setError] = useState<string | null>(null);
  const copyFor = (p: ParticipantView, fresh = false) => {
    setError(null);
    const text =
      p.invite && !fresh
        ? personalUrl(group.id, p.invite)
        : api.newInvite(group.id, p.id).then((r) => personalUrl(group.id, r.invite));
    copy(p.id, text).catch(() => setError(`Couldn't copy ${p.name}'s link. Try again.`));
  };
  return { copied, copyFor, error };
}

function InviteSection({ group, className }: { group: GroupView; className?: string }) {
  const [showAdmin, setShowAdmin] = useState(false);
  const { copied, copy } = useCopy();
  const inviteUrl = `${location.origin}/g/${group.id}`;
  const adminUrl = `${inviteUrl}#admin=${getSaved(group.id)?.adminToken ?? ""}`;
  const canShare = typeof navigator.share === "function";

  return (
    <Card className={className}
      title="Share the link"
      description={group.status === "open" ? "Everyone opens it and taps their name." : "Still works for anyone yet to look."}
    >
      <div className="flex gap-2">
        <Input readOnly value={inviteUrl} onFocus={(e) => e.target.select()} aria-label="Invite link" className="font-mono text-xs text-ink-2" />
        <Button variant={canShare ? "outline" : "accent"} onClick={() => copy("invite", inviteUrl)}>
          {copied === "invite" ? "Copied" : "Copy"}
        </Button>
      </div>
      {canShare && (
        <Button
          variant="accent"
          size="lg"
          className="mt-2 w-full"
          onClick={() => navigator.share({ title: group.name, text: `Join our Secret Santa: ${group.name}`, url: inviteUrl }).catch(() => {})}
        >
          Share invite
        </Button>
      )}

      <button
        type="button"
        className="mt-3 cursor-pointer text-[0.8125rem] text-muted transition-colors hover:text-ink"
        onClick={() => setShowAdmin((v) => !v)}
        aria-expanded={showAdmin}
      >
        {showAdmin ? "Hide organiser link" : "Manage from another device"}
      </button>
      <AnimatePresence initial={false}>
        {showAdmin && (
          <motion.div {...expand} className="overflow-hidden">
            <Notice>
              <p className="text-[0.8125rem] text-ink-2">Opens these controls on another device. Keep it to yourself.</p>
              <Button variant="outline" className="mt-2.5" onClick={() => copy("admin", adminUrl)}>
                {copied === "admin" ? "Copied" : "Copy organiser link"}
              </Button>
            </Notice>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function PeopleSection({ group, apply, className }: Props & { className?: string }) {
  const [name, setName] = useState("");
  const joined = group.participants.filter((p) => p.joined).length;

  const add = useAction(
    useCallback(async () => {
      apply(await api.addParticipant(group.id, name));
      setName("");
    }, [group.id, name, apply]),
  );
  const remove = useAction(
    useCallback(async (pid: string) => apply(await api.removeParticipant(group.id, pid)), [group.id, apply]),
  );
  const release = useAction(
    useCallback(async (pid: string) => apply(await api.release(group.id, pid)), [group.id, apply]),
  );
  const invite = useInviteCopy(group);

  return (
    <Card className={className}
      title="People"
      description="Add everyone. Send each their own link, or share the group link."
      aside={group.participants.length > 0 && <Pill>{`${joined}/${group.participants.length} joined`}</Pill>}
      flush
    >
      <form
        className="flex gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) add.run();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a name" aria-label="Name" maxLength={40} />
        <Button type="submit" variant="primary" loading={add.pending} disabled={!name.trim()}>
          Add
        </Button>
      </form>
      {(add.error ?? remove.error ?? release.error ?? invite.error) && (
        <div className="-mt-1 px-4 pb-3">
          <ErrorText>{add.error ?? remove.error ?? release.error ?? invite.error}</ErrorText>
        </div>
      )}

      {group.participants.length > 0 && (
        <Rows className="border-t border-rule">
          <AnimatePresence initial={false}>
            {group.participants.map((p) => {
              const isMe = p.id === group.me?.id;
              return (
                <motion.li key={p.id} layout {...expand} className="overflow-hidden">
                  <div className="flex h-12 items-center gap-3 px-4 text-sm">
                    <Avatar name={p.name} active={isMe} />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {p.name}
                      {isMe && <span className="ml-1.5 font-normal text-muted">you</span>}
                    </span>
                    {p.joined ? <Pill tone="green">Joined</Pill> : <Pill>Waiting</Pill>}
                    <span className="flex">
                      {p.joined
                        ? !isMe && (
                            <TextButton onClick={() => release.run(p.id)} title="Let them pick their name again">
                              Free up
                            </TextButton>
                          )
                        : (
                            <TextButton onClick={() => invite.copyFor(p)} title={`A link only ${p.name} should open`}>
                              {invite.copied === p.id ? "Copied" : "Copy link"}
                            </TextButton>
                          )}
                      <TextButton tone="danger" onClick={() => remove.run(p.id)} aria-label={`Remove ${p.name}`}>
                        Remove
                      </TextButton>
                    </span>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </Rows>
      )}
    </Card>
  );
}

function RestrictionsSection({ group, apply, className }: Props & { className?: string }) {
  const [mutual, setMutual] = useState(true);
  const exclusions = group.exclusions ?? [];
  const isExcluded = (giver: string, receiver: string) => exclusions.some(([g, r]) => g === giver && r === receiver);
  const feasible = canDraw(
    group.participants.map((p) => p.id),
    exclusions,
  );

  const toggle = useAction(
    useCallback(
      async (giver: string, receiver: string, excluded: boolean) =>
        apply(await api.setExclusion(group.id, { giver, receiver, excluded, mutual })),
      [group.id, mutual, apply],
    ),
  );

  return (
    <Card className={className}
      title="Who can't get whom?"
      description="Tap a name to rule it out."
      aside={exclusions.length > 0 && <Pill tone="red">{exclusions.length} set</Pill>}
      flush
    >
      <div className="px-4 py-3">
        <Switch checked={mutual} onChange={setMutual}>
          Apply both ways
        </Switch>
      </div>

      <Rows className="border-t border-rule">
        {group.participants.map((giver) => (
          <li key={giver.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[8rem_1fr] sm:items-center">
            <p className="text-sm">
              <span className="font-medium">{giver.name}</span> <span className="text-muted">can't get</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.participants
                .filter((r) => r.id !== giver.id)
                .map((receiver) => {
                  const excluded = isExcluded(giver.id, receiver.id);
                  return (
                    <button
                      key={receiver.id}
                      type="button"
                      aria-pressed={excluded}
                      disabled={toggle.pending}
                      onClick={() => toggle.run(giver.id, receiver.id, !excluded)}
                      className={cn(
                        "h-7 cursor-pointer rounded-md border px-2 text-xs font-medium transition-colors disabled:cursor-wait",
                        excluded
                          ? "border-red bg-red text-on-red"
                          : "border-rule-strong bg-card text-ink-2 hover:border-ink-2 hover:text-ink",
                      )}
                    >
                      {receiver.name}
                    </button>
                  );
                })}
            </div>
          </li>
        ))}
      </Rows>

      {(!feasible || toggle.error) && (
        <div className="px-4 pb-4">
          {!feasible && <ErrorText>Too many restrictions. Remove some so everyone can get a match.</ErrorText>}
          <ErrorText>{toggle.error}</ErrorText>
        </div>
      )}
    </Card>
  );
}

function DrawSection({ group, apply, className }: Props & { className?: string }) {
  const [confirming, setConfirming] = useState(false);
  const draw = useAction(
    useCallback(async () => {
      apply(await api.draw(group.id));
      setConfirming(false);
    }, [group.id, apply]),
  );

  const total = group.participants.length;
  const waiting = group.participants.filter((p) => !p.joined);
  const feasible = canDraw(
    group.participants.map((p) => p.id),
    group.exclusions ?? [],
  );
  const checks = [
    { ok: total >= MIN_PARTICIPANTS, text: `At least ${MIN_PARTICIPANTS} people` },
    {
      ok: total > 0 && waiting.length === 0,
      text: total > 0 && waiting.length > 0 ? `Waiting for ${waiting.map((p) => p.name).join(", ")}` : "Everyone has joined",
    },
    { ok: total < 2 || feasible, text: total < 2 || feasible ? "Restrictions allow a valid draw" : "Restrictions make a draw impossible" },
  ];
  const ready = checks.every((c) => c.ok);

  return (
    <Card className={className} title="Draw names" description="Everyone sees their match at once. Only their own.">
      <ul className="flex flex-col gap-2">
        {checks.map((c) => (
          <li key={c.text} className={cn("flex items-center gap-2.5 text-sm", c.ok ? "text-ink" : "text-muted")}>
            <Check on={c.ok} />
            {c.text}
          </li>
        ))}
      </ul>

      <div className="mt-4">
        {!confirming ? (
          <Button variant="accent" size="lg" className="w-full" disabled={!ready} onClick={() => setConfirming(true)}>
            Draw names
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="lg" onClick={() => setConfirming(false)}>
              Not yet
            </Button>
            <Button variant="accent" size="lg" loading={draw.pending} onClick={() => draw.run()}>
              Yes, draw
            </Button>
          </div>
        )}
      </div>
      <ErrorText>{draw.error}</ErrorText>
    </Card>
  );
}

function DrawnSection({ group, apply, className }: Props & { className?: string }) {
  const [confirming, setConfirming] = useState(false);
  const reset = useAction(
    useCallback(async () => {
      apply(await api.reset(group.id));
      setConfirming(false);
    }, [group.id, apply]),
  );
  const invite = useInviteCopy(group);
  const drawnAt = group.drawnAt
    ? new Date(group.drawnAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : null;
  const opened = group.participants.filter((p) => p.opened).length;

  return (
    <Card
      className={className}
      title="Names drawn"
      description={drawnAt ? `Drawn ${drawnAt}. Shows who has looked, never who they got.` : "Shows who has looked, never who they got."}
      aside={
        <Pill tone={opened === group.participants.length ? "green" : "neutral"}>
          {opened}/{group.participants.length} opened
        </Pill>
      }
      flush
    >
      {group.checks && <Audit checks={group.checks} />}
      <Rows>
        {group.participants.map((p) => (
          <li key={p.id} className="flex h-12 items-center gap-3 px-4 text-sm">
            <Avatar name={p.name} muted={!p.joined} />
            <span className={cn("min-w-0 flex-1 truncate font-medium", !p.joined && "text-muted")}>{p.name}</span>
            {!p.joined ? (
              <Pill>Not claimed</Pill>
            ) : p.opened ? (
              <Pill tone="green" dot>
                Opened
              </Pill>
            ) : (
              <Pill>Not opened</Pill>
            )}
            <TextButton
              className="w-20 justify-end"
              onClick={() => invite.copyFor(p, p.joined)}
              title={p.joined ? `Signs ${p.name} back in. Their other devices get signed out once it's used.` : `A link only ${p.name} should open`}
            >
              {invite.copied === p.id ? "Copied" : p.joined ? "New link" : "Copy link"}
            </TextButton>
          </li>
        ))}
      </Rows>
      <p className="border-t border-rule px-4 py-2.5 text-xs text-muted">
        Lost access? Send them a new link. It works once and shows the same match.
      </p>
      {invite.error && (
        <div className="px-4 pb-3">
          <ErrorText>{invite.error}</ErrorText>
        </div>
      )}

      <div className="border-t border-rule p-3">
        {!confirming ? (
          <TextButton tone="danger" onClick={() => setConfirming(true)}>
            Undo the draw
          </TextButton>
        ) : (
          <Notice className="mt-0">
            <p className="text-[0.8125rem] text-ink-2">Cancels every match and reopens the group. Everyone gets a new match next time.</p>
            <div className="mt-2.5 flex gap-2">
              <Button variant="outline" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
              <Button variant="accent" loading={reset.pending} onClick={() => reset.run()}>
                Undo draw
              </Button>
            </div>
          </Notice>
        )}
        <ErrorText>{reset.error}</ErrorText>
      </div>
    </Card>
  );
}

/** Pass/fail audit of the draw, computed on the server. Shows the rules, never the pairings. */
function Audit({ checks }: { checks: { label: string; ok: boolean }[] }) {
  const ok = checks.every((c) => c.ok);
  return (
    <div className="border-b border-rule px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{ok ? "Draw checked" : "Problem with the draw"}</p>
        <Pill tone={ok ? "green" : "red"} dot>
          {ok ? "All good" : "Check failed"}
        </Pill>
      </div>
      <ul className="mt-2.5 flex flex-col gap-1.5">
        {checks.map((c) => (
          <li key={c.label} className={cn("flex items-center gap-2.5 text-[0.8125rem]", c.ok ? "text-ink-2" : "text-red")}>
            <Check on={c.ok} />
            {c.label}
          </li>
        ))}
      </ul>
      {!ok && <ErrorText>Undo the draw below and draw again.</ErrorText>}
      <p className="mt-2.5 text-xs text-muted">Checked without showing anyone's match, including to you.</p>
    </div>
  );
}

function DeleteSection({ group, className }: { group: GroupView; className?: string }) {
  const [confirming, setConfirming] = useState(false);
  const del = useAction(
    useCallback(async () => {
      await api.deleteGroup(group.id);
      forgetGroup(group.id);
      navigate("/");
    }, [group.id]),
  );

  return (
    <Card className={className} title="Delete group" description="Removes all names and matches for good.">
      {!confirming ? (
        <Button variant="outline" className="text-red" onClick={() => setConfirming(true)}>
          Delete group
        </Button>
      ) : (
        <Notice className="mt-0 border-red/30 bg-red-soft">
          <p className="text-[0.8125rem] text-ink-2">
            Delete <strong className="font-semibold text-ink">{group.name}</strong>? Everyone's link stops working. This
            can't be undone.
          </p>
          <div className="mt-2.5 flex gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button variant="accent" loading={del.pending} onClick={() => del.run()}>
              Delete for good
            </Button>
          </div>
        </Notice>
      )}
      <ErrorText>{del.error}</ErrorText>
    </Card>
  );
}
