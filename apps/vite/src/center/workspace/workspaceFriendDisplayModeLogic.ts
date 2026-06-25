import { isDevelopmentAppEnv } from "../../appEnv.js";

export type WorkspaceFriendDisplayMode = "human" | "hybrid" | "ai";

export function normalizeWorkspaceFriendDisplayMode(
  value: string | null | undefined,
): WorkspaceFriendDisplayMode {
  return value === "human" || value === "ai" ? value : "hybrid";
}

export function canUseWorkspaceFriendDisplayModeControls(capabilities: {
  localRouteIslandsEnabled?: boolean;
}): boolean {
  return isDevelopmentAppEnv() && capabilities.localRouteIslandsEnabled === true;
}

export function resolveWorkspaceFriendDisplayMode(
  value: string | null | undefined,
  controlsEnabled: boolean,
): WorkspaceFriendDisplayMode {
  return controlsEnabled ? normalizeWorkspaceFriendDisplayMode(value) : "human";
}
