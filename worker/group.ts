import { DurableObject } from "cloudflare:workers";
import { drawNames, verifyDraw } from "../shared/draw";
import {
  GROUP_DELETED_CLOSE_CODE,
  MAX_NAME_LENGTH,
  MAX_PARTICIPANTS,
  MIN_PARTICIPANTS,
  type ClaimResponse,
  type ClientMessage,
  type CreateGroupResponse,
  type Exclusion,
  type GroupView,
  type ServerMessage,
} from "../shared/types";
import { HttpError, cleanName, errorResponse, json, randomId, readJson } from "./http";

interface StoredParticipant {
  id: string;
  name: string;
  /** Set once someone has claimed this name; proves identity on later requests. */
  token: string | null;
  /** When they first unwrapped their match. Records that they looked, never what they saw. */
  openedAt?: number | null;
  /**
   * One-time link the organiser can send this person. Using it signs them in with a fresh token
   * and burns the link, so the organiser can't quietly keep a working copy.
   */
  inviteToken?: string | null;
}

interface StoredGroup {
  id: string;
  name: string;
  createdAt: number;
  adminToken: string;
  participants: StoredParticipant[];
  exclusions: Exclusion[];
  status: "open" | "drawn";
  assignments: Record<string, string> | null;
  drawnAt: number | null;
  /** Bumped on every save so clients can ignore out-of-order updates. */
  version: number;
}

interface Viewer {
  admin: boolean;
  participantId: string | null;
}

/** Stored on each WebSocket; resolved to a Viewer on every send so revoked tokens stop working. */
interface SocketAuth {
  adminToken: string | null;
  participantToken: string | null;
}

const ANONYMOUS: SocketAuth = { adminToken: null, participantToken: null };

export class Group extends DurableObject<Env> {
  private group: StoredGroup | null | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async create(id: string, name: string): Promise<CreateGroupResponse> {
    if (await this.load()) throw new Error("Group already exists");
    const adminToken = crypto.randomUUID();
    await this.save({
      id,
      name,
      createdAt: Date.now(),
      adminToken,
      participants: [],
      exclusions: [],
      status: "open",
      assignments: null,
      drawnAt: null,
      version: 0,
    });
    return { id, adminToken };
  }

  async fetch(request: Request): Promise<Response> {
    try {
      const g = await this.load();
      if (!g) throw new HttpError(404, "This Secret Santa doesn't exist");
      return await this.route(g, request);
    } catch (err) {
      return errorResponse(err);
    }
  }

