import { useCallback, useEffect, useMemo, useState } from "react";

import { isAppFeatureEnabled, isWorkspacePageFeatureEnabled } from "../../appFeatures.js";
import {
  buildWorkspaceAssetsPath,
  buildWorkspaceCanvasPath,
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilePath,
  buildWorkspaceFilesPath,
  buildWorkspaceFriendsPath,
  buildWorkspaceHomePath,
  buildWorkspacePreviewPath,
  buildWorkspaceQueriesPath,
  buildWorkspaceTimelinePath,
  buildWorkspaceVisualLabPath,
  buildWorkspaceWidgetsPath,
  type WorkspaceRoute,
} from "./parseWorkspacePath.js";
import { equalWorkspacePageSplitSizes } from "./WorkspacePageSplit.js";
import {
  isWorkspacePageViewKind,
  workspacePageViewId,
  type WorkspacePageDragData,
  type WorkspacePageViewKind,
} from "./workspacePageDragData.js";

export type WorkspaceLayoutPageView = {
  id: string;
  type: "page";
  page: WorkspacePageViewKind;
  entityId?: string | null;
  params?: Record<string, string>;
};

export type WorkspaceUserLayout = {
  views: WorkspaceLayoutPageView[];
  sizes: number[];
};

export type WorkspaceDockedColumnEntityKind = "chat";

export const DEFAULT_WORKSPACE_DOCKED_COLUMN_ENTITY_TYPES: Record<string, WorkspaceDockedColumnEntityKind> = {
  "center.chat": "chat",
};

const WORKSPACE_SPLIT_SEARCH_PARAM = "split";

export function normalizeWorkspaceUserLayout(value: WorkspaceUserLayout | null | undefined): WorkspaceUserLayout {
  const views = (Array.isArray(value?.views) ? value.views : [])
    .map((view): WorkspaceLayoutPageView | null => {
      if (view?.type !== "page" || !isWorkspacePageViewKind(view.page) || !isWorkspacePageFeatureEnabled(view.page)) {
        return null;
      }
      const entityId = view.entityId?.trim() || null;
      return {
        id: view.id?.trim() || workspacePageViewId({ page: view.page, entityId }),
        type: "page" as const,
        page: view.page,
        entityId,
        params: view.params,
      };
    })
    .filter((view): view is WorkspaceLayoutPageView => view != null)
    .slice(0, 4);
  const sizes = Array.isArray(value?.sizes) ? value.sizes : [];
  const safeViews: WorkspaceLayoutPageView[] = views.length > 0
    ? views
    : [{ id: "documents:", type: "page" as const, page: "documents" as const, entityId: null }];
  const normalizedSizes = equalWorkspacePageSplitSizes(safeViews.length).map((fallback, index) => {
    const size = sizes[index];
    return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : fallback;
  });
  return {
    views: safeViews,
    sizes: normalizedSizes,
  };
}

function normalizeWorkspaceLayoutViewParams(params: unknown): Record<string, string> | undefined {
  if (typeof params !== "object" || params == null) {
    return undefined;
  }
  const entries = Object.entries(params as Record<string, unknown>)
    .map(([key, value]) => [key.trim(), typeof value === "string" ? value.trim() : ""] as const)
    .filter(([key, value]) => key !== "" && value !== "");
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function readWorkspaceLayoutFromSearch(search: string): WorkspaceUserLayout | null {
  const params = new URLSearchParams(search);
  const raw = params.get(WORKSPACE_SPLIT_SEARCH_PARAM)?.trim();
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    const rawViews = Array.isArray(parsed) ? parsed : [];
    const views = rawViews
      .map((item): WorkspaceLayoutPageView | null => {
        if (typeof item !== "object" || item == null) {
          return null;
        }
        const record = item as Record<string, unknown>;
        const page = typeof record.page === "string" ? record.page : undefined;
        if (!isWorkspacePageViewKind(page) || !isWorkspacePageFeatureEnabled(page)) {
          return null;
        }
        const entityId = typeof record.entityId === "string" ? record.entityId.trim() || null : null;
        return {
          id: workspacePageViewId({ page, entityId }),
          type: "page",
          page,
          entityId,
          params: normalizeWorkspaceLayoutViewParams(record.params),
        };
      })
      .filter((view): view is WorkspaceLayoutPageView => view != null)
      .slice(0, 4);
    return views.length > 0
      ? normalizeWorkspaceUserLayout({ views, sizes: equalWorkspacePageSplitSizes(views.length) })
      : null;
  } catch {
    return null;
  }
}

