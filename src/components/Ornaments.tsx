import { useMemo, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

const TIERS = [
  { apex: [60, 22], left: [22, 70], right: [98, 70] },
  { apex: [60, 46], left: [12, 104], right: [108, 104] },
  { apex: [60, 74], left: [2, 140], right: [118, 140] },
] as const;

/** Garlands as quadratic curves: [start, control, end]. */
const GARLANDS = [
  [[36, 54], [62, 70], [86, 52]],
  [[25, 88], [64, 108], [97, 84]],
  [[14, 124], [60, 146], [108, 120]],
] as const;

const LIGHT_COLOURS = ["var(--red)", "var(--gold)", "#fff6dc"];

function onCurve([[x0, y0], [cx, cy], [x1, y1]]: (typeof GARLANDS)[number], t: number) {
  const u = 1 - t;
  return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
}

/** Lights threaded along each garland, with staggered twinkle delays. */
const LIGHTS = GARLANDS.flatMap((g, gi) => {
  const n = 3 + gi;
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = onCurve(g, (i + 0.5) / n);
    const k = gi * 5 + i;
    return { x, y, colour: LIGHT_COLOURS[k % 3], delay: `${((k * 0.37) % 2.4).toFixed(2)}s` };
  });
});

/**
 * Geometric tree: two-tone tiers for depth, gold garlands, twinkling lights and a glowing star.
 * Pass `lit={false}` for a still version.
 */
export function Tree({ className, lit = true, ...props }: ComponentProps<"svg"> & { lit?: boolean }) {
  return (
    <svg viewBox="0 0 120 164" className={cn("block overflow-visible", className)} aria-hidden {...props}>
      <ellipse cx="60" cy="158" rx="54" ry="4" className="fill-rule-strong" opacity="0.6" />
      <rect x="53" y="138" width="14" height="18" rx="1.5" fill="#7a5233" />
      {TIERS.map(({ apex, left, right }, i) => (
        <g key={i}>
          <polygon points={`${apex} ${right} ${left}`} className="fill-green" />
          {/* Right half in shade gives the flat shapes some depth. */}
          <polygon points={`${apex} ${right} ${apex[0]},${right[1]}`} fill="rgb(0 0 0 / 0.16)" />
        </g>
      ))}
      {GARLANDS.map(([a, c, b], i) => (
        <path key={i} d={`M${a} Q${c} ${b}`} fill="none" className="stroke-gold" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
      ))}
      {LIGHTS.map((l, i) => (
        <circle
          key={i}
          cx={l.x.toFixed(1)}
          cy={l.y.toFixed(1)}
          r="2.6"
          fill="currentColor"
          className={lit ? "tree-light" : undefined}
          style={{ color: l.colour, animationDelay: l.delay }}
        />
      ))}
      <g className={lit ? "tree-star" : undefined}>
        <Star cx={60} cy={16} r={14} className="fill-gold" />
      </g>
    </svg>
  );
}

/** Eight-point star, usable on its own or inside another SVG. */
export function Star({ cx = 12, cy = 12, r = 12, className }: { cx?: number; cy?: number; r?: number; className?: string }) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.45;
    return `${(cx + Math.cos(a) * d).toFixed(2)},${(cy + Math.sin(a) * d).toFixed(2)}`;
  }).join(" ");
  return <polygon points={points} className={className} />;
}

export function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("block", className)} aria-hidden>
      <Star className="fill-current" />
    </svg>
  );
}

/** Slow drifting snow behind the page. Deterministic so renders are stable. */
export function Snow({ count = 36, contained }: { count?: number; contained?: boolean }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
        const size = 3 + Math.round(r(1) * 5);
        return {
          left: `${(r(2) * 100).toFixed(2)}%`,
          width: size,
          height: size,
          animationDuration: `${14 + r(3) * 16}s`,
          animationDelay: `${-r(4) * 30}s`,
          "--drift": `${(r(5) - 0.5) * 120}px`,
        };
      }),
    [count],
  );
  return (
    <div className={cn("snow", contained && "snow-contained")} aria-hidden>
      {flakes.map((style, i) => (
        <span key={i} style={style as React.CSSProperties} />
      ))}
    </div>
  );
}
