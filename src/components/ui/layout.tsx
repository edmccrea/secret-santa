import type { ComponentProps, ReactNode } from "react";
import { navigate } from "@/lib/navigate";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Snow, StarIcon } from "@/components/Ornaments";
import { cn } from "@/lib/utils";

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <>
      <Snow count={24} />
      <div className={cn("mx-auto max-w-xl px-4 pb-20", wide && "lg:max-w-6xl lg:px-8")}>{children}</div>
    </>
  );
}

export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-20 -mx-4 mb-6 flex h-14 lg:-mx-8 lg:px-8 items-center justify-between gap-3 border-b border-rule bg-paper/85 px-4 backdrop-blur-md">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate("/");
        }}
        className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight whitespace-nowrap"
      >
        <span className="grid size-6 place-items-center rounded-md bg-red text-on-red">
          <StarIcon className="size-3.5" />
        </span>
        Secret Santa
      </a>
      <div className="flex items-center gap-2">
        {right}
        <ThemeSwitcher />
      </div>
    </div>
  );
}

/** Bordered card. The header carries a title, an optional one-line hint and something on the right. */
export function Card({
  title,
  description,
  aside,
  flush,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  /** Let the body run edge to edge (for divided lists). */
  flush?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-rule bg-card shadow-card", className)}>
      {(title || aside) && (
        <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3 last:border-b-0">
          <div className="min-w-0">
            {title && <h2 className="text-[0.9375rem] font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-0.5 text-[0.8125rem] text-muted">{description}</p>}
          </div>
          {aside}
        </header>
      )}
      {children && <div className={cn("empty:hidden", !flush && "p-4")}>{children}</div>}
    </section>
  );
}

const CHIP_TONES = {
  neutral: "bg-soft text-ink-2",
  green: "bg-green/12 text-green",
  red: "bg-red-soft text-red",
};

/** Small mono label chip. */
export function Pill({
  tone = "neutral",
  dot,
  className,
  children,
}: {
  tone?: keyof typeof CHIP_TONES;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-md px-1.5 font-mono text-2xs tracking-[0.01em] whitespace-nowrap",
        CHIP_TONES[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/** Neutral tile with a person's initial; red when it's you or selected. */
export function Avatar({ name, active, muted }: { name: string; active?: boolean; muted?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md text-xs font-semibold",
        active ? "bg-red text-on-red" : "border border-rule bg-soft text-ink-2",
        muted && "opacity-50",
      )}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Round check: filled when done, empty ring while pending. */
export function Check({ on }: { on: boolean }) {
  return (
    <span
      className={cn("grid size-4 shrink-0 place-items-center rounded-full", on ? "bg-green text-white" : "border border-rule-strong")}
      aria-hidden
    >
      {on && (
        <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3.5 8.5 3 3 6-7" />
        </svg>
      )}
    </span>
  );
}

/** Divided list rows inside a flush card. */
export function Rows({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cn("divide-y divide-rule", className)} {...props} />;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8125rem] text-red">
      {children}
    </p>
  );
}

export function Notice({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mt-3 rounded-lg border border-rule bg-soft p-3", className)} {...props} />;
}

export function Chevron({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className ?? "size-3.5 text-muted"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}
