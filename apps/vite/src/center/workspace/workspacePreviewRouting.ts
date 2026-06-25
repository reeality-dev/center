export const WORKSPACE_PREVIEW_URL_SEARCH_PARAM = "url";
export const WORKSPACE_PREVIEW_LABEL_SEARCH_PARAM = "label";
export const WORKSPACE_PREVIEW_FILE_SEARCH_PARAM = "file";

export type WorkspaceArtifactPreviewState =
  | "previewable"
  | "files_only"
  | "non_previewable";

export type WorkspaceArtifactPreviewTarget = {
  label?: string;
  previewUrl?: string;
  fileLinks: string[];
  state: WorkspaceArtifactPreviewState;
};

function stringArrayFromUnknown(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}

function normalizeWorkspaceFileLink(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim().replace(/\\/g, "/").replace(/^\.\//, "") ?? "";
  if (trimmed === "") {
    return undefined;
  }
  return trimmed.replace(/\/{2,}/g, "/");
}

function normalizeWorkspaceFileLinks(raw: readonly (string | null | undefined)[]): string[] {
  const unique = new Set<string>();
  for (const candidate of raw) {
    const normalized = normalizeWorkspaceFileLink(candidate);
    if (normalized) {
      unique.add(normalized);
    }
  }
  return [...unique];
}

export function normalizeWorkspacePreviewUrl(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim() ?? "";
  if (trimmed === "") {
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function buildWorkspacePreviewSearch(input?: {
  previewUrl?: string | null;
  label?: string | null;
  fileLinks?: readonly (string | null | undefined)[];
}): string {
  const params = new URLSearchParams();
  const previewUrl = normalizeWorkspacePreviewUrl(input?.previewUrl);
  if (previewUrl) {
    params.set(WORKSPACE_PREVIEW_URL_SEARCH_PARAM, previewUrl);
  }
  const label = input?.label?.trim() ?? "";
  if (label !== "") {
    params.set(WORKSPACE_PREVIEW_LABEL_SEARCH_PARAM, label);
  }
  for (const fileLink of normalizeWorkspaceFileLinks(input?.fileLinks ?? [])) {
    params.append(WORKSPACE_PREVIEW_FILE_SEARCH_PARAM, fileLink);
  }
  const encoded = params.toString();
  return encoded === "" ? "" : `?${encoded}`;
}

export function readWorkspacePreviewTargetFromSearch(search: string): {
  previewUrl?: string;
  label?: string;
  fileLinks: string[];
} {
  const params = new URLSearchParams(search);
  const previewUrl = normalizeWorkspacePreviewUrl(params.get(WORKSPACE_PREVIEW_URL_SEARCH_PARAM));
  const label = params.get(WORKSPACE_PREVIEW_LABEL_SEARCH_PARAM)?.trim() ?? "";
  const fileLinks = normalizeWorkspaceFileLinks(params.getAll(WORKSPACE_PREVIEW_FILE_SEARCH_PARAM));
  return {
    ...(previewUrl ? { previewUrl } : {}),
    ...(label !== "" ? { label } : {}),
    fileLinks,
  };
}

export function getWorkspaceFolderFromPreviewFileLink(fileLink: string): string | undefined {
  const normalized = normalizeWorkspaceFileLink(fileLink);
  if (!normalized) {
    return undefined;
  }
  const withoutTrailingSlash = normalized.replace(/\/+$/, "");
  const lastSlash = withoutTrailingSlash.lastIndexOf("/");
  if (lastSlash <= 0) {
    return undefined;
  }
  return withoutTrailingSlash.slice(0, lastSlash);
}

export function getWorkspaceArtifactPreviewTarget(input: {
  label?: unknown;
  navigationUris?: unknown;
  navigationPaths?: unknown;
}): WorkspaceArtifactPreviewTarget {
  const label = typeof input.label === "string" && input.label.trim() !== "" ? input.label : undefined;
  const navigationUris = stringArrayFromUnknown(input.navigationUris);
  const navigationPaths = stringArrayFromUnknown(input.navigationPaths);
  const previewUrl = navigationUris
    .map((candidate) => normalizeWorkspacePreviewUrl(candidate))
    .find((candidate): candidate is string => typeof candidate === "string");
  const fileLinks = normalizeWorkspaceFileLinks([
    ...navigationPaths,
    ...navigationUris.filter((candidate) => !normalizeWorkspacePreviewUrl(candidate)),
  ]);
  if (previewUrl) {
    return {
      ...(label ? { label } : {}),
      previewUrl,
      fileLinks,
      state: "previewable",
    };
  }
  if (fileLinks.length > 0) {
    return {
      ...(label ? { label } : {}),
      fileLinks,
      state: "files_only",
    };
  }
  return {
    ...(label ? { label } : {}),
    fileLinks: [],
    state: "non_previewable",
  };
}
