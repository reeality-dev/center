import {
  workspaceScheduleDocumentIdFromEntityId,
} from "@center/center/workspace/workspaceScheduleConstants";
import {
  buildWorkspaceAssetsPath,
  buildWorkspaceCanvasPath,
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilePath,
  buildWorkspaceFilesPath,
  buildWorkspaceFriendsPath,
  buildWorkspaceRequestsSearch,
  buildWorkspaceQueriesPath,
  buildWorkspaceWidgetsPath,
} from "./parseWorkspacePath.js";
import {
  WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
  parseWorkspaceAssetImageFilterEntityId,
} from "./workspaceAssetImageFilterEntities.js";

export type WorkspaceEntityLike = {
  entityType: string;
  entityId?: string;
  revisionId?: string;
};

const ENTITY_TYPE_ALIASES = new Map<string, string>([
  ["document", "center.document"],
  ["document-text", "center.document"],
  ["document-revision", "center.document"],
  ["form", "center.form"],
  ["formSubmission", "center.formSubmission"],
  ["form-submission", "center.formSubmission"],
  ["file", "center.file"],
  ["folder", "center.folder"],
  ["canvas", "center.canvas"],
  ["canvasRevision", "center.canvasRevision"],
  ["canvas-revision", "center.canvasRevision"],
  ["asset", "center.asset"],
  ["workspaceAsset", "center.asset"],
  ["workspace-asset", "center.asset"],
  ["center.workspaceAsset", "center.asset"],
  ["assetImageFilter", WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE],
  ["asset-image-filter", WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE],
  ["imageFilter", WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE],
  ["image-filter", WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE],
  ["user", "center.user"],
  ["virtualFriend", "center.virtualFriend"],
  ["virtual-friend", "center.virtualFriend"],
  ["chat", "center.chat"],
  ["chats", "center.chat"],
  ["agentSession", "center.chat"],
  ["assistantThread", "center.chat"],
  ["agent-session", "center.chat"],
  ["request", "center.request"],
  ["requests", "center.request"],
  ["query", "center.query"],
  ["queryResult", "center.query.result"],
  ["query-result", "center.query.result"],
  ["center.queryResult", "center.query.result"],
  ["schedule", "center.schedule"],
  ["workspaceSchedule", "center.schedule"],
  ["workspace-schedule", "center.schedule"],
  ["widget", "center.widget.view"],
  ["center.widget", "center.widget.view"],
  ["widgetTemplate", "center.widget.template"],
  ["widget-template", "center.widget.template"],
  ["widgetView", "center.widget.view"],
  ["widget-view", "center.widget.view"],
  ["widgetCacheEntry", "center.widget.cacheEntry"],
  ["widget-cache-entry", "center.widget.cacheEntry"],
  ["widgetDashboard", "center.widget.dashboard"],
  ["widget-dashboard", "center.widget.dashboard"],
  ["searchSession", "center.searchSession"],
  ["search-session", "center.searchSession"],
  ["scratchpad", "center.scratchpad"],
  ["scratchpadTray", "center.scratchpad"],
  ["scratchpad-tray", "center.scratchpad"],
  ["annotation", "center.annotation"],
  ["comment", "center.annotation"],
  ["backgroundJob", "center.backgroundJob"],
  ["background-job", "center.backgroundJob"],
  ["job", "center.backgroundJob"],
]);

export function normalizeWorkspaceEntityType(entityType: string): string {
  const trimmed = entityType.trim();
  const aliased = ENTITY_TYPE_ALIASES.get(trimmed);
  if (aliased) {
    return aliased;
  }
  if (trimmed.startsWith("center.")) {
    return trimmed;
  }
  return trimmed;
}

