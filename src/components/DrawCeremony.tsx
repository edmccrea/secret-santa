import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { StarIcon } from "@/components/Ornaments";
import { cn } from "@/lib/utils";

type Phase = { kind: "shuffle"; step: number } | { kind: "count"; n: number } | { kind: "ready" };

const COUNT_MS = 800;
const READY_MS = 900;

/** Shuffle delays that start fast and ease off, like a slot machine winding down (~2.4s total). */
const SHUFFLE_DELAYS = (() => {
  const out: number[] = [];
  for (let d = 55; d < 340; d *= 1.13) out.push(Math.round(d));
  return out;
})();

/**
 * Full-screen build-up played on every open screen the moment names are drawn:
 * names shuffle and slow down, a 3-2-1 countdown, then it hands over to the present.
 * Purely theatrical: the names shown are not the draw.
 */
export function DrawCeremony({
  names,
  hasMatch,
  onDone,
}: {
  names: string[];
  hasMatch: boolean;
  onDone: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduceMotion ? { kind: "count", n: 3 } : { kind: "shuffle", step: 0 });

  useEffect(() => {
    let delay: number;
    let next: () => void;
    if (phase.kind === "shuffle") {
      delay = SHUFFLE_DELAYS[phase.step];
      next = () =>
        setPhase(phase.step + 1 < SHUFFLE_DELAYS.length ? { kind: "shuffle", step: phase.step + 1 } : { kind: "count", n: 3 });
    } else if (phase.kind === "count") {
      navigator.vibrate?.(phase.n === 1 ? 60 : 25);
      delay = COUNT_MS;
      next = () => setPhase(phase.n > 1 ? { kind: "count", n: phase.n - 1 } : { kind: "ready" });
    } else {
      navigator.vibrate?.([40, 60, 80]);
      delay = READY_MS;
      next = onDone;
    }
    const t = setTimeout(next, delay);
    return () => clearTimeout(t);
  }, [phase, onDone]);

  // Step through the list with a stride so neighbours differ; never lingers on one name.
  const shuffleName = phase.kind === "shuffle" && names.length ? names[(phase.step * 7) % names.length] : "";
  const label = phase.kind === "shuffle" ? "Drawing names" : phase.kind === "count" ? "Get ready" : hasMatch ? "Your match is in" : "Names drawn";
  const swap = (ms: number) => ({ duration: Math.min(ms / 1000, 0.18), ease: "easeOut" as const });

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-paper/97 px-6 backdrop-blur-xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      role="status"
      aria-live="assertive"
    >
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <motion.span
          className="text-gold"
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: phase.kind === "shuffle" ? 1.2 : 3, repeat: Infinity, ease: "linear" }}
        >
          <StarIcon className="size-7" />
        </motion.span>
        <p className="eyebrow mt-6">{label}</p>

        <div
          className={cn(
            "relative mt-3 grid h-28 w-full place-items-center overflow-hidden",
            phase.kind === "shuffle" && "[mask-image:linear-gradient(transparent,black_30%,black_70%,transparent)]",
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {phase.kind === "shuffle" && (
              <motion.p
                key={`s${phase.step}`}
                className="truncate text-5xl font-semibold tracking-[-0.03em] text-ink-2"
                initial={{ y: 72, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -72, opacity: 0 }}
                transition={swap(SHUFFLE_DELAYS[phase.step])}
              >
                {shuffleName}
              </motion.p>
            )}
            {phase.kind === "count" && (
              <motion.p
                key={`c${phase.n}`}
                className="text-8xl font-semibold tracking-[-0.04em] text-red tabular-nums"
                initial={{ scale: 1.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.12 } }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
              >
                {phase.n}
              </motion.p>
            )}
            {phase.kind === "ready" && (
              <motion.div
                key="ready"
                initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 16 }}
              >
                <Gift />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-rule">
          <motion.div
            className="h-full rounded-full bg-red"
            initial={{ width: "0%" }}
            animate={{ width: phase.kind === "shuffle" ? "45%" : phase.kind === "count" ? `${45 + (4 - phase.n) * 18}%` : "100%" }}
            transition={{ duration: phase.kind === "shuffle" ? 2.4 : 0.6, ease: "easeOut" }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onDone}
        className="absolute bottom-8 cursor-pointer font-mono text-2xs tracking-[0.06em] text-muted uppercase transition-colors hover:text-ink"
      >
        Skip
      </button>
    </motion.div>
  );
}

function Gift() {
  return (
    <svg viewBox="0 0 64 64" className="size-24" aria-hidden>
      <rect x="6" y="22" width="52" height="38" rx="4" className="fill-red" />
      <rect x="2" y="14" width="60" height="12" rx="3" className="fill-red" />
      <rect x="28" y="14" width="8" height="46" className="fill-green" />
      <path d="M32 14c-4-10-16-12-16-4 0 5 10 5 16 4Zm0 0c4-10 16-12 16-4 0 5-10 5-16 4Z" className="fill-gold" />
    </svg>
  );
}
