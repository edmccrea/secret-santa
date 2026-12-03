import { useCallback, useState } from "react";
import { AnimatePresence } from "motion/react";
import { DrawCeremony } from "@/components/DrawCeremony";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { Card, Page, Pill, TopBar } from "@/components/ui/layout";
import { popConfetti } from "@/lib/confetti";

const NAMES = ["Ed", "Anna", "Tom", "Kate", "Grandma", "Sam"];

/** Dev-only playground for the draw build-up, reveal and confetti. Not routed in production builds. */
export function PreviewPage() {
  const [revealKey, setRevealKey] = useState(0);
  const [ceremony, setCeremony] = useState<"running" | "done" | null>(null);
  const endCeremony = useCallback(() => {
    setRevealKey((k) => k + 1);
    setCeremony("done");
  }, []);

  return (
    <Page>
      <TopBar right={<Pill>Dev</Pill>} />
      <Card title="Reveal" description="Play the draw, then tap the present.">
        <Reveal key={revealKey} name="Ed" recipient="Anna" nudge={ceremony === "done"} />
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button variant="accent" onClick={() => setCeremony("running")}>
            Play draw
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setCeremony(null);
              setRevealKey((k) => k + 1);
            }}
          >
            Reset
          </Button>
          <Button variant="outline" onClick={() => popConfetti()}>
            Confetti
          </Button>
        </div>
      </Card>
      <AnimatePresence>{ceremony === "running" && <DrawCeremony names={NAMES} hasMatch onDone={endCeremony} />}</AnimatePresence>
    </Page>
  );
}
