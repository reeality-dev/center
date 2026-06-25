import { useEffect, useRef, type MutableRefObject } from "react";

import type { CollaborationPresenceCursor, CollaborationPresencePeer } from "./collaborationCursorTypes.js";
import {
  COLLABORATION_CURSOR_BROADCAST_MS,
  COLLABORATION_CURSOR_HEARTBEAT_MS,
  COLLABORATION_CURSOR_IDLE_HIDE_MS,
} from "./collaborationCursorTypes.js";
import {
  cursorsEqual,
  isCollaborationCursorVisible,
  resolveCollaborationCursorFromPointer,
} from "./collaborationCursorTracking.js";

export function useCollaborationPointerTracking(
  cursorRef: MutableRefObject<CollaborationPresenceCursor | null>,
): void {
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      cursorRef.current = resolveCollaborationCursorFromPointer(event);
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true, capture: true });
    return () => window.removeEventListener("pointermove", handlePointerMove, true);
  }, [cursorRef]);
}

export function useCollaborationCursorBroadcast<TPayload extends { cursor: CollaborationPresenceCursor | null }, TResult = unknown>(input: {
  enabled: boolean;
  buildPayload: (cursor: CollaborationPresenceCursor | null) => TPayload;
  send: (payload: TPayload) => Promise<TResult>;
  clear: () => Promise<unknown>;
  cursorRef: MutableRefObject<CollaborationPresenceCursor | null>;
  onPresenceUpdate?: (presence: CollaborationPresencePeer[]) => void;
  extractPresence?: (result: TResult) => CollaborationPresencePeer[] | null | undefined;
}): void {
  const buildPayloadRef = useRef(input.buildPayload);
  const sendRef = useRef(input.send);
  const clearRef = useRef(input.clear);
  const onPresenceUpdateRef = useRef(input.onPresenceUpdate);
  const extractPresenceRef = useRef(input.extractPresence);
  buildPayloadRef.current = input.buildPayload;
  sendRef.current = input.send;
  clearRef.current = input.clear;
  onPresenceUpdateRef.current = input.onPresenceUpdate;
  extractPresenceRef.current = input.extractPresence;

  const lastBroadcastRef = useRef<{ cursor: CollaborationPresenceCursor | null; atMs: number }>({
    cursor: null,
    atMs: 0,
  });
  const pendingCursorRef = useRef<CollaborationPresenceCursor | null | undefined>(undefined);

  useEffect(() => {
    if (!input.enabled) return;
    let stopped = false;
    let inFlight = false;
    let rafId = 0;

    const applyPresenceResult = (result: TResult) => {
      const extract = extractPresenceRef.current;
      const onPresenceUpdate = onPresenceUpdateRef.current;
      if (!extract || !onPresenceUpdate) return;
      const presence = extract(result);
      if (Array.isArray(presence)) onPresenceUpdate(presence);
    };

    const sendPayload = (cursor: CollaborationPresenceCursor | null) => {
      if (stopped) return;
      if (inFlight) {
        pendingCursorRef.current = cursor;
        return;
      }
      inFlight = true;
      pendingCursorRef.current = undefined;
      void sendRef.current(buildPayloadRef.current(cursor))
        .then((result) => {
          applyPresenceResult(result);
        })
        .finally(() => {
          inFlight = false;
          if (stopped) return;
          const pending = pendingCursorRef.current;
          pendingCursorRef.current = undefined;
          if (pending !== undefined) sendPayload(pending);
        });
    };

    const tick = () => {
      if (stopped) return;
      rafId = requestAnimationFrame(tick);
      const nowMs = Date.now();
      const cursor = input.cursorRef.current;
      const visible = isCollaborationCursorVisible(cursor, nowMs, COLLABORATION_CURSOR_IDLE_HIDE_MS);
      const payloadCursor = visible ? cursor : null;
      const last = lastBroadcastRef.current;
      const moved = !cursorsEqual(last.cursor, payloadCursor);
      const due = nowMs - last.atMs >= COLLABORATION_CURSOR_BROADCAST_MS;
      const heartbeatDue = nowMs - last.atMs >= COLLABORATION_CURSOR_HEARTBEAT_MS;
      if ((payloadCursor && moved && due) || heartbeatDue) {
        lastBroadcastRef.current = { cursor: payloadCursor, atMs: nowMs };
        sendPayload(payloadCursor);
      }
    };

    tick();
    const clear = () => {
      void clearRef.current().catch(() => undefined);
    };
    window.addEventListener("pagehide", clear);
    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("pagehide", clear);
      clear();
    };
  }, [input.enabled, input.cursorRef]);
}
