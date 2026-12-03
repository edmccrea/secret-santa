export type Exclusion = [giverId: string, receiverId: string];

export type GroupStatus = "open" | "drawn";

export interface ParticipantView {
  id: string;
  name: string;
  joined: boolean;
  /** Organiser only, once drawn: whether this person has unwrapped their match. */
  opened?: boolean;
  /** Organiser only: an unused one-time link token that signs this person in. */
  invite?: string | null;
}

export interface GroupView {
  id: string;
  name: string;
  status: GroupStatus;
  drawnAt: number | null;
  version: number;
  participants: ParticipantView[];
  /** Only present for the organiser. */
  exclusions: Exclusion[] | null;
  /** Organiser only, once drawn: an independent audit of the draw (pass/fail per rule, no pairings). */
  checks: { label: string; ok: boolean }[] | null;
  isAdmin: boolean;
  me: { id: string; name: string; recipient: string | null; opened: boolean } | null;
}

export interface CreateGroupResponse {
  id: string;
  adminToken: string;
}

export interface ClaimResponse {
  participantToken: string;
  group: GroupView;
}

export type ClientMessage = {
  type: "hello";
  participantToken: string | null;
  adminToken: string | null;
};

export type ServerMessage = {
  type: "state";
  group: GroupView;
  /** Echoed back when a token this socket sent no longer works, so the client can forget it. */
  rejectedParticipantToken: string | null;
  rejectedAdminToken: string | null;
};

/** WebSocket close code sent to everyone when the organiser deletes the group. */
export const GROUP_DELETED_CLOSE_CODE = 4404;

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 50;
export const MAX_NAME_LENGTH = 40;
