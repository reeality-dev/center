export type CollaborationCursorMode = "page" | "host";

export type CollaborationPresenceCursor = {
  mode: CollaborationCursorMode;
  x: number;
  y: number;
  pageX: number;
  pageY: number;
  hostId?: string;
  hostWidth?: number;
  hostHeight?: number;
  inside: boolean;
  movedAt: string;
};

export type CollaborationPresencePeer = {
  sessionId: string;
  clientId: string;
  clerkUserId: string;
  displayName: string;
  color: string;
  avatarUrl?: string;
  cursor: CollaborationPresenceCursor | null;
  updatedAt: string;
};

export const COLLABORATION_CURSOR_BROADCAST_MS = 16;
export const COLLABORATION_CURSOR_HEARTBEAT_MS = 2_000;
export const COLLABORATION_CURSOR_IDLE_HIDE_MS = 30_000;
export const COLLABORATION_PRESENCE_SESSION_FRESH_MS = 12_000;
export const COLLABORATION_PRESENCE_POLL_MS = 100;

export const WORKSPACE_VIEW_HOST_ATTR = "data-workspace-view-host-id";
/** Present on editor canvases that should host-lock collaboration cursors (not toolbar/effects/inspector). */
export const WORKSPACE_VIEW_HOST_CURSOR_LOCK_ATTR = "data-workspace-view-host-cursor-lock";
