import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Card, Chevron, ErrorText, Page, Pill, Rows, TopBar } from "@/components/ui/layout";
import { Tree } from "@/components/Ornaments";
import { ChristmasCountdown } from "@/components/Countdown";
import { useAction } from "@/hooks/useAction";
import { api } from "@/lib/api";
import { daysToChristmas } from "@/lib/christmas";
import { navigate } from "@/lib/navigate";
import { listSaved, updateSaved } from "@/lib/storage";

const STEPS = [
  { title: "Add names", text: "Set who can't get whom." },
  { title: "Share the link", text: "Everyone taps their name." },
  { title: "Draw", text: "Each person sees only their match." },
];

export function HomePage() {
  const [name, setName] = useState(`Christmas ${new Date().getFullYear()}`);
  const saved = listSaved();
  const days = daysToChristmas();
  const countdown = days === 0 ? "It's Christmas" : `${days} ${days === 1 ? "day" : "days"} to Christmas`;

  const create = useAction(
    useCallback(async () => {
      const { id, adminToken } = await api.createGroup(name);
      updateSaved(id, { name, adminToken });
      navigate(`/g/${id}`);
    }, [name]),
  );

  return (
    <Page wide>
      <TopBar />

      <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12 lg:pt-4">
        <div>
          <header className="flex items-end justify-between gap-6 pt-4 pb-8 lg:pt-8 lg:pb-10">
            <div>
              <p className="eyebrow flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-red" aria-hidden />
                <span className="lg:hidden">{countdown}</span>
                <span className="hidden lg:inline">Christmas {new Date().getFullYear()}</span>
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] lg:text-6xl">Secret Santa</h1>
              <p className="mt-2 text-ink-2 lg:mt-4 lg:max-w-md lg:text-lg">
                Draw names together. Everyone sees only their own match.
              </p>
            </div>
            <Tree className="w-16 shrink-0 sm:w-20 lg:hidden" />
          </header>

          <div className="flex flex-col gap-4">
            <Card title="Start a group">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  create.run();
                }}
                className="flex flex-col gap-3"
              >
                <Field label="Group name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
                <Button type="submit" variant="accent" size="lg" loading={create.pending} disabled={!name.trim()}>
                  Create group
                </Button>
              </form>
              <ErrorText>{create.error}</ErrorText>
            </Card>

            {saved.length > 0 && (
              <Card title="Your groups" flush>
                <Rows>
                  {saved.map((g) => (
                    <li key={g.id}>
                      <a
                        href={`/g/${g.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/g/${g.id}`);
                        }}
                        className="flex h-12 items-center gap-3 px-4 text-sm transition-colors hover:bg-soft"
                      >
                        <span className="min-w-0 flex-1 truncate font-medium">{g.name || "Untitled"}</span>
                        <Pill tone={g.adminToken ? "red" : "neutral"}>{g.adminToken ? "Organiser" : "Joined"}</Pill>
                        <Chevron />
                      </a>
                    </li>
                  ))}
                </Rows>
              </Card>
            )}
          </div>
        </div>

        <aside className="mt-4 flex flex-col gap-4 lg:mt-8">
          <ChristmasCountdown className="hidden lg:block" />

          <Card title="How it works" flush>
            <Rows>
              {STEPS.map(({ title, text }, i) => (
                <li key={title} className="flex items-baseline gap-4 px-4 py-3">
                  <span className="font-mono text-2xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="text-[0.8125rem] text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </Rows>
          </Card>
        </aside>
      </div>
    </Page>
  );
}
