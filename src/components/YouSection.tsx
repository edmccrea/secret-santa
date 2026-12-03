import { useCallback, useState } from "react";
import type { GroupView } from "../../shared/types";
import { Button, TextButton } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Avatar, Card, Check, Chevron, ErrorText, Pill, Rows } from "@/components/ui/layout";
import { Reveal } from "@/components/Reveal";
import { useAction } from "@/hooks/useAction";
import { useCopy } from "@/hooks/useCopy";
import { api } from "@/lib/api";
import { getSaved, updateSaved } from "@/lib/storage";
import { cn } from "@/lib/utils";

interface Props {
  group: GroupView;
  apply: (g: GroupView) => void;
  resync: () => void;
}

export function YouSection({ justDrawn, ...props }: Props & { justDrawn?: boolean }) {
  const { group, apply } = props;
  const { me, status } = group;
  if (!me) return <PickName {...props} />;
  if (status === "drawn" && !me.recipient) return null;

  // Tell the organiser they've looked (once). Fire and forget: the reveal shouldn't wait on it.
  const markOpened = () => {
    if (!me.opened) api.markOpened(group.id, me.id).then(apply, () => {});
  };

  return (
    <div className="flex flex-col gap-4">
      {status === "drawn" && me.recipient ? (
        <Card className="p-2">
          <Reveal name={me.name} recipient={me.recipient} nudge={justDrawn} onOpen={markOpened} />
        </Card>
      ) : (
        <Waiting {...props} />
      )}
      <PersonalLink group={group} />
    </div>
  );
}

/** A link that signs this person back in on any device, in case their browser forgets them. */
function PersonalLink({ group }: { group: GroupView }) {
  const { copied, copy } = useCopy();
  const token = getSaved(group.id)?.participantToken;
  if (!token || !group.me) return null;
  const url = `${location.origin}/g/${group.id}#me=${token}`;
  const canShare = typeof navigator.share === "function";

  return (
    <Card title="Your personal link" description="Save it to get back in on any device. It shows your match, so keep it to yourself.">
      <div className="flex gap-2">
        <Input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Your personal link" className="font-mono text-xs text-ink-2" />
        <Button variant="outline" onClick={() => copy("me", url)}>
          {copied === "me" ? "Copied" : "Copy"}
        </Button>
        {canShare && (
          <Button
            variant="outline"
            onClick={() => navigator.share({ title: `${group.name} · Secret Santa`, text: `My Secret Santa link for ${group.name}`, url }).catch(() => {})}
          >
            Save
          </Button>
        )}
      </div>
    </Card>
  );
}

function PickName({ group, apply, resync }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const claim = useAction(
    useCallback(
      async (pid: string) => {
        const res = await api.claim(group.id, pid);
        updateSaved(group.id, { participantToken: res.participantToken });
        apply(res.group);
        resync();
      },
      [group.id, apply, resync],
    ),
  );

  const drawn = group.status === "drawn";

  if (group.participants.length === 0) {
    return (
      <Card
        title="No names yet"
        description={group.isAdmin ? "Add everyone below, including you." : "This page updates by itself."}
      />
    );
  }

  if (drawn && group.participants.every((p) => p.joined)) {
    // An organiser who isn't taking part has nothing to see here; their tools are below.
    if (group.isAdmin) return null;
    return <Card title="Names drawn" description="Lost access? Open your personal link, or ask the organiser for a new one." />;
  }

  const selectedName = group.participants.find((p) => p.id === selected)?.name;

  return (
    <Card title="Who are you?" description={drawn ? "Tap your name to see your match." : "Tap your name to join."} flush>
      <Rows>
        {group.participants.map((p) => {
          const isSelected = selected === p.id;
          return (
            <li key={p.id}>
              <button
                type="button"
                disabled={p.joined}
                onClick={() => setSelected(p.id)}
                aria-pressed={isSelected}
                className={cn(
                  "flex h-13 w-full cursor-pointer items-center gap-3 px-4 text-left transition-colors",
                  isSelected ? "bg-red-soft" : "hover:bg-soft",
                  p.joined && "cursor-default hover:bg-transparent",
                )}
              >
                <Avatar name={p.name} active={isSelected} muted={p.joined} />
                <span className={cn("min-w-0 flex-1 truncate font-medium", p.joined && "text-muted")}>{p.name}</span>
                {p.joined ? <Pill tone="green">Joined</Pill> : <Chevron className={cn("size-3.5", isSelected ? "text-red" : "text-muted")} />}
              </button>
            </li>
          );
        })}
      </Rows>

      {selected && selectedName && (
        <div className="grid grid-cols-2 gap-2 border-t border-rule p-3">
          <Button variant="outline" size="lg" onClick={() => setSelected(null)}>
            Cancel
          </Button>
          <Button variant="accent" size="lg" loading={claim.pending} onClick={() => claim.run(selected)}>
            I'm {selectedName}
          </Button>
        </div>
      )}
      {claim.error && (
        <div className="px-3 pb-3">
          <ErrorText>{claim.error}</ErrorText>
        </div>
      )}
    </Card>
  );
}

function Waiting({ group, apply, resync }: Props) {
  const me = group.me!;
  const joined = group.participants.filter((p) => p.joined).length;
  const total = Math.max(group.participants.length, 1);
  const release = useAction(
    useCallback(async () => {
      const g = await api.release(group.id, me.id);
      updateSaved(group.id, { participantToken: undefined });
      apply(g);
      resync();
    }, [group.id, me.id, apply, resync]),
  );

  return (
    <Card
      title={<>You're in, {me.name}</>}
      description="Your match appears here once names are drawn."
      aside={
        <TextButton onClick={() => release.run()} disabled={release.pending}>
          Not you?
        </TextButton>
      }
      flush
    >
      {!group.isAdmin && (
        <>
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Joined</span>
              <span className="font-mono text-xs text-ink-2">
                {joined}/{group.participants.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-soft">
              <div className="h-full rounded-full bg-green transition-[width] duration-500" style={{ width: `${(joined / total) * 100}%` }} />
            </div>
          </div>
          <Rows className="border-t border-rule">
            {group.participants.map((p) => (
              <li key={p.id} className="flex h-11 items-center gap-3 px-4 text-sm">
                <Avatar name={p.name} active={p.id === me.id} muted={!p.joined} />
                <span className={cn("flex-1 font-medium", !p.joined && "text-muted")}>
                  {p.name}
                  {p.id === me.id && <span className="ml-1.5 font-normal text-muted">you</span>}
                </span>
                <Check on={p.joined} />
              </li>
            ))}
          </Rows>
        </>
      )}
      {release.error && (
        <div className="px-4 pb-4">
          <ErrorText>{release.error}</ErrorText>
        </div>
      )}
    </Card>
  );
}
