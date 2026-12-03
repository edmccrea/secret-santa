export interface SavedGroup {
  name: string;
  adminToken?: string;
  participantToken?: string;
  lastSeen: number;
}

const KEY = "secret-santa:groups";

function readAll(): Record<string, SavedGroup> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, SavedGroup>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage unavailable (private mode etc.) — tokens just won't persist
  }
}

export function getSaved(id: string): SavedGroup | undefined {
  return readAll()[id];
}

export function updateSaved(id: string, patch: Partial<SavedGroup>) {
  const all = readAll();
  const next: SavedGroup = { ...(all[id] ?? { name: "" }), ...patch, lastSeen: Date.now() };
  for (const k of ["adminToken", "participantToken"] as const) if (next[k] === undefined) delete next[k];
  all[id] = next;
  writeAll(all);
}

export function forgetGroup(id: string) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}

export function listSaved(): (SavedGroup & { id: string })[] {
  return Object.entries(readAll())
    .map(([id, g]) => ({ id, ...g }))
    .sort((a, b) => b.lastSeen - a.lastSeen);
}