  private async route(g: StoredGroup, request: Request): Promise<Response> {
    // Path is /api/groups/:id/...rest
    const rest = new URL(request.url).pathname.split("/").filter(Boolean).slice(3);
    const route = `${request.method} /${rest.map((s, i) => (i === 1 ? ":pid" : s)).join("/")}`;
    const pid = rest[1];
    const viewer = this.viewerFor(g, request.headers.get("x-admin-token"), request.headers.get("x-participant-token"));

    switch (route) {
      case "GET /":
        return json(this.view(g, viewer));

      case "DELETE /": {
        requireAdmin(viewer);
        // Tell every open screen first, then wipe everything this group ever stored.
        for (const ws of this.ctx.getWebSockets()) {
          try {
            ws.close(GROUP_DELETED_CLOSE_CODE, "deleted");
          } catch {
            // already gone
          }
        }
        await this.ctx.storage.deleteAll();
        this.group = null;
        return json({ deleted: true });
      }

      case "GET /ws": {
        if (request.headers.get("upgrade") !== "websocket") throw new HttpError(426, "Expected WebSocket");
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        pair[1].serializeAttachment(ANONYMOUS);
        return new Response(null, { status: 101, webSocket: pair[0] });
      }

      case "POST /participants": {
        requireAdmin(viewer);
        requireOpen(g);
        const name = cleanName((await readJson<{ name: string }>(request)).name, MAX_NAME_LENGTH, "Name");
        if (g.participants.length >= MAX_PARTICIPANTS) {
          throw new HttpError(400, `A group can have at most ${MAX_PARTICIPANTS} people`);
        }
        const existing = g.participants.find((p) => p.name.toLowerCase() === name.toLowerCase());
        if (existing) throw new HttpError(409, `${existing.name} is already in the group`);
        g.participants.push({ id: randomId(8), name, token: null, inviteToken: crypto.randomUUID() });
        return this.commit(g, viewer);
      }

      case "DELETE /participants/:pid": {
        requireAdmin(viewer);
        requireOpen(g);
        findParticipant(g, pid);
        g.participants = g.participants.filter((p) => p.id !== pid);
        g.exclusions = g.exclusions.filter(([a, b]) => a !== pid && b !== pid);
        return this.commit(g, viewer);
      }

      case "POST /participants/:pid/claim": {
        const p = findParticipant(g, pid);
        if (p.token) throw new HttpError(409, `${p.name} has already joined on another device`);
        p.token = crypto.randomUUID();
        p.inviteToken = null;
        await this.save(g);
        const body: ClaimResponse = {
          participantToken: p.token,
          group: this.view(g, { ...viewer, participantId: p.id }),
        };
        return json(body);
      }

      case "POST /participants/:pid/release": {
        const p = findParticipant(g, pid);
        const isSelf = viewer.participantId === p.id;
        // People can undo picking the wrong name before the draw. After the draw only the
        // organiser can free a name up (e.g. someone lost their phone), since re-claiming reveals the match.
        if (!viewer.admin && !(isSelf && g.status === "open")) {
          throw new HttpError(403, "Only the organiser can do that");
        }
        p.token = null;
        p.inviteToken = crypto.randomUUID();
        return this.commit(g, isSelf ? { ...viewer, participantId: null } : viewer);
      }

      case "POST /participants/:pid/invite": {
        requireAdmin(viewer);
        const p = findParticipant(g, pid);
        p.inviteToken = crypto.randomUUID();
        await this.save(g);
        return json({ invite: p.inviteToken });
      }

      case "POST /join": {
        const { token } = await readJson<{ token: string }>(request);
        const p = typeof token === "string" && token ? g.participants.find((x) => x.inviteToken === token) : undefined;
        if (!p) throw new HttpError(410, "This link has already been used. If that wasn't you, ask the organiser for a new one.");
        // A fresh token signs out any other device that had this name.
        p.token = crypto.randomUUID();
        p.inviteToken = null;
        await this.save(g);
        const body: ClaimResponse = {
          participantToken: p.token,
          group: this.view(g, { ...viewer, participantId: p.id }),
        };
        return json(body);
      }

      case "POST /participants/:pid/opened": {
        const p = findParticipant(g, pid);
        if (viewer.participantId !== p.id) throw new HttpError(403, "You can only mark your own match as opened");
        if (g.status !== "drawn") throw new HttpError(409, "Names haven't been drawn yet");
        if (p.openedAt) return json(this.view(g, viewer));
        p.openedAt = Date.now();
        return this.commit(g, viewer);
      }

      case "PUT /exclusions": {
        requireAdmin(viewer);
        requireOpen(g);
        const body = await readJson<{ giver: string; receiver: string; excluded: boolean; mutual: boolean }>(request);
        const giver = findParticipant(g, body.giver).id;
        const receiver = findParticipant(g, body.receiver).id;
        if (giver === receiver) throw new HttpError(400, "Nobody can draw themselves anyway");
        const pairs: Exclusion[] = body.mutual ? [[giver, receiver], [receiver, giver]] : [[giver, receiver]];
        for (const [x, y] of pairs) {
          g.exclusions = g.exclusions.filter(([a, b]) => !(a === x && b === y));
          if (body.excluded) g.exclusions.push([x, y]);
        }
        return this.commit(g, viewer);
      }

      case "POST /draw": {
        requireAdmin(viewer);
        requireOpen(g);
        if (g.participants.length < MIN_PARTICIPANTS) {
          throw new HttpError(400, `You need at least ${MIN_PARTICIPANTS} people to draw names`);
        }
        const waiting = g.participants.filter((p) => !p.token);
        if (waiting.length) {
          throw new HttpError(400, `Still waiting for ${waiting.map((p) => p.name).join(", ")} to join`);
        }
        const assignments = drawNames(
          g.participants.map((p) => p.id),
          g.exclusions,
        );
        if (!assignments) {
          throw new HttpError(422, "No valid draw is possible with these restrictions. Try removing some.");
        }
        // Belt and braces: never hand out a draw that fails the independent audit.
        if (!verifyDraw(g.participants.map((p) => p.id), g.exclusions, assignments).every((c) => c.ok)) {
          throw new HttpError(500, "The draw failed its safety check. Please try again.");
        }
        g.assignments = assignments;
        g.status = "drawn";
        g.drawnAt = Date.now();
        return this.commit(g, viewer);
      }

      case "POST /reset": {
        requireAdmin(viewer);
        g.assignments = null;
        g.status = "open";
        g.drawnAt = null;
        for (const p of g.participants) p.openedAt = null;
        return this.commit(g, viewer);
      }

      default:
        throw new HttpError(404, "Not found");
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const g = await this.load();
    if (!g || typeof message !== "string") return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (msg.type !== "hello") return;
    const auth: SocketAuth = {
      adminToken: typeof msg.adminToken === "string" ? msg.adminToken : null,
      participantToken: typeof msg.participantToken === "string" ? msg.participantToken : null,
    };
    ws.serializeAttachment(auth);
    this.send(ws, g, auth);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 ? 1000 : code, "closing");
    } catch {
      // already closed
    }
  }

  private viewerFor(g: StoredGroup, adminToken: string | null, participantToken: string | null): Viewer {
    return {
      admin: !!adminToken && adminToken === g.adminToken,
      participantId: (participantToken && g.participants.find((p) => p.token === participantToken)?.id) || null,
    };
  }

  private view(g: StoredGroup, viewer: Viewer): GroupView {
    const me = g.participants.find((p) => p.id === viewer.participantId);
    const recipientId = me && g.assignments?.[me.id];
    return {
      id: g.id,
      name: g.name,
      status: g.status,
      drawnAt: g.drawnAt,
      version: g.version,
      participants: g.participants.map((p) => ({
        id: p.id,
        name: p.name,
        joined: !!p.token,
        ...(viewer.admin && g.assignments ? { opened: !!p.openedAt } : {}),
        ...(viewer.admin ? { invite: p.inviteToken ?? null } : {}),
      })),
      exclusions: viewer.admin ? g.exclusions : null,
      checks:
        viewer.admin && g.assignments
          ? verifyDraw(
              g.participants.map((p) => p.id),
              g.exclusions,
              g.assignments,
            )
          : null,
      isAdmin: viewer.admin,
      me: me
        ? {
            id: me.id,
            name: me.name,
            recipient: (recipientId && g.participants.find((p) => p.id === recipientId)?.name) || null,
            opened: !!me.openedAt,
          }
        : null,
    };
  }

  private async commit(g: StoredGroup, viewer: Viewer): Promise<Response> {
    await this.save(g);
    return json(this.view(g, viewer));
  }

  private async load(): Promise<StoredGroup | null> {
    if (this.group === undefined) this.group = (await this.ctx.storage.get<StoredGroup>("group")) ?? null;
    return this.group;
  }

  private async save(g: StoredGroup): Promise<void> {
    g.version += 1;
    this.group = g;
    await this.ctx.storage.put("group", g);
    this.broadcast(g);
  }

  private broadcast(g: StoredGroup): void {
    for (const ws of this.ctx.getWebSockets()) {
      this.send(ws, g, (ws.deserializeAttachment() as SocketAuth | null) ?? ANONYMOUS);
    }
  }

  private send(ws: WebSocket, g: StoredGroup, auth: SocketAuth): void {
    const viewer = this.viewerFor(g, auth.adminToken, auth.participantToken);
    const msg: ServerMessage = {
      type: "state",
      group: this.view(g, viewer),
      rejectedParticipantToken: auth.participantToken && !viewer.participantId ? auth.participantToken : null,
      rejectedAdminToken: auth.adminToken && !viewer.admin ? auth.adminToken : null,
    };
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // socket went away; the runtime will clean it up
    }
  }
}

function requireAdmin(viewer: Viewer): void {
  if (!viewer.admin) throw new HttpError(403, "Only the organiser can do that");
}

function requireOpen(g: StoredGroup): void {
  if (g.status !== "open") throw new HttpError(409, "Names have already been drawn. Reset the draw to make changes.");
}

function findParticipant(g: StoredGroup, pid: string | undefined): StoredParticipant {
  const p = g.participants.find((x) => x.id === pid);
  if (!p) throw new HttpError(404, "That person isn't in this group");
  return p;
}
