import confetti from "canvas-confetti";

/** Brand colours resolved at fire time so the burst matches light or dark mode. */
function palette(): string[] {
  const css = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const red = get("--red", "#e3241b");
  return [red, red, get("--green", "#12603c"), get("--gold", "#d9a521"), "#f7f4ee"];
}

/**
 * Celebration pop, modelled on the dashboard's million-mark celebration:
 * a cannon firing up from the bottom centre plus a burst at `at` (e.g. the revealed name).
 */
export function popConfetti(at?: { x: number; y: number }) {
  const colors = palette();
  const base = { colors, shapes: ["square", "star"] as confetti.Shape[], disableForReducedMotion: true, zIndex: 50 };

  // Cannon: tight upward spray from the bottom of the screen.
  confetti({ ...base, origin: { x: 0.5, y: 1.05 }, angle: 90, spread: 35, startVelocity: 65, particleCount: 120, gravity: 1.1, ticks: 260 });

  // Burst: all-directions pop where the eye already is.
  const origin = at ?? { x: 0.5, y: 0.45 };
  confetti({ ...base, origin, spread: 360, startVelocity: 32, particleCount: 90, scalar: 1.1, ticks: 220 });

  // A second, smaller pop a beat later keeps it lively without dragging on.
  setTimeout(() => {
    confetti({ ...base, origin: { x: origin.x + 0.15, y: origin.y - 0.05 }, spread: 360, startVelocity: 22, particleCount: 40, ticks: 180 });
    confetti({ ...base, origin: { x: origin.x - 0.15, y: origin.y + 0.03 }, spread: 360, startVelocity: 22, particleCount: 40, ticks: 180 });
  }, 280);
}

/** Viewport-relative centre of an element, in canvas-confetti's 0–1 origin space. */
export function originOf(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
}
