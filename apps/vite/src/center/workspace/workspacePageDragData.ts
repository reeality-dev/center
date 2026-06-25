import type { DragEvent } from "react";

export const WORKSPACE_PAGE_VIEW_KINDS = [
  "current_route",
  "documents",
  "chats",
  "friends",
  "timeline",
  "canvas",
  "assets",
  "queries",
  "widgets",
  "visual_lab",
  "files",
  "preview",
  "route_help",
] as const;

export type WorkspacePageViewKind = (typeof WORKSPACE_PAGE_VIEW_KINDS)[number];

export type WorkspacePageDragData = {
  type: "page";
  page: WorkspacePageViewKind;
  entityId?: string | null;
  params?: Record<string, string>;
  title?: string;
};

export const WORKSPACE_PAGE_DRAG_MIME = "application/x-center-workspace-page";

let activeWorkspacePageDragData: WorkspacePageDragData | null = null;

function normalizeWorkspacePageDragPayload(data: WorkspacePageDragData): WorkspacePageDragData {
  return {
    type: "page",
    page: data.page,
    entityId: data.entityId?.trim() || null,
    params: normalizeParams(data.params),
    title: data.title?.trim() || undefined,
  };
}

export function workspacePageViewId(view: Pick<WorkspacePageDragData, "page" | "entityId">): string {
  return `${view.page}:${view.entityId?.trim() ?? ""}`;
}

export function isWorkspacePageViewKind(value: string | undefined): value is WorkspacePageViewKind {
  return WORKSPACE_PAGE_VIEW_KINDS.includes(value as WorkspacePageViewKind);
}

function normalizeParams(params: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!params) {
    return undefined;
  }
  const entries = Object.entries(params)
    .map(([key, value]) => [key.trim(), value.trim()] as const)
    .filter(([key, value]) => key !== "" && value !== "");
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function writeWorkspacePageDragData(
  event: DragEvent<HTMLElement>,
  data: WorkspacePageDragData,
): void {
  const payload = normalizeWorkspacePageDragPayload(data);
  activeWorkspacePageDragData = payload;
  event.dataTransfer.setData(WORKSPACE_PAGE_DRAG_MIME, JSON.stringify(payload));
  event.dataTransfer.setData("text/plain", payload.title ?? payload.page);
  event.dataTransfer.effectAllowed = "copyMove";
}

export function primeWorkspacePageDragData(data: WorkspacePageDragData): void {
  activeWorkspacePageDragData = normalizeWorkspacePageDragPayload(data);
}

export function clearWorkspacePageDragData(): void {
  activeWorkspacePageDragData = null;
}

export function getActiveWorkspacePageDragData(): WorkspacePageDragData | null {
  return activeWorkspacePageDragData;
}

export function readWorkspacePageDragData(dataTransfer: DataTransfer): WorkspacePageDragData | null {
  if (!Array.from(dataTransfer.types).includes(WORKSPACE_PAGE_DRAG_MIME)) {
    return getActiveWorkspacePageDragData();
  }
  try {
    const parsed = JSON.parse(dataTransfer.getData(WORKSPACE_PAGE_DRAG_MIME)) as Partial<WorkspacePageDragData>;
    if (parsed.type !== "page" || !isWorkspacePageViewKind(parsed.page)) {
      return getActiveWorkspacePageDragData();
    }
    return {
      type: "page",
      page: parsed.page,
      entityId: typeof parsed.entityId === "string" ? parsed.entityId.trim() || null : null,
      params: typeof parsed.params === "object" && parsed.params != null
        ? normalizeParams(parsed.params as Record<string, string>)
        : undefined,
      title: typeof parsed.title === "string" ? parsed.title : undefined,
    };
  } catch {
    return getActiveWorkspacePageDragData();
  }
}
