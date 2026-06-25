import { resolveOpenclawApiUrl } from "../../phase1WebEnv.js";

export function resolveWorkspaceHttpUrl(url: string | null | undefined): string {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) {
    return "";
  }
  if (trimmed.startsWith("/api/")) {
    return resolveOpenclawApiUrl(trimmed);
  }
  return trimmed;
}
