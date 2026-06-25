/** Workspace role for TRF-005; admin-only chrome is gated on this. */
export type CenterRole = "user" | "admin";

export type CenterSessionWorkspace = {
  id: string;
  name: string;
  isDefault: boolean;
};

export type CenterSessionViewerProfile = {
  clerkUserId: string;
  displayName: string;
  username?: string;
  avatarColor?: string;
  avatarUrl?: string;
  friendDisplayMode?: "human" | "hybrid" | "ai";
  onboarded?: boolean;
  aiPreference?: "enabled" | "disabled";
};

export type CenterSessionCapabilities = {
  localRouteIslandsEnabled: boolean;
};

export type CenterSessionSnapshot = {
  isAuthenticated: boolean;
  clerkUserId?: string;
  role: CenterRole;
  viewerProfile?: CenterSessionViewerProfile;
  workspace?: CenterSessionWorkspace;
  workspaces: CenterSessionWorkspace[];
  capabilities: CenterSessionCapabilities;
};

export type CenterSessionAuthStatus = "loading" | "signed_out" | "session_error" | "ready";
