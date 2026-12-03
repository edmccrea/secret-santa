import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Snow, Tree } from "@/components/Ornaments";

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Time left until midnight at the start of the next 25 December, or null on Christmas Day. */
function untilChristmas(now: Date) {
  const year = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  const target = new Date(year, 11, 25);
  if (now.getMonth() === 11 && now.getDate() === 25) return null;
  const s = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}

/** A single digit that rolls up when it changes. */
function Digit({ value }: { value: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          className="absolute inset-0 text-center"
          initial={reduceMotion ? { opacity: 0 } : { y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Unit({ value, label, pad = 2 }: { value: number; label: string; pad?: number }) {
  const digits = String(value).padStart(pad, "0").split("");
  return (
    <div className="flex flex-col items-center">
      <span className="flex text-4xl leading-none font-semibold tracking-[-0.02em] tabular-nums">
        {digits.map((d, i) => (
          <Digit key={digits.length - i} value={d} />
        ))}
      </span>
      <span className="eyebrow mt-2">{label}</span>
    </div>
  );
}

/** Hero card: a lit tree with snow falling inside the card, and a live countdown to Christmas. */
export function ChristmasCountdown({ className }: { className?: string }) {
  const left = untilChristmas(useNow());

  return (
    <div className={className}>
      <div className="relative isolate overflow-hidden rounded-xl border border-rule bg-card shadow-card">
        {/* Warm glow behind the tree. */}
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(60% 50% at 50% 34%, color-mix(in srgb, var(--gold) 16%, transparent), transparent 70%)",
          }}
          aria-hidden
        />
        <Snow count={28} contained />

        <div className="relative flex flex-col items-center px-8 pt-12 pb-8">
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <Tree className="w-40" />
          </motion.div>

          {left ? (
            <div className="mt-9 flex items-start gap-3" role="timer" aria-label={`${left.days} days to Christmas`}>
              <Unit value={left.days} label="Days" />
              <Colon />
              <Unit value={left.hours} label="Hrs" />
              <Colon />
              <Unit value={left.minutes} label="Min" />
              <Colon />
              <Unit value={left.seconds} label="Sec" />
            </div>
          ) : (
            <p className="mt-9 text-4xl font-semibold tracking-[-0.03em]">Merry Christmas</p>
          )}
          <p className="eyebrow mt-5">{left ? "Until Christmas morning" : "25 December"}</p>
        </div>
      </div>
    </div>
  );
}

function Colon() {
  return (
    <span className="animate-pulse-dot text-3xl leading-[1.1] font-light text-muted" aria-hidden>
      :
    </span>
  );
}
