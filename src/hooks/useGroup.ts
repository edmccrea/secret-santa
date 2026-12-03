import { useCallback, useEffect, useRef, useState } from "react";
import { GROUP_DELETED_CLOSE_CODE, type ClientMessage, type GroupView, type ServerMessage } from "../../shared/types";
import { ApiError, api } from "@/lib/api";
import { forgetGroup, getSaved, updateSaved } from "@/lib/storage";

export type ConnectionState = "connecting" | "live" | "reconnecting";

/**
 * Loads a group and keeps it live over a WebSocket. Every mutation response and
 * every pushed update goes through `apply`, which drops anything older than what we have.
 */
export function useGroup(id: string) {
  const [group, setGroup] = useState<GroupView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const wsRef = useRef<WebSocket | null>(null);

  const apply = useCallback(
    (next: GroupView) => {
      setGroup((prev) => (prev && prev.version > next.version ? prev : next));
      updateSaved(id, { name: next.name });
    },
    [id],
  );

  const hello = useCallback(() => {
    const ws = wsRef.current;
    if (ws?.readyState !== WebSocket.OPEN) return;
    const saved = getSaved(id);
    const msg: ClientMessage = {
      type: "hello",
      participantToken: saved?.participantToken ?? null,
      adminToken: saved?.adminToken ?? null,
    };
    ws.send(JSON.stringify(msg));
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    let retry = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let pingTimer: ReturnType<typeof setInterval> | undefined;

    const gone = (reason: "notfound" | "deleted") => {
      cancelled = true;
      forgetGroup(id);
      setGroup(null);
      setLoadError(reason);
    };

    // After a dropped connection, re-fetch first: catches up on anything missed and notices
    // if the group was deleted while this device was offline.
    const reconnect = () => {
      api
        .getGroup(id)
        .then((g) => {
          if (cancelled) return;
          apply(g);
          connect();
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          if (err instanceof ApiError && err.status === 404) return gone("deleted");
          retryTimer = setTimeout(reconnect, Math.min(1000 * 2 ** retry++, 15_000));
        });
    };

    const connect = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${location.host}/api/groups/${id}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        retry = 0;
        setConnection("live");
        hello();
        pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send("ping"), 25_000);
      };
      ws.onmessage = (event) => {
        if (event.data === "pong") return;
        const msg = JSON.parse(event.data) as ServerMessage;
        if (msg.type !== "state") return;
        const saved = getSaved(id);
        if (msg.rejectedParticipantToken && saved?.participantToken === msg.rejectedParticipantToken) {
          updateSaved(id, { participantToken: undefined });
        }
        if (msg.rejectedAdminToken && saved?.adminToken === msg.rejectedAdminToken) {
          updateSaved(id, { adminToken: undefined });
        }
        apply(msg.group);
      };
      ws.onclose = (event) => {
        clearInterval(pingTimer);
        if (cancelled) return;
        if (event.code === GROUP_DELETED_CLOSE_CODE) return gone("deleted");
        setConnection("reconnecting");
        retryTimer = setTimeout(reconnect, Math.min(1000 * 2 ** retry++, 15_000));
      };
    };

    api
      .getGroup(id)
      .then((g) => {
        if (cancelled) return;
        apply(g);
        connect();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setLoadError("notfound");
        else {
          setLoadError(err instanceof Error ? err.message : "Something went wrong");
        }
      });

    // Phones suspend sockets in the background; reconnect promptly when the tab comes back.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const ws = wsRef.current;
      if (ws && ws.readyState !== WebSocket.OPEN && ws.readyState !== WebSocket.CONNECTING) {
        clearTimeout(retryTimer);
        retry = 0;
        reconnect();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      clearInterval(pingTimer);
      document.removeEventListener("visibilitychange", onVisible);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [id, apply, hello]);

  /** Call after the stored tokens change so the socket starts sending the right personalised view. */
  const resync = hello;

  return { group, loadError, connection, apply, resync };
}
