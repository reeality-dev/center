import type { CenterSessionWorkspace } from "./types.js";

export const CENTER_WORKSPACE_ID_SEARCH_PARAM = "workspaceId";

export function parseWorkspaceIdFromSearch(search: string): string | undefined {
  const params = new URLSearchParams(search);
  const workspaceId = params.get(CENTER_WORKSPACE_ID_SEARCH_PARAM)?.trim() ?? "";
  return workspaceId || undefined;
}

export function replaceWorkspaceSearch(
  search: string,
  workspace: Pick<CenterSessionWorkspace, "id" | "isDefault"> | undefined,
): string {
  const params = new URLSearchParams(search);
  params.delete(CENTER_WORKSPACE_ID_SEARCH_PARAM);
  if (workspace != null && workspace.id.trim()) {
    params.set(CENTER_WORKSPACE_ID_SEARCH_PARAM, workspace.id.trim());
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}
