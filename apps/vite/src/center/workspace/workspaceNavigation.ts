import type { Phase1AppEnv } from "../../phase1WebEnv.js";
import { isAppFeatureEnabled, type AppFeatureKey } from "../../appFeatures.js";
import {
  buildWorkspaceAdminPath,
  buildWorkspaceAdminUsersPath,
  buildWorkspaceAdminWorkspacesPath,
  buildWorkspaceAssetsPath,
  buildWorkspaceCanvasPath,
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilesPath,
  buildWorkspaceFriendsPath,
  buildWorkspaceHomePath,
  buildWorkspaceKitchenSinkPath,
  buildWorkspacePatchboardPath,
  buildWorkspacePasskeyPrfTestPath,
  buildWorkspaceQueriesPath,
  buildWorkspaceTimelinePath,
  buildWorkspaceVisualLabPath,
  buildWorkspaceWidgetsPath,
  type WorkspaceRoute,
} from "./parseWorkspacePath.js";

export type WorkspaceNavKey =
  | "home"
  | "friends"
  | "documents"
  | "chats"
  | "timeline"
  | "canvas"
  | "assets"
  | "queries"
  | "widgets"
  | "visual_lab"
  | "files"
  | "patchboard"
  | "passkey_prf_test"
  | "kitchen_sink"
  | "admin"
  | "admin_workspaces"
  | "admin_users"
  | "admin_jobs";

/** Renders as separate left-rail "islands" (public → dev → admin). */
export type WorkspaceNavTier = "public" | "development" | "admin";

export type WorkspaceNavEntry = {
  key: WorkspaceNavKey;
  label: string;
  path: string;
  active: boolean;
  tier: WorkspaceNavTier;
};

type WorkspaceNavVisibility = "public" | "development-only" | "admin-development-only";

type WorkspaceNavDefinition = {
  key: WorkspaceNavKey;
  label: string;
  path: string;
  visibility: WorkspaceNavVisibility;
  feature?: AppFeatureKey;
};

const WORKSPACE_NAV_DEFINITIONS: WorkspaceNavDefinition[] = [
  { key: "home", label: "Home", path: buildWorkspaceHomePath(), visibility: "public" },
  { key: "friends", label: "Friends", path: buildWorkspaceFriendsPath(), visibility: "public" },
  { key: "documents", label: "Documents", path: buildWorkspaceDocumentsPath(), visibility: "public" },
  { key: "chats", label: "Chats", path: buildWorkspaceChatsPath(), visibility: "public" },
  { key: "timeline", label: "Timeline", path: buildWorkspaceTimelinePath(), visibility: "development-only" },
  { key: "canvas", label: "Canvas", path: buildWorkspaceCanvasPath(), visibility: "development-only" },
  { key: "assets", label: "Assets", path: buildWorkspaceAssetsPath(), visibility: "development-only" },
  { key: "queries", label: "Queries", path: buildWorkspaceQueriesPath(), visibility: "development-only" },
  { key: "widgets", label: "Widgets", path: buildWorkspaceWidgetsPath(), visibility: "development-only", feature: "widgets" },
  { key: "visual_lab", label: "Visual Lab", path: buildWorkspaceVisualLabPath(), visibility: "development-only" },
  { key: "files", label: "Files", path: buildWorkspaceFilesPath(), visibility: "development-only" },
  { key: "patchboard", label: "Patchboard", path: buildWorkspacePatchboardPath(), visibility: "development-only" },
  { key: "passkey_prf_test", label: "PRF Test", path: buildWorkspacePasskeyPrfTestPath(), visibility: "development-only" },
  { key: "kitchen_sink", label: "Kitchen Sink", path: buildWorkspaceKitchenSinkPath(), visibility: "development-only" },
  { key: "admin", label: "Admin", path: buildWorkspaceAdminPath(), visibility: "admin-development-only" },
  {
    key: "admin_workspaces",
    label: "Admin workspaces",
    path: buildWorkspaceAdminWorkspacesPath(),
    visibility: "admin-development-only",
  },
  {
    key: "admin_users",
    label: "Users",
    path: buildWorkspaceAdminUsersPath(),
    visibility: "admin-development-only",
  },
  {
    key: "admin_jobs",
    label: "Jobs",
    path: "/workspace/admin/jobs",
    visibility: "admin-development-only",
  },
];

function navTierForVisibility(visibility: WorkspaceNavVisibility): WorkspaceNavTier {
  switch (visibility) {
    case "public":
      return "public";
    case "development-only":
      return "development";
    case "admin-development-only":
      return "admin";
  }
}

function isWorkspaceRouteActive(route: WorkspaceRoute, navKey: WorkspaceNavKey): boolean {
  switch (navKey) {
    case "home":
      return route.kind === "home";
    case "friends":
      return route.kind === "friends";
    case "documents":
      return route.kind === "documents" || route.kind === "document";
    case "chats":
      return route.kind === "chats";
    case "timeline":
      return route.kind === "timeline";
    case "canvas":
      return route.kind === "canvas";
    case "assets":
      return route.kind === "assets";
    case "queries":
      return route.kind === "queries";
    case "widgets":
      return route.kind === "widgets";
    case "visual_lab":
      return route.kind === "visual_lab";
    case "files":
      return route.kind === "files" || route.kind === "file";
    case "patchboard":
      return route.kind === "patchboard";
    case "passkey_prf_test":
      return route.kind === "passkey_prf_test";
    case "kitchen_sink":
      return route.kind === "kitchen_sink";
    case "admin":
      return route.kind === "admin_home";
    case "admin_workspaces":
      return route.kind === "admin_workspaces" || route.kind === "admin_workspace";
    case "admin_users":
      return route.kind === "admin_users" || route.kind === "admin_user";
    case "admin_jobs":
      return route.kind === "admin_jobs";
  }
}

export function buildWorkspaceNavEntries(args: {
  route: WorkspaceRoute;
  role: string | null;
  appEnv: Phase1AppEnv;
  localRouteIslandsEnabled?: boolean;
}): WorkspaceNavEntry[] {
  const { route, role } = args;
  const showAdminOnly = role === "admin";

  return WORKSPACE_NAV_DEFINITIONS.filter((definition) => {
    if (definition.feature && !isAppFeatureEnabled(definition.feature)) {
      return false;
    }
    switch (definition.visibility) {
      case "public":
        return true;
      case "development-only":
        return showAdminOnly;
      case "admin-development-only":
        return showAdminOnly;
    }
  }).map((definition) => ({
    key: definition.key,
    label: definition.label,
    path: definition.path,
    active: isWorkspaceRouteActive(route, definition.key),
    tier: navTierForVisibility(definition.visibility),
  }));
}
