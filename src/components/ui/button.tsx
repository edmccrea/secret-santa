import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-100 select-none active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
  {
    variants: {
      variant: {
        accent: "bg-red text-on-red hover:brightness-110",
        primary: "bg-ink text-card hover:opacity-90",
        outline: "border border-rule-strong bg-card text-ink hover:bg-soft",
      },
      size: {
        md: "h-9 px-3.5 text-sm",
        lg: "h-11 px-5 text-[0.9375rem]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { loading?: boolean };

export function Button({ className, variant, size, loading, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}

/** Small secondary action for rows (remove, free up, hide…). */
export function TextButton({ className, tone, ...props }: ComponentProps<"button"> & { tone?: "danger" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-7 shrink-0 cursor-pointer items-center rounded-[7px] px-2 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50",
        tone === "danger" ? "text-muted hover:bg-red-soft hover:text-red" : "text-ink-2 hover:bg-soft hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}
