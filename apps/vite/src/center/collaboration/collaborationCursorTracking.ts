import type { CollaborationPresenceCursor } from "./collaborationCursorTypes.js";
import {
  WORKSPACE_VIEW_HOST_ATTR,
  WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR,
} from "./collaborationCursorTypes.js";

function readWorkspaceViewHostId(element: HTMLElement): string | null {
  const hostId = element.getAttribute(WORKSPACE_VIEW_HOST_ATTR)?.trim();
  return hostId || null;
}

function elementAtPointer(
  clientX: number,
  clientY: number,
  fallback: Element | null,
): Element | null {
  if (typeof document === "undefined") return fallback;
  try {
    return document.elementFromPoint(clientX, clientY) ?? fallback;
  } catch {
    return fallback;
  }
}

function findCursorLockHost(element: Element | null): HTMLElement | null {
  const host = element?.closest(
    `[${WORKSPACE_VIEW_HOST_ATTR}][${WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR}]`,
  );
  return host instanceof HTMLElement ? host : null;
}

export function resolveCollaborationCursorFromPointer(
  event: Pick<PointerEvent, "clientX" | "clientY" | "target">,
  movedAtMs = Date.now(),
): CollaborationPresenceCursor {
  const pageX = event.clientX;
  const pageY = event.clientY;
  const fallbackTarget = event.target instanceof Element ? event.target : null;
  const hitElement = elementAtPointer(pageX, pageY, fallbackTarget);
  const hostElement = findCursorLockHost(hitElement);
  if (hostElement instanceof HTMLElement) {
    const hostId = readWorkspaceViewHostId(hostElement);
    if (hostId) {
      const rect = hostElement.getBoundingClientRect();
      const x = pageX - rect.left;
      const y = pageY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      if (inside) {
        return {
          mode: "host",
          x,
          y,
          pageX,
          pageY,
          hostId,
          hostWidth: rect.width,
          hostHeight: rect.height,
          inside: true,
          movedAt: new Date(movedAtMs).toISOString(),
        };
      }
    }
  }
  return {
    mode: "page",
    x: pageX,
    y: pageY,
    pageX,
    pageY,
    inside: true,
    movedAt: new Date(movedAtMs).toISOString(),
  };
}

export function mapHostCursorToLocalRect(
  cursor: CollaborationPresenceCursor,
  localWidth: number,
  localHeight: number,
): { x: number; y: number } {
  const sourceWidth = cursor.hostWidth ?? localWidth;
  const sourceHeight = cursor.hostHeight ?? localHeight;
  if (sourceWidth <= 0 || sourceHeight <= 0 || localWidth <= 0 || localHeight <= 0) {
    return { x: cursor.x, y: cursor.y };
  }
  return {
    x: (cursor.x / sourceWidth) * localWidth,
    y: (cursor.y / sourceHeight) * localHeight,
  };
}

export function isCollaborationCursorVisible(
  cursor: CollaborationPresenceCursor | null | undefined,
  nowMs = Date.now(),
  idleHideMs: number,
): cursor is CollaborationPresenceCursor {
  if (!cursor) return false;
  const movedAtMs = Date.parse(cursor.movedAt);
  return Number.isFinite(movedAtMs) && nowMs - movedAtMs <= idleHideMs;
}

export function isCollaborationPresenceSessionFresh(
  updatedAt: string,
  nowMs = Date.now(),
  freshMs: number,
): boolean {
  const updatedAtMs = Date.parse(updatedAt);
  return Number.isFinite(updatedAtMs) && nowMs - updatedAtMs <= freshMs;
}

export function cursorsEqual(
  left: CollaborationPresenceCursor | null,
  right: CollaborationPresenceCursor | null,
): boolean {
  if (left == null || right == null) return left === right;
  return (
    left.mode === right.mode
    && left.hostId === right.hostId
    && Math.abs(left.x - right.x) < 0.5
    && Math.abs(left.y - right.y) < 0.5
    && Math.abs(left.pageX - right.pageX) < 0.5
    && Math.abs(left.pageY - right.pageY) < 0.5
    && left.inside === right.inside
  );
}

/** Whether a remote cursor should render on the page overlay instead of a host portal. */
export function shouldRenderCollaborationCursorOnPage(
  cursor: CollaborationPresenceCursor,
  hostRegistry: ReadonlyMap<string, unknown>,
): boolean {
  if (cursor.mode === "page") return true;
  if (cursor.mode !== "host" || !cursor.hostId || cursor.inside === false) return true;
  return !hostRegistry.has(cursor.hostId);
}
