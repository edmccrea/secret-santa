import type { Exclusion } from "./types";

type Allowed = (giver: string, receiver: string) => boolean;
type Random = () => number;

function shuffle<T>(items: T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function allowedFn(exclusions: Exclusion[]): Allowed {
  const blocked = new Set(exclusions.map(([g, r]) => `${g}\u0000${r}`));
  return (g, r) => g !== r && !blocked.has(`${g}\u0000${r}`);
}

/** Kuhn's augmenting-path algorithm: can every giver be matched to a distinct receiver? */
function hasPerfectMatching(givers: string[], receivers: string[], allowed: Allowed): boolean {
  if (givers.length !== receivers.length) return false;
  const matchOf = new Map<string, string>();

  const tryAssign = (giver: string, seen: Set<string>): boolean => {
    for (const r of receivers) {
      if (seen.has(r) || !allowed(giver, r)) continue;
      seen.add(r);
      const current = matchOf.get(r);
      if (current === undefined || tryAssign(current, seen)) {
        matchOf.set(r, giver);
        return true;
      }
    }
    return false;
  };

  return givers.every((g) => tryAssign(g, new Set()));
}

export function canDraw(ids: string[], exclusions: Exclusion[]): boolean {
  return ids.length >= 2 && hasPerfectMatching(ids, ids, allowedFn(exclusions));
}

/**
 * Returns a random giver -> receiver mapping that respects the exclusions,
 * or null if none exists. Each pick is only kept if the remaining people can
 * still all be matched, so it never dead-ends.
 */
export function drawNames(
  ids: string[],
  exclusions: Exclusion[],
  random: Random = Math.random,
): Record<string, string> | null {
  const allowed = allowedFn(exclusions);
  if (ids.length < 2 || !hasPerfectMatching(ids, ids, allowed)) return null;

  const givers = shuffle(ids, random);
  const remaining = new Set(ids);
  const result: Record<string, string> = {};

  givers.forEach((giver, i) => {
    const rest = givers.slice(i + 1);
    const candidates = shuffle([...remaining].filter((r) => allowed(giver, r)), random);
    for (const receiver of candidates) {
      remaining.delete(receiver);
      if (hasPerfectMatching(rest, [...remaining], allowed)) {
        result[giver] = receiver;
        return;
      }
      remaining.add(receiver);
    }
    throw new Error("unreachable: matching existed but no candidate kept it");
  });

  return result;
}

export interface DrawCheck {
  label: string;
  ok: boolean;
}

/**
 * Independently audits a finished draw. Deliberately shares no code with `drawNames`, so a bug
 * in the draw can't hide itself here. Returns pass/fail per rule; never reveals who has whom.
 */
export function verifyDraw(ids: string[], exclusions: Exclusion[], assignments: Record<string, string>): DrawCheck[] {
  const people = new Set(ids);
  const givers = Object.keys(assignments);
  const receivers = Object.values(assignments);
  const blocked = new Set(exclusions.map(([g, r]) => `${g}\u0000${r}`));

  return [
    {
      label: "Everyone is buying for someone",
      ok: givers.length === people.size && ids.every((id) => id in assignments),
    },
    {
      label: "Everyone has exactly one Secret Santa",
      ok: receivers.length === people.size && new Set(receivers).size === people.size && receivers.every((r) => people.has(r)),
    },
    { label: "Nobody got themselves", ok: givers.every((g) => assignments[g] !== g) },
    {
      label: exclusions.length ? `All ${exclusions.length} restrictions respected` : "No restrictions to check",
      ok: givers.every((g) => !blocked.has(`${g}\u0000${assignments[g]}`)),
    },
  ];
}
