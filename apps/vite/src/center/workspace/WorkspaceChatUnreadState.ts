export type WorkspaceChatReadSnapshot = {
  id: string;
  updatedAt?: string | null;
  messageCount?: number | null;
};

type WorkspaceChatReadMarker = {
  updatedAt?: string;
  messageCount?: number;
};

const WORKSPACE_CHAT_READ_MARKERS_STORAGE_KEY = "center.workspace.chatReadMarkers.v1";
const WORKSPACE_CHAT_READ_BASELINE_STORAGE_KEY = "center.workspace.chatReadBaseline.v1";
const WORKSPACE_CHAT_READ_STATE_EVENT = "center:workspace-chat-read-state-changed";

function readMarkers(): Record<string, WorkspaceChatReadMarker> {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_CHAT_READ_MARKERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, WorkspaceChatReadMarker>;
  } catch {
    return {};
  }
}

function writeMarkers(markers: Record<string, WorkspaceChatReadMarker>): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(WORKSPACE_CHAT_READ_MARKERS_STORAGE_KEY, JSON.stringify(markers));
  } catch {
    // Read state is local convenience state; ignore storage failures.
  }
}

function notifyReadStateChanged(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(WORKSPACE_CHAT_READ_STATE_EVENT));
}

function markerFromSnapshot(snapshot: WorkspaceChatReadSnapshot): WorkspaceChatReadMarker | null {
  const id = snapshot.id.trim();
  if (!id) {
    return null;
  }
  const updatedAt = snapshot.updatedAt?.trim();
  const messageCount =
    typeof snapshot.messageCount === "number" && Number.isFinite(snapshot.messageCount)
      ? Math.max(0, snapshot.messageCount)
      : undefined;
  return {
    ...(updatedAt ? { updatedAt } : {}),
    ...(messageCount != null ? { messageCount } : {}),
  };
}

function markerCoversSnapshot(marker: WorkspaceChatReadMarker | undefined, snapshot: WorkspaceChatReadSnapshot): boolean {
  if (!marker) {
    return false;
  }
  const snapshotCount =
    typeof snapshot.messageCount === "number" && Number.isFinite(snapshot.messageCount)
      ? Math.max(0, snapshot.messageCount)
      : undefined;
  if (snapshotCount != null && (marker.messageCount ?? -1) < snapshotCount) {
    return false;
  }
  const snapshotUpdatedAt = snapshot.updatedAt?.trim();
  if (snapshotUpdatedAt) {
    const snapshotMs = Date.parse(snapshotUpdatedAt);
    const markerMs = Date.parse(marker.updatedAt ?? "");
    if (Number.isFinite(snapshotMs) && Number.isFinite(markerMs)) {
      return markerMs >= snapshotMs;
    }
    return marker.updatedAt === snapshotUpdatedAt;
  }
  return true;
}

export function isWorkspaceChatUnread(snapshot: WorkspaceChatReadSnapshot): boolean {
  const id = snapshot.id.trim();
  if (!id) {
    return false;
  }
  return !markerCoversSnapshot(readMarkers()[id], snapshot);
}

export function markWorkspaceChatRead(snapshot: WorkspaceChatReadSnapshot): void {
  const id = snapshot.id.trim();
  const marker = markerFromSnapshot(snapshot);
  if (!id || !marker) {
    return;
  }
  const markers = readMarkers();
  if (markerCoversSnapshot(markers[id], snapshot)) {
    return;
  }
  markers[id] = marker;
  writeMarkers(markers);
  notifyReadStateChanged();
}

export function baselineWorkspaceChatReadMarkers(snapshots: WorkspaceChatReadSnapshot[]): void {
  if (typeof window === "undefined" || snapshots.length === 0) {
    return;
  }
  try {
    if (window.localStorage.getItem(WORKSPACE_CHAT_READ_BASELINE_STORAGE_KEY) === "1") {
      return;
    }
  } catch {
    return;
  }
  const markers = readMarkers();
  let changed = false;
  for (const snapshot of snapshots) {
    const id = snapshot.id.trim();
    if (!id || markers[id]) {
      continue;
    }
    const marker = markerFromSnapshot(snapshot);
    if (!marker) {
      continue;
    }
    markers[id] = marker;
    changed = true;
  }
  if (!changed) {
    try {
      window.localStorage.setItem(WORKSPACE_CHAT_READ_BASELINE_STORAGE_KEY, "1");
    } catch {
      // Ignore storage failures.
    }
    return;
  }
  writeMarkers(markers);
  try {
    window.localStorage.setItem(WORKSPACE_CHAT_READ_BASELINE_STORAGE_KEY, "1");
  } catch {
    // Ignore storage failures.
  }
  notifyReadStateChanged();
}

export function subscribeWorkspaceChatReadState(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(WORKSPACE_CHAT_READ_STATE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(WORKSPACE_CHAT_READ_STATE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}
