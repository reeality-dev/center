import type { WorkspaceRoute } from "./parseWorkspacePath.js";
import {
  buildWorkspaceAdminPath,
  buildWorkspaceAdminUsersPath,
  buildWorkspaceAdminWorkspacesPath,
  buildWorkspaceAssetsPath,
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilesPath,
  buildWorkspaceHomePath,
  buildWorkspaceImpersonatePath,
  buildWorkspacePasskeyPrfTestPath,
  buildWorkspaceKitchenSinkPath,
  buildWorkspaceQueriesPath,
  buildWorkspaceVisualLabPath,
  buildWorkspaceWidgetsPath,
} from "./parseWorkspacePath.js";

export type WorkspaceBreadcrumbItem = {
  label: string;
  path?: string;
  search?: string;
};

function home(): WorkspaceBreadcrumbItem {
  return { label: "Home", path: buildWorkspaceHomePath() };
}

function shortId(id: string, max = 18): string {
  const t = id.trim();
  if (t.length <= max) {
    return t;
  }
  return `${t.slice(0, Math.max(6, max - 1))}...`;
}

export function buildWorkspaceBreadcrumbs(args: {
  route: WorkspaceRoute;
  currentFilesFolder?: string;
}): WorkspaceBreadcrumbItem[] {
  const { route, currentFilesFolder } = args;

  switch (route.kind) {
    case "home":
      return [{ label: "Home" }];

    case "preview":
      return [home(), { label: "Preview" }];

    case "visual_lab":
      return route.spaceId && route.topicId
        ? [
            home(),
            { label: "Visual Lab", path: buildWorkspaceVisualLabPath() },
            { label: shortId(route.spaceId, 22) },
            { label: shortId(route.topicId, 22) },
          ]
        : [home(), { label: "Visual Lab" }];

    case "friends":
      return [home(), { label: "Friends" }];

    case "timeline":
      return [home(), { label: "Timeline" }];

    case "canvas":
      return [home(), { label: "Canvas" }];

    case "assets":
      return route.assetId
        ? [home(), { label: "Assets", path: buildWorkspaceAssetsPath() }, { label: shortId(route.assetId, 22) }]
        : [home(), { label: "Assets" }];

    case "chats":
      return route.sessionId
        ? [home(), { label: "Chats", path: buildWorkspaceChatsPath() }, { label: shortId(route.sessionId, 22) }]
        : [home(), { label: "Chats" }];

    case "queries":
      return route.queryId
        ? [
            home(),
            { label: "Queries", path: buildWorkspaceQueriesPath() },
            { label: route.queryId === "new" ? "New" : shortId(route.queryId, 22) },
          ]
        : [home(), { label: "Queries" }];

    case "widgets":
      return route.templateId
        ? [home(), { label: "Widgets", path: buildWorkspaceWidgetsPath() }, { label: shortId(route.templateId, 22) }]
        : [home(), { label: "Widgets" }];

    case "documents":
      return [home(), { label: "Documents" }];

    case "document":
      return [
        home(),
        { label: "Documents", path: buildWorkspaceDocumentsPath() },
        { label: route.documentId === "new" ? "New" : shortId(route.documentId, 24) },
      ];

    case "files": {
      const h = home();
      const filesRoot: WorkspaceBreadcrumbItem = { label: "Files", path: buildWorkspaceFilesPath() };
      const folder = route.folder ?? currentFilesFolder;
      const segments = folder && folder !== "(root)" ? folder.split("/").filter(Boolean) : [];
      if (segments.length === 0) {
        return [h, { label: "Files" }];
      }
      const crumbs: WorkspaceBreadcrumbItem[] = [h, filesRoot];
      let acc = "";
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]!;
        acc = acc ? `${acc}/${seg}` : seg;
        const isLast = i === segments.length - 1;
        crumbs.push(isLast ? { label: seg } : { label: seg, path: buildWorkspaceFilesPath(acc) });
      }
      return crumbs;
    }

    case "file": {
      const crumbs: WorkspaceBreadcrumbItem[] = [home(), { label: "Files", path: buildWorkspaceFilesPath() }];
      const folder = currentFilesFolder;
      const segments = folder && folder !== "(root)" ? folder.split("/").filter(Boolean) : [];
      let acc = "";
      for (const seg of segments) {
        acc = acc ? `${acc}/${seg}` : seg;
        crumbs.push({ label: seg, path: buildWorkspaceFilesPath(acc) });
      }
      crumbs.push({ label: shortId(route.fileId, 22) });
      return crumbs;
    }

    case "patchboard":
      return [home(), { label: "Patchboard" }];

    case "passkey_prf_test":
      return [home(), { label: "PRF Test", path: buildWorkspacePasskeyPrfTestPath() }];

    case "kitchen_sink":
      return [home(), { label: "Kitchen Sink", path: buildWorkspaceKitchenSinkPath() }];

    case "impersonate":
      return [
        home(),
        { label: "Impersonate", path: buildWorkspaceImpersonatePath(route.clerkUserId) },
        { label: shortId(route.clerkUserId, 22) },
      ];

    case "admin_home":
      return [home(), { label: "Admin" }];

    case "admin_workspaces":
      return [home(), { label: "Admin", path: buildWorkspaceAdminPath() }, { label: "Workspaces" }];

    case "admin_workspace":
      return [
        home(),
        { label: "Admin", path: buildWorkspaceAdminPath() },
        { label: "Workspaces", path: buildWorkspaceAdminWorkspacesPath() },
        { label: shortId(route.workspaceId, 22) },
      ];

    case "admin_users":
      return [home(), { label: "Admin", path: buildWorkspaceAdminPath() }, { label: "Users" }];

    case "admin_user":
      return [
        home(),
        { label: "Admin", path: buildWorkspaceAdminPath() },
        { label: "Users", path: buildWorkspaceAdminUsersPath() },
        { label: shortId(route.clerkUserId, 22) },
      ];

    case "admin_jobs":
      return [home(), { label: "Admin", path: buildWorkspaceAdminPath() }, { label: "Jobs", path: "/workspace/admin/jobs" }];
  }
}
