import type { ClaimResponse, CreateGroupResponse, GroupView } from "../../shared/types";
import { getSaved } from "./storage";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { groupId?: string } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("content-type", "application/json");
  const saved = init.groupId ? getSaved(init.groupId) : undefined;
  if (saved?.adminToken) headers.set("x-admin-token", saved.adminToken);
  if (saved?.participantToken) headers.set("x-participant-token", saved.participantToken);

  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

const groupPath = (id: string, rest = "") => `/api/groups/${id}${rest}`;
const send = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  createGroup: (name: string) => request<CreateGroupResponse>("/api/groups", send("POST", { name })),

  getGroup: (id: string) => request<GroupView>(groupPath(id), { groupId: id }),

  addParticipant: (id: string, name: string) =>
    request<GroupView>(groupPath(id, "/participants"), { ...send("POST", { name }), groupId: id }),

  removeParticipant: (id: string, pid: string) =>
    request<GroupView>(groupPath(id, `/participants/${pid}`), { ...send("DELETE"), groupId: id }),

  claim: (id: string, pid: string) =>
    request<ClaimResponse>(groupPath(id, `/participants/${pid}/claim`), { ...send("POST"), groupId: id }),

  release: (id: string, pid: string) =>
    request<GroupView>(groupPath(id, `/participants/${pid}/release`), { ...send("POST"), groupId: id }),

  join: (id: string, token: string) => request<ClaimResponse>(groupPath(id, "/join"), { ...send("POST", { token }), groupId: id }),

  newInvite: (id: string, pid: string) =>
    request<{ invite: string }>(groupPath(id, `/participants/${pid}/invite`), { ...send("POST"), groupId: id }),

  markOpened: (id: string, pid: string) =>
    request<GroupView>(groupPath(id, `/participants/${pid}/opened`), { ...send("POST"), groupId: id }),

  setExclusion: (id: string, body: { giver: string; receiver: string; excluded: boolean; mutual: boolean }) =>
    request<GroupView>(groupPath(id, "/exclusions"), { ...send("PUT", body), groupId: id }),

  draw: (id: string) => request<GroupView>(groupPath(id, "/draw"), { ...send("POST"), groupId: id }),

  reset: (id: string) => request<GroupView>(groupPath(id, "/reset"), { ...send("POST"), groupId: id }),

  deleteGroup: (id: string) => request<{ deleted: true }>(groupPath(id), { ...send("DELETE"), groupId: id }),
};