export function workspaceEntityTypeLabel(entityType: string): string {
  const normalized = normalizeWorkspaceEntityType(entityType);
  if (normalized === WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE) {
    return "Image Filter";
  }
  return normalized
    .replace(/^center\./, "")
    .replace(/[.-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function isWorkspaceDocumentEntityType(entityType: string): boolean {
  const normalized = normalizeWorkspaceEntityType(entityType);
  return normalized === "center.document" || normalized === "center.form" || normalized === "center.formSubmission";
}

export function buildWorkspaceEntityPath(entity: WorkspaceEntityLike): string | null {
  const entityType = normalizeWorkspaceEntityType(entity.entityType);
  const entityId = entity.entityId?.trim() ?? "";
  switch (entityType) {
    case "center.document":
    case "center.form":
    case "center.formSubmission":
      return entityId ? buildWorkspaceDocumentsPath(entityId) : buildWorkspaceDocumentsPath();
    case "center.file":
      return entityId ? buildWorkspaceFilePath(entityId) : buildWorkspaceFilesPath();
    case "center.folder":
      return entityId ? buildWorkspaceFilesPath(entityId) : buildWorkspaceFilesPath();
    case "center.canvas":
      return buildWorkspaceCanvasPath(entityId || undefined);
    case "center.canvasRevision":
      return buildWorkspaceCanvasPath();
    case "center.asset":
      return entityId ? buildWorkspaceAssetsPath(entityId) : buildWorkspaceAssetsPath();
    case WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE: {
      const parts = parseWorkspaceAssetImageFilterEntityId(entityId);
      return parts ? buildWorkspaceAssetsPath(parts.assetId) : buildWorkspaceAssetsPath();
    }
    case "center.user":
    case "center.virtualFriend":
      return buildWorkspaceFriendsPath();
    case "center.chat":
      return entityId ? buildWorkspaceChatsPath(entityId) : buildWorkspaceChatsPath();
    case "center.request":
      return entityId
        ? `${buildWorkspaceChatsPath()}?${buildWorkspaceRequestsSearch({ requestId: entityId })}`
        : buildWorkspaceChatsPath();
    case "center.query":
    case "center.query.result":
      return entityId ? buildWorkspaceQueriesPath(entityId) : buildWorkspaceQueriesPath();
    case "center.schedule": {
      const documentId = workspaceScheduleDocumentIdFromEntityId(entityId);
      return documentId ? buildWorkspaceDocumentsPath(documentId) : buildWorkspaceDocumentsPath();
    }
    case "center.widget.template":
      return entityId ? buildWorkspaceWidgetsPath(entityId) : buildWorkspaceWidgetsPath();
    case "center.widget.view":
    case "center.widget.cacheEntry":
    case "center.widget.dashboard":
    case "center.entityRenderer":
      return buildWorkspaceWidgetsPath();
    case "center.scratchpad":
    case "center.annotation":
      return null;
    case "center.backgroundJob":
      return "/workspace/admin/jobs";
    default:
      return null;
  }
}

export function workspaceEntityFullPageActionLabel(entityType: string): string {
  const normalized = normalizeWorkspaceEntityType(entityType);
  if (isWorkspaceDocumentEntityType(normalized)) {
    return "Open in Documents";
  }
  if (normalized === "center.file" || normalized === "center.folder") {
    return "Open in Files";
  }
  if (normalized === "center.asset" || normalized === WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE) {
    return "Open in Assets";
  }
  if (normalized === "center.canvas" || normalized === "center.canvasRevision") {
    return "Open in Canvas";
  }
  if (normalized === "center.user" || normalized === "center.virtualFriend") {
    return "Open in Friends";
  }
  if (normalized === "center.chat" || normalized === "center.request") {
    return "Open in Chats";
  }
  if (normalized === "center.query" || normalized === "center.query.result") {
    return "Open in Queries";
  }
  if (normalized === "center.schedule") {
    return "Open in Documents";
  }
  if (normalized.startsWith("center.widget.") || normalized === "center.entityRenderer") {
    return "Open in Widgets";
  }
  if (normalized === "center.scratchpad") {
    return "Open scratchpad";
  }
  if (normalized === "center.annotation") {
    return "Open annotation";
  }
  if (normalized === "center.backgroundJob") {
    return "Open in Admin";
  }
  return "Open full page";
}
