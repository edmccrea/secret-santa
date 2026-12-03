import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { TextButton } from "@/components/ui/button";
import { originOf, popConfetti } from "@/lib/confetti";
import { cn } from "@/lib/utils";

const UNWRAP = { duration: 0.75, ease: [0.76, 0, 0.24, 1] } as const;

/** The match sits inside a wrapped present; tapping pops the bow and pulls the paper apart. */
export function Reveal({
  name,
  recipient,
  nudge,
  onOpen,
}: {
  name: string;
  recipient: string;
  nudge?: boolean;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const nameRef = useRef<HTMLParagraphElement>(null);
  const popTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(popTimer.current), []);

  const unwrap = () => {
    setOpen(true);
    onOpen?.();
    popTimer.current = setTimeout(() => {
      if (nameRef.current) popConfetti(originOf(nameRef.current));
    }, 500);
  };

  const half = (side: -1 | 1) =>
    reduceMotion
      ? { opacity: open ? 0 : 1 }
      : { x: open ? `${side * 125}%` : "0%", rotate: open ? side * 4 : 0 };

  return (
    <motion.div
      className="relative isolate min-h-[22rem] overflow-hidden rounded-lg bg-soft"
      initial={nudge && !reduceMotion ? { scale: 0.94, opacity: 0 } : false}
      animate={
        nudge && !open && !reduceMotion
          ? { scale: [1, 1.025, 1.025, 1.015, 1.015, 1], rotate: [0, -1.5, 1.5, -1, 1, 0], opacity: 1 }
          : { scale: 1, rotate: 0, opacity: 1 }
      }
      transition={nudge && !open ? { duration: 0.7, delay: 0.3, repeat: 3, repeatDelay: 1.4 } : { duration: 0.3 }}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-between p-6 text-center" aria-hidden={!open}>
        <p className="eyebrow">{name}, you're buying for</p>
        <motion.p
          ref={nameRef}
          className="text-reveal max-w-full font-semibold break-words hyphens-auto"
          initial={false}
          animate={open ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: reduceMotion ? 0 : 24, scale: reduceMotion ? 1 : 0.92 }}
          transition={{ duration: 0.5, delay: open ? 0.4 : 0 }}
        >
          {recipient}
          <span className="text-red">.</span>
        </motion.p>
        <div className="flex flex-col items-center gap-3 text-sm">
          <span className="eyebrow">Keep it secret</span>
          <TextButton className="border border-rule-strong bg-card" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            Wrap it back up
          </TextButton>
        </div>
      </div>

      {/* Wrapping paper: two halves that slide apart, each carrying half the vertical ribbon. */}
      <motion.div
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-red"
        initial={false}
        animate={half(-1)}
        transition={UNWRAP}
        aria-hidden
      >
        <Ribbon side="left" />

      </motion.div>
      <motion.div
        className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-red"
        initial={false}
        animate={half(1)}
        transition={UNWRAP}
        aria-hidden
      >
        <Ribbon side="right" />
      </motion.div>

      <motion.div
        className="pointer-events-none absolute top-[45%] left-1/2 w-20 -translate-x-1/2 -translate-y-1/2"
        initial={false}
        animate={open ? { opacity: 0, y: reduceMotion ? 0 : -80, rotate: reduceMotion ? 0 : -25, scale: 1.2 } : { opacity: 1, y: 0, rotate: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        aria-hidden
      >
        <Bow />
      </motion.div>

      {!open && (
        <button
          type="button"
          onClick={unwrap}
          className="group absolute inset-0 cursor-pointer"
          aria-label={`Unwrap to see who you're buying for, ${name}`}
        >
          <span className="absolute inset-x-0 bottom-6 flex justify-center">
            <span className="inline-flex h-9 items-center rounded-lg bg-white px-3.5 text-sm font-medium text-[#111110] shadow-sm transition-transform group-hover:-translate-y-0.5">
              Tap to unwrap
            </span>
          </span>
          <span className="absolute top-4 left-4 font-mono text-2xs tracking-[0.06em] text-white/85 uppercase">For {name}</span>
        </button>
      )}
    </motion.div>
  );
}

function Ribbon({ side }: { side: "left" | "right" }) {
  return (
    <>
      <span className="absolute inset-x-0 top-[45%] h-4 -translate-y-1/2 bg-green" />
      <span className={cn("absolute inset-y-0 w-2 bg-green", side === "left" ? "right-0" : "left-0")} />
    </>
  );
}

function Bow() {
  return (
    <svg viewBox="0 0 120 80" className="block w-full" aria-hidden>
      <polygon points="60,40 6,8 14,72" className="fill-gold" />
      <polygon points="60,40 114,8 106,72" className="fill-gold" />
      <polygon points="54,44 36,80 48,80 60,52" className="fill-gold" />
      <polygon points="66,44 84,80 72,80 60,52" className="fill-gold" />
      <rect x="49" y="29" width="22" height="22" rx="6" className="fill-gold" />
    </svg>
  );
}
