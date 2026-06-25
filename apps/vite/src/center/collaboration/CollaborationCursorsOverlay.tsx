import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { CollaborationRemoteCursor } from "./CollaborationRemoteCursor.js";
import {
  COLLABORATION_CURSOR_IDLE_HIDE_MS,
  COLLABORATION_PRESENCE_SESSION_FRESH_MS,
  WORKSPACE_VIEW_HOST_ATTR,
  WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR,
  type CollaborationPresencePeer,
} from "./collaborationCursorTypes.js";
import {
  isCollaborationCursorVisible,
  isCollaborationPresenceSessionFresh,
  shouldRenderCollaborationCursorOnPage,
} from "./collaborationCursorTracking.js";
import {
  useSmoothedCollaborationCursors,
  type SmoothedCollaborationCursorTarget,
} from "./useSmoothedCollaborationCursors.js";

type WorkspaceViewHostEntry = {
  hostId: string;
  element: HTMLElement;
  width: number;
  height: number;
};

function useWorkspaceViewHostRegistry(): WorkspaceViewHostEntry[] {
  const [hosts, setHosts] = useState<WorkspaceViewHostEntry[]>([]);

  useEffect(() => {
    let rafId = 0;
    const refresh = () => {
      const next: WorkspaceViewHostEntry[] = [];
      document.querySelectorAll(
        `[${WORKSPACE_VIEW_HOST_ATTR}][${WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR}]`,
      ).forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const hostId = node.getAttribute(WORKSPACE_VIEW_HOST_ATTR)?.trim();
        if (!hostId) return;
        const rect = node.getBoundingClientRect();
        next.push({
          hostId,
          element: node,
          width: rect.width,
          height: rect.height,
        });
      });
      setHosts(next);
    };
    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(refresh);
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [WORKSPACE_VIEW_HOST_ATTR, WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR],
    });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const interval = window.setInterval(schedule, 500);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.clearInterval(interval);
    };
  }, []);

  return hosts;
}

function useVisibleRemoteCollaborationPeers(
  presence: CollaborationPresencePeer[],
  localSessionId: string,
): CollaborationPresencePeer[] {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, []);
  return useMemo(
    () => presence.filter((item) =>
      item.sessionId !== localSessionId
      && isCollaborationPresenceSessionFresh(item.updatedAt, nowMs, COLLABORATION_PRESENCE_SESSION_FRESH_MS)
      && isCollaborationCursorVisible(item.cursor, nowMs, COLLABORATION_CURSOR_IDLE_HIDE_MS),
    ),
    [localSessionId, nowMs, presence],
  );
}

export function CollaborationCursorsOverlay({
  presence,
  localSessionId,
  testId = "collaboration-cursors",
}: {
  presence: CollaborationPresencePeer[];
  localSessionId: string;
  testId?: string;
}) {
  const hosts = useWorkspaceViewHostRegistry();
  const remotePeers = useVisibleRemoteCollaborationPeers(presence, localSessionId);
  const hostById = useMemo(() => new Map(hosts.map((host) => [host.hostId, host])), [hosts]);

  const pageTargets = useMemo(
    () => remotePeers.flatMap((peer) => {
      const cursor = peer.cursor;
      if (!cursor) return [];
      if (shouldRenderCollaborationCursorOnPage(cursor, hostById)) {
        return [{
          sessionId: peer.sessionId,
          cursor: cursor.mode === "page"
            ? cursor
            : {
              ...cursor,
              mode: "page" as const,
              x: cursor.pageX,
              y: cursor.pageY,
            },
        }];
      }
      return [];
    }),
    [hostById, remotePeers],
  );
  const hostTargets = useMemo(
    () => remotePeers.flatMap((peer) => {
      const cursor = peer.cursor;
      if (!cursor || shouldRenderCollaborationCursorOnPage(cursor, hostById)) return [];
      const host = hostById.get(cursor.hostId!);
      if (!host) return [];
      return [{
        sessionId: peer.sessionId,
        cursor,
        hostWidth: host.width,
        hostHeight: host.height,
      } satisfies SmoothedCollaborationCursorTarget];
    }),
    [hostById, remotePeers],
  );

  const smoothedPageCursors = useSmoothedCollaborationCursors(pageTargets);
  const smoothedHostCursors = useSmoothedCollaborationCursors(hostTargets);

  if (remotePeers.length === 0) return null;

  const pageCursorBySessionId = new Map(smoothedPageCursors.map((item) => [item.sessionId, item]));
  const hostCursorBySessionId = new Map(smoothedHostCursors.map((item) => [item.sessionId, item]));
  const peerBySessionId = new Map(remotePeers.map((peer) => [peer.sessionId, peer]));

  const hostIdsWithCursors = [...new Set(hostTargets.map((target) => target.cursor.hostId).filter(Boolean))] as string[];

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 z-[1200]"
        data-testid={testId}
      >
        {pageTargets.map((target) => {
          const peer = peerBySessionId.get(target.sessionId);
          const position = pageCursorBySessionId.get(target.sessionId);
          if (!peer || !position) return null;
          return (
            <CollaborationRemoteCursor
              key={`${peer.sessionId}:page`}
              testId={`${testId}:page:${peer.sessionId}`}
              clerkUserId={peer.clerkUserId}
              displayName={peer.displayName}
              color={peer.color}
              avatarUrl={peer.avatarUrl}
              x={position.x}
              y={position.y}
            />
          );
        })}
      </div>
      {hostIdsWithCursors.map((hostId) => {
        const host = hostById.get(hostId);
        if (!host) return null;
        const sessions = hostTargets.filter((target) => target.cursor.hostId === hostId);
        if (sessions.length === 0) return null;
        return createPortal(
          <div
            className="pointer-events-none absolute inset-0 z-[80] overflow-hidden"
            data-testid={`${testId}:host:${hostId}`}
          >
            {sessions.map((target) => {
              const peer = peerBySessionId.get(target.sessionId);
              const position = hostCursorBySessionId.get(target.sessionId);
              if (!peer || !position) return null;
              return (
                <CollaborationRemoteCursor
                  key={`${peer.sessionId}:host:${hostId}`}
                  testId={`${testId}:host:${hostId}:${peer.sessionId}`}
                  clerkUserId={peer.clerkUserId}
                  displayName={peer.displayName}
                  color={peer.color}
                  avatarUrl={peer.avatarUrl}
                  x={position.x}
                  y={position.y}
                />
              );
            })}
          </div>,
          host.element,
        );
      })}
    </>
  );
}
