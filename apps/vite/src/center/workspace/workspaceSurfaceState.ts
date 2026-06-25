const KEY_FIRST_OPEN = "center_workspace.first_open";
const KEY_ACTIVE = "center_workspace.active";

export type WorkspaceSurfaceKind = "empty" | "active" | "returning";

function readFirstOpen(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY_FIRST_OPEN) === "1";
}

function readActive(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY_ACTIVE) === "1";
}

export function getWorkspaceSurfaceKind(): WorkspaceSurfaceKind {
  const firstOpen = readFirstOpen();
  if (!firstOpen) return "empty";
  if (readActive()) return "active";
  return "returning";
}

export function persistOpenWorkspace(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY_FIRST_OPEN, "1");
}

export function persistStartActivePlaceholder(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY_FIRST_OPEN, "1");
  window.localStorage.setItem(KEY_ACTIVE, "1");
}

export function persistClearActivePlaceholder(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY_ACTIVE);
}