export function replaceWorkspaceSplitSearch(search: string, views: readonly WorkspaceLayoutPageView[]): string {
  const params = new URLSearchParams(search);
  params.delete(WORKSPACE_SPLIT_SEARCH_PARAM);
  const normalized = normalizeWorkspaceUserLayout({
    views: [...views],
    sizes: equalWorkspacePageSplitSizes(views.length),
  });
  if (normalized.views.length > 1) {
    params.set(
      WORKSPACE_SPLIT_SEARCH_PARAM,
      JSON.stringify(
        normalized.views.map((view) => ({
          page: view.page,
          ...(view.entityId ? { entityId: view.entityId } : {}),
          ...(view.params ? { params: view.params } : {}),
        })),
      ),
    );
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function createWorkspaceLayoutPageView(
  page: WorkspacePageViewKind,
  entityId: string | null | undefined,
  params?: Record<string, string>,
): WorkspaceLayoutPageView {
  const normalizedEntityId = entityId?.trim() || null;
  return {
    id: workspacePageViewId({ page, entityId: normalizedEntityId }),
    type: "page",
    page,
    entityId: normalizedEntityId,
    params,
  };
}

export function createCurrentRoutePageView(pathname: string | undefined, title: string): WorkspaceLayoutPageView {
  const path = pathname?.trim() || buildWorkspaceHomePath();
  return createWorkspaceLayoutPageView("current_route", null, {
    path,
    title: title.trim() || "Page",
  });
}

export function workspacePageViewFromRoute(route: WorkspaceRoute): WorkspaceLayoutPageView | null {
  switch (route.kind) {
    case "documents":
      return createWorkspaceLayoutPageView("documents", null);
    case "document":
      return createWorkspaceLayoutPageView("documents", route.documentId);
    case "chats":
      return createWorkspaceLayoutPageView("chats", route.sessionId);
    case "friends":
      return createWorkspaceLayoutPageView("friends", null);
    case "timeline":
      return createWorkspaceLayoutPageView("timeline", null);
    case "canvas":
      return createWorkspaceLayoutPageView("canvas", route.canvasId);
    case "assets":
      return createWorkspaceLayoutPageView("assets", route.assetId);
    case "queries":
      return createWorkspaceLayoutPageView("queries", route.queryId);
    case "widgets":
      return isAppFeatureEnabled("widgets")
        ? createWorkspaceLayoutPageView("widgets", route.templateId)
        : null;
    case "visual_lab":
      return createWorkspaceLayoutPageView(
        "visual_lab",
        route.spaceId,
        route.topicId ? { topicId: route.topicId } : undefined,
      );
    case "files":
      return createWorkspaceLayoutPageView(
        "files",
        null,
        route.folder ? { folder: route.folder } : undefined,
      );
    case "file":
      return createWorkspaceLayoutPageView("files", route.fileId);
    case "preview":
      return createWorkspaceLayoutPageView("preview", null);
    default:
      return null;
  }
}

export function workspacePageViewFromDragData(page: WorkspacePageDragData): WorkspaceLayoutPageView | null {
  if (!isWorkspacePageFeatureEnabled(page.page)) {
    return null;
  }
  const entityId = page.entityId?.trim() || null;
  return {
    id: workspacePageViewId({ page: page.page, entityId }),
    type: "page",
    page: page.page,
    entityId,
    params: page.params,
  };
}

export function workspacePageViewTitle(view: WorkspaceLayoutPageView): string {
  switch (view.page) {
    case "current_route":
      return view.params?.title?.trim() || "Page";
    case "documents":
      return "Documents";
    case "chats":
      return "Chats";
    case "friends":
      return "Friends";
    case "timeline":
      return "Timeline";
    case "canvas":
      return "Canvas";
    case "assets":
      return "Assets";
    case "queries":
      return "Queries";
    case "widgets":
      return "Widgets";
    case "visual_lab":
      return "Visual Lab";
    case "files":
      return "Files";
    case "preview":
      return "Preview";
    case "route_help":
      return "Help";
  }
}

export function workspacePathFromPageView(view: WorkspaceLayoutPageView): string {
  switch (view.page) {
    case "current_route":
      return view.params?.path?.trim() || buildWorkspaceHomePath();
    case "documents":
      return buildWorkspaceDocumentsPath(view.entityId ?? undefined);
    case "chats":
      return buildWorkspaceChatsPath(view.entityId ?? undefined);
    case "friends":
      return buildWorkspaceFriendsPath();
    case "timeline":
      return buildWorkspaceTimelinePath();
    case "canvas":
      return buildWorkspaceCanvasPath(view.entityId ?? undefined);
    case "assets":
      return buildWorkspaceAssetsPath(view.entityId ?? undefined);
    case "queries":
      return buildWorkspaceQueriesPath(view.entityId ?? undefined);
    case "widgets":
      return buildWorkspaceWidgetsPath(view.entityId ?? undefined);
    case "visual_lab":
      return buildWorkspaceVisualLabPath(view.entityId ?? undefined, view.params?.topicId);
    case "files":
      return view.entityId ? buildWorkspaceFilePath(view.entityId) : buildWorkspaceFilesPath(view.params?.folder);
    case "preview":
      return buildWorkspacePreviewPath();
    case "route_help":
      return buildWorkspaceHomePath();
  }
}

export function useWorkspaceUserLayout({
  currentPageView,
  pathname,
  search,
  navigate,
}: {
  currentPageView: WorkspaceLayoutPageView | null;
  pathname: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
}) {
  const urlLayout = useMemo(() => readWorkspaceLayoutFromSearch(search), [search]);
  const views = useMemo(
    () => urlLayout?.views ?? (currentPageView ? [currentPageView] : undefined),
    [currentPageView, urlLayout?.views],
  );
  const [localSizes, setLocalSizes] = useState<number[]>(() => equalWorkspacePageSplitSizes(views?.length ?? 1));
  const viewKey = useMemo(
    () => (views ?? []).map((view) => `${view.page}:${view.entityId ?? ""}`).join("|"),
    [views],
  );

  useEffect(() => {
    setLocalSizes(equalWorkspacePageSplitSizes(views?.length ?? 1));
  }, [views?.length, viewKey]);

  const workspaceLayout = normalizeWorkspaceUserLayout(
    views ? { views, sizes: localSizes } : null,
  );

  const updateWorkspaceLayout = useCallback(
    (nextLayout: WorkspaceUserLayout) => {
      const normalized = normalizeWorkspaceUserLayout(nextLayout);
      setLocalSizes(normalized.sizes);
      navigate(pathname, replaceWorkspaceSplitSearch(search, normalized.views));
    },
    [navigate, pathname, search],
  );

  return {
    workspaceLayout,
    updateWorkspaceLayout,
    setWorkspaceLayoutSizes: setLocalSizes,
  };
}
