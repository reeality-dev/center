export type WorkspaceRoute =
  | { kind: "home" }
  | { kind: "preview" }
  | { kind: "visual_lab"; spaceId?: string; topicId?: string }
  | { kind: "friends" }
  | { kind: "timeline" }
  | { kind: "register" }
  | { kind: "canvas"; canvasId?: string }
  | { kind: "assets"; assetId?: string }
  | { kind: "chats"; sessionId?: string }
  | { kind: "queries"; queryId?: string }
  | { kind: "widgets"; templateId?: string }
  | { kind: "documents" }
  | { kind: "document"; documentId: string }
  | { kind: "files"; folder?: string }
  | { kind: "file"; fileId: string }
  | { kind: "patchboard" }
  | { kind: "passkey_prf_test" }
  | { kind: "kitchen_sink" }
  | { kind: "impersonate"; clerkUserId: string }
  | { kind: "admin_home" }
  | { kind: "admin_workspaces" }
  | { kind: "admin_workspace"; workspaceId: string }
  | { kind: "admin_users" }
  | { kind: "admin_user"; clerkUserId: string }
  | { kind: "admin_invites" }
  | { kind: "admin_jobs" };

const WORKSPACE_PREFIX = "/workspace";
export const WORKSPACE_FILES_FOLDER_SEARCH_PARAM = "folder";
const WORKSPACE_FILES_FOLDER_PREFIX = `${WORKSPACE_PREFIX}/files/folders`;
export const WORKSPACE_RESEARCH_RUN_SEARCH_PARAM = "run";
export const WORKSPACE_DOCUMENTS_STATUS_SEARCH_PARAM = "status";
export const WORKSPACE_DOCUMENTS_TAGS_SEARCH_PARAM = "tags";
/** Inclusive local calendar bounds, `YYYY-MM-DD` (from timeline / manual URL). */
export const WORKSPACE_DOCUMENTS_DATE_FROM_SEARCH_PARAM = "docFrom";
export const WORKSPACE_DOCUMENTS_DATE_TO_SEARCH_PARAM = "docTo";
export const WORKSPACE_DOCUMENTS_OPEN_SEARCH_PARAM = "open";
export const WORKSPACE_DOCUMENTS_BRANCH_SEARCH_PARAM = "branch";
export const WORKSPACE_CONTRACT_SESSION_SEARCH_PARAM = "contractSession";
export const WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM = "requestId";
export type WorkspaceDocumentsStatusFilter = "active" | "archived" | "all";
export type WorkspaceDocumentsOpenMode = "replace" | "split";

export type WorkspaceDocumentsDateRangeQuery = {
  dateFrom: string | null;
  dateTo: string | null;
};

export function isWorkspacePathname(pathname: string): boolean {
  return pathname === WORKSPACE_PREFIX || pathname.startsWith(`${WORKSPACE_PREFIX}/`);
}

/**
 * Stable workspace URLs.
 * - /workspace — home (research entry + agent prompt widget)
 * - /workspace/preview
 * - /workspace/visual-lab
 * - /workspace/visual-lab/:spaceId
 * - /workspace/visual-lab/:spaceId/:topicId
 * - /workspace/friends
 * - /workspace/listings -> legacy redirect to /workspace/chats with request focus
 * - /workspace/timeline
 * - /workspace/canvas, /workspace/canvas/:id
 * - /workspace/assets, /workspace/assets/:id
 * - /workspace/chats, /workspace/chats/:id
 * - /workspace/queries, /workspace/queries/:id
 * - /workspace/widgets, /workspace/widgets/:id
 * - /workspace/documents
 * - /workspace/documents/:id
 * - /workspace/documents?docFrom=YYYY-MM-DD&docTo=YYYY-MM-DD (optional inclusive local-date filter on resolved event time)
 * - /workspace/documents/:id?open=split -> meta-style open into an additional document column
 * - /workspace/files
 * - /workspace/files/folders/<folder...> -> stable current-folder view inside the files surface
 * - /workspace/files?folder=<path> -> legacy back-link compatibility for file detail only
 * - /workspace/files/:id
 * - /workspace/patchboard
 * - /workspace/passkey-prf
 * - /workspace/kitchen-sink
 * - /workspace/impersonate/:clerkUserId
 * - /workspace/runs, /workspace/runs/:runId -> legacy; treated as patchboard
 * - /workspace/admin — admin overview
 * - /workspace/admin/workspaces, /workspace/admin/workspaces/:id
 * - /workspace/admin/users, /workspace/admin/users/:clerkUserId
 * - /workspace/admin/invites
 * - /workspace/admin/jobs
 */
export function parseWorkspacePath(pathname: string): WorkspaceRoute | null {
  if (pathname === WORKSPACE_PREFIX || pathname === `${WORKSPACE_PREFIX}/`) {
    return { kind: "home" };
  }

  if (pathname === "/workspace/preview" || pathname === "/workspace/preview/") {
    return { kind: "preview" };
  }

  if (pathname === "/workspace/visual-lab" || pathname === "/workspace/visual-lab/") {
    return { kind: "visual_lab" };
  }

  const visualLabSpaceMatch = pathname.match(/^\/workspace\/visual-lab\/([^/]+)\/?$/);
  if (visualLabSpaceMatch) {
    return {
      kind: "visual_lab",
      spaceId: decodeURIComponent(visualLabSpaceMatch[1]!),
    };
  }

  const visualLabMatch = pathname.match(/^\/workspace\/visual-lab\/([^/]+)\/([^/]+)\/?$/);
  if (visualLabMatch) {
    return {
      kind: "visual_lab",
      spaceId: decodeURIComponent(visualLabMatch[1]!),
      topicId: decodeURIComponent(visualLabMatch[2]!),
    };
  }

  if (pathname === "/workspace/timeline" || pathname === "/workspace/timeline/") {
    return { kind: "timeline" };
  }

  if (pathname === "/workspace/register" || pathname === "/workspace/register/") {
    return { kind: "register" };
  }

  if (pathname === "/workspace/canvas" || pathname === "/workspace/canvas/") {
    return { kind: "canvas" };
  }

  const canvasMatch = pathname.match(/^\/workspace\/canvas\/([^/]+)\/?$/);
  if (canvasMatch) {
    return { kind: "canvas", canvasId: decodeURIComponent(canvasMatch[1]!) };
  }

  if (pathname === "/workspace/assets" || pathname === "/workspace/assets/") {
    return { kind: "assets" };
  }

  const assetMatch = pathname.match(/^\/workspace\/assets\/([^/]+)\/?$/);
  if (assetMatch) {
    return { kind: "assets", assetId: decodeURIComponent(assetMatch[1]!) };
  }

  if (pathname === "/workspace/friends" || pathname === "/workspace/friends/") {
    return { kind: "friends" };
  }

  if (pathname === "/workspace/listings" || pathname === "/workspace/listings/") {
    return { kind: "chats" };
  }

  if (pathname === "/workspace/chats" || pathname === "/workspace/chats/") {
    return { kind: "chats" };
  }

  const chatMatch = pathname.match(/^\/workspace\/chats\/([^/]+)\/?$/);
  if (chatMatch) {
    return { kind: "chats", sessionId: decodeURIComponent(chatMatch[1]!) };
  }

  if (pathname === "/workspace/queries" || pathname === "/workspace/queries/") {
    return { kind: "queries" };
  }

  const queryMatch = pathname.match(/^\/workspace\/queries\/([^/]+)\/?$/);
  if (queryMatch) {
    return { kind: "queries", queryId: decodeURIComponent(queryMatch[1]!) };
  }

  if (pathname === "/workspace/widgets" || pathname === "/workspace/widgets/") {
    return { kind: "widgets" };
  }

  const widgetMatch = pathname.match(/^\/workspace\/widgets\/([^/]+)\/?$/);
  if (widgetMatch) {
    return { kind: "widgets", templateId: decodeURIComponent(widgetMatch[1]!) };
  }

  if (pathname === "/workspace/documents" || pathname === "/workspace/documents/") {
    return { kind: "documents" };
  }

  const documentMatch = pathname.match(/^\/workspace\/documents\/([^/]+)\/?$/);
  if (documentMatch) {
    return { kind: "document", documentId: decodeURIComponent(documentMatch[1]!) };
  }

  if (pathname === "/workspace/files" || pathname === "/workspace/files/") {
    return { kind: "files" };
  }

  if (
    pathname === WORKSPACE_FILES_FOLDER_PREFIX ||
    pathname === `${WORKSPACE_FILES_FOLDER_PREFIX}/`
  ) {
    return { kind: "files" };
  }

  if (pathname.startsWith(`${WORKSPACE_FILES_FOLDER_PREFIX}/`)) {
    const folderPath = pathname
      .slice(WORKSPACE_FILES_FOLDER_PREFIX.length + 1)
      .replace(/\/+$/, "");
    const folder = decodeWorkspaceFolderPath(folderPath);
    if (folder != null) {
      return { kind: "files", folder };
    }
  }

  const fileMatch = pathname.match(/^\/workspace\/files\/([^/]+)\/?$/);
  if (fileMatch) {
    return { kind: "file", fileId: decodeURIComponent(fileMatch[1]!) };
  }

  if (pathname === "/workspace/patchboard" || pathname === "/workspace/patchboard/") {
    return { kind: "patchboard" };
  }

  if (pathname === "/workspace/passkey-prf" || pathname === "/workspace/passkey-prf/") {
    return { kind: "passkey_prf_test" };
  }

  if (pathname === "/workspace/kitchen-sink" || pathname === "/workspace/kitchen-sink/") {
    return { kind: "kitchen_sink" };
  }

  const impersonateMatch = pathname.match(/^\/workspace\/impersonate\/([^/]+)\/?$/);
  if (impersonateMatch) {
    return { kind: "impersonate", clerkUserId: decodeURIComponent(impersonateMatch[1]!) };
  }

  if (pathname === "/workspace/runs" || pathname === "/workspace/runs/") {
    return { kind: "patchboard" };
  }

  const runMatch = pathname.match(/^\/workspace\/runs\/([^/]+)\/?$/);
  if (runMatch) {
    return { kind: "patchboard" };
  }

  const adminUserDetail = pathname.match(/^\/workspace\/admin\/users\/([^/]+)\/?$/);
  if (adminUserDetail) {
    return { kind: "admin_user", clerkUserId: decodeURIComponent(adminUserDetail[1]!) };
  }

  if (pathname === "/workspace/admin/users" || pathname === "/workspace/admin/users/") {
    return { kind: "admin_users" };
  }

  if (pathname === "/workspace/admin/jobs" || pathname === "/workspace/admin/jobs/") {
    return { kind: "admin_jobs" };
  }

  if (pathname === "/workspace/admin/invites" || pathname === "/workspace/admin/invites/") {
    return { kind: "admin_invites" };
  }

  const adminWsDetail = pathname.match(/^\/workspace\/admin\/workspaces\/([^/]+)\/?$/);
  if (adminWsDetail) {
    return { kind: "admin_workspace", workspaceId: decodeURIComponent(adminWsDetail[1]!) };
  }

  if (pathname === "/workspace/admin/workspaces" || pathname === "/workspace/admin/workspaces/") {
    return { kind: "admin_workspaces" };
  }

  if (pathname === "/workspace/admin" || pathname === "/workspace/admin/") {
    return { kind: "admin_home" };
  }

  return null;
}

export function buildWorkspaceHomePath(): string {
  return WORKSPACE_PREFIX;
}

/** Deep links that previously opened a run now land on Patchboard until it is wired up. */
export function buildWorkspaceRunPath(_runId: string): string {
  return `${WORKSPACE_PREFIX}/patchboard`;
}

export function buildWorkspacePreviewPath(): string {
  return `${WORKSPACE_PREFIX}/preview`;
}

export function buildWorkspaceVisualLabPath(spaceId?: string, topicId?: string): string {
  const normalizedSpaceId = spaceId?.trim();
  const normalizedTopicId = topicId?.trim();
  if (normalizedSpaceId && normalizedTopicId) {
    return `${WORKSPACE_PREFIX}/visual-lab/${encodeURIComponent(normalizedSpaceId)}/${encodeURIComponent(normalizedTopicId)}`;
  }
  if (normalizedSpaceId) {
    return `${WORKSPACE_PREFIX}/visual-lab/${encodeURIComponent(normalizedSpaceId)}`;
  }
  return `${WORKSPACE_PREFIX}/visual-lab`;
}

export function buildWorkspaceTimelinePath(): string {
  return `${WORKSPACE_PREFIX}/timeline`;
}

export function buildWorkspaceRegisterPath(): string {
  return `${WORKSPACE_PREFIX}/register`;
}

export function buildWorkspaceCanvasPath(canvasId?: string): string {
  const normalizedCanvasId = canvasId?.trim();
  if (normalizedCanvasId) {
    return `${WORKSPACE_PREFIX}/canvas/${encodeURIComponent(normalizedCanvasId)}`;
  }
  return `${WORKSPACE_PREFIX}/canvas`;
}

export function buildWorkspaceAssetsPath(assetId?: string): string {
  const normalizedAssetId = assetId?.trim();
  if (normalizedAssetId) {
    return `${WORKSPACE_PREFIX}/assets/${encodeURIComponent(normalizedAssetId)}`;
  }
  return `${WORKSPACE_PREFIX}/assets`;
}

export function buildWorkspaceFriendsPath(): string {
  return `${WORKSPACE_PREFIX}/friends`;
}

export function isLegacyWorkspaceListingsPathname(pathname: string): boolean {
  return pathname === "/workspace/listings" || pathname === "/workspace/listings/";
}

export function buildLegacyWorkspaceListingsRedirectPath(search?: string): string {
  const normalizedSearch = search?.startsWith("?") ? search.slice(1) : search ?? "";
  const next = normalizedSearch ? `?${normalizedSearch}` : "";
  return `${buildWorkspaceChatsPath()}${next}`;
}

export function buildWorkspaceRequestsSearch(input: {
  requestId?: string | null;
  workspaceId?: string | null;
} = {}): string {
  const params = new URLSearchParams();
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (workspaceId !== "") {
    params.set("workspaceId", workspaceId);
  }
  const requestId = input.requestId?.trim() ?? "";
  if (requestId !== "") {
    params.set(WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM, requestId);
  }
  return params.toString();
}

export function buildWorkspaceChatsPath(sessionId?: string): string {
  const normalizedSessionId = sessionId?.trim();
  if (normalizedSessionId) {
    return `${WORKSPACE_PREFIX}/chats/${encodeURIComponent(normalizedSessionId)}`;
  }
  return `${WORKSPACE_PREFIX}/chats`;
}

export function buildWorkspaceQueriesPath(queryId?: string): string {
  const normalizedQueryId = queryId?.trim();
  if (normalizedQueryId) {
    return `${WORKSPACE_PREFIX}/queries/${encodeURIComponent(normalizedQueryId)}`;
  }
  return `${WORKSPACE_PREFIX}/queries`;
}

export function buildWorkspaceWidgetsPath(templateId?: string): string {
  const normalizedTemplateId = templateId?.trim();
  if (normalizedTemplateId) {
    return `${WORKSPACE_PREFIX}/widgets/${encodeURIComponent(normalizedTemplateId)}`;
  }
  return `${WORKSPACE_PREFIX}/widgets`;
}

/** Select a widget template on `/workspace/widgets?…` (deep link from dashboard and elsewhere). */
export const WORKSPACE_WIDGETS_TEMPLATE_SEARCH_PARAM = "template";

export function buildWorkspaceDocumentsPath(documentId?: string): string {
  if (typeof documentId === "string" && documentId.trim() !== "") {
    return `${WORKSPACE_PREFIX}/documents/${encodeURIComponent(documentId)}`;
  }
  return `${WORKSPACE_PREFIX}/documents`;
}

function normalizeWorkspaceFolderValue(folder: string | undefined): string | undefined {
  const normalized = folder?.trim().replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "");
  return normalized ? normalized : undefined;
}

function encodeWorkspaceFolderPath(folder: string): string {
  return folder
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function decodeWorkspaceFolderPath(folderPath: string): string | undefined {
  const normalized = folderPath
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment))
    .join("/");
  return normalizeWorkspaceFolderValue(normalized);
}

function normalizeWorkspaceResearchRunId(runId: string | undefined): string | undefined {
  const normalized = runId?.trim();
  return normalized ? normalized : undefined;
}

function normalizeWorkspaceDocumentsStatusFilter(
  value: string | undefined,
): WorkspaceDocumentsStatusFilter {
  switch (value) {
    case "archived":
    case "all":
      return value;
    case "active":
    default:
      return "active";
  }
}

function normalizeWorkspaceDocumentTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

export function buildWorkspaceFilesPath(folder?: string): string {
  const normalizedFolder = normalizeWorkspaceFolderValue(folder);
  if (normalizedFolder == null) {
    return `${WORKSPACE_PREFIX}/files`;
  }
  return `${WORKSPACE_FILES_FOLDER_PREFIX}/${encodeWorkspaceFolderPath(normalizedFolder)}`;
}

export function readWorkspaceDocumentsStatusFromSearch(
  search: string,
): WorkspaceDocumentsStatusFilter {
  const params = new URLSearchParams(search);
  return normalizeWorkspaceDocumentsStatusFilter(
    params.get(WORKSPACE_DOCUMENTS_STATUS_SEARCH_PARAM) ?? undefined,
  );
}

export function readWorkspaceDocumentTagsFromSearch(search: string): string[] {
  const params = new URLSearchParams(search);
  const raw = params.get(WORKSPACE_DOCUMENTS_TAGS_SEARCH_PARAM) ?? "";
  return normalizeWorkspaceDocumentTags(raw.split(","));
}

const DATE_PARAM_RE = /^\d{4}-\d{2}-\d{2}$/;

export function readWorkspaceDocumentsDateRangeFromSearch(search: string): WorkspaceDocumentsDateRangeQuery {
  const params = new URLSearchParams(search);
  const rawFrom = params.get(WORKSPACE_DOCUMENTS_DATE_FROM_SEARCH_PARAM)?.trim() ?? "";
  const rawTo = params.get(WORKSPACE_DOCUMENTS_DATE_TO_SEARCH_PARAM)?.trim() ?? "";
  return {
    dateFrom: DATE_PARAM_RE.test(rawFrom) ? rawFrom : null,
    dateTo: DATE_PARAM_RE.test(rawTo) ? rawTo : null,
  };
}

export function readWorkspaceDocumentsOpenModeFromSearch(search: string): WorkspaceDocumentsOpenMode {
  const params = new URLSearchParams(search);
  return params.get(WORKSPACE_DOCUMENTS_OPEN_SEARCH_PARAM) === "split" ? "split" : "replace";
}

export function readWorkspaceDocumentsBranchIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const branchId = params.get(WORKSPACE_DOCUMENTS_BRANCH_SEARCH_PARAM)?.trim() ?? "";
  return branchId || null;
}

export function readWorkspaceContractSessionIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const sessionId = params.get(WORKSPACE_CONTRACT_SESSION_SEARCH_PARAM)?.trim() ?? "";
  return sessionId || null;
}

export function replaceWorkspaceDocumentsFilterSearch(
  search: string,
  filters: {
    status?: WorkspaceDocumentsStatusFilter;
    tags?: string[];
    /** `undefined` keeps existing URL values; `null` clears. */
    dateFrom?: string | null;
    dateTo?: string | null;
    /** `undefined` keeps existing URL value; `null` clears. Plain document opens use replace. */
    openMode?: WorkspaceDocumentsOpenMode | null;
  },
): string {
  const params = new URLSearchParams(search);
  const nextDateFrom =
    filters.dateFrom === undefined
      ? params.get(WORKSPACE_DOCUMENTS_DATE_FROM_SEARCH_PARAM)
      : filters.dateFrom;
  const nextDateTo =
    filters.dateTo === undefined ? params.get(WORKSPACE_DOCUMENTS_DATE_TO_SEARCH_PARAM) : filters.dateTo;
  const status = normalizeWorkspaceDocumentsStatusFilter(filters.status);
  params.delete(WORKSPACE_DOCUMENTS_STATUS_SEARCH_PARAM);
  if (status !== "active") {
    params.set(WORKSPACE_DOCUMENTS_STATUS_SEARCH_PARAM, status);
  }
  params.delete(WORKSPACE_DOCUMENTS_TAGS_SEARCH_PARAM);
  const normalizedTags = normalizeWorkspaceDocumentTags(filters.tags ?? []);
  if (normalizedTags.length > 0) {
    params.set(WORKSPACE_DOCUMENTS_TAGS_SEARCH_PARAM, normalizedTags.join(","));
  }
  params.delete(WORKSPACE_DOCUMENTS_DATE_FROM_SEARCH_PARAM);
  params.delete(WORKSPACE_DOCUMENTS_DATE_TO_SEARCH_PARAM);
  const df = typeof nextDateFrom === "string" ? nextDateFrom.trim() : "";
  const dt = typeof nextDateTo === "string" ? nextDateTo.trim() : "";
  if (df !== "" && DATE_PARAM_RE.test(df)) {
    params.set(WORKSPACE_DOCUMENTS_DATE_FROM_SEARCH_PARAM, df);
  }
  if (dt !== "" && DATE_PARAM_RE.test(dt)) {
    params.set(WORKSPACE_DOCUMENTS_DATE_TO_SEARCH_PARAM, dt);
  }
  if (filters.openMode !== undefined) {
    params.delete(WORKSPACE_DOCUMENTS_OPEN_SEARCH_PARAM);
    if (filters.openMode === "split") {
      params.set(WORKSPACE_DOCUMENTS_OPEN_SEARCH_PARAM, "split");
    }
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function replaceWorkspaceDocumentsBranchSearch(
  search: string,
  branchId: string | null | undefined,
): string {
  const params = new URLSearchParams(search);
  params.delete(WORKSPACE_DOCUMENTS_BRANCH_SEARCH_PARAM);
  const normalizedBranchId = branchId?.trim();
  if (normalizedBranchId) {
    params.set(WORKSPACE_DOCUMENTS_BRANCH_SEARCH_PARAM, normalizedBranchId);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function replaceWorkspaceContractSessionSearch(
  search: string,
  contractSessionId: string | null | undefined,
): string {
  const params = new URLSearchParams(search);
  params.delete(WORKSPACE_CONTRACT_SESSION_SEARCH_PARAM);
  const normalizedSessionId = contractSessionId?.trim();
  if (normalizedSessionId) {
    params.set(WORKSPACE_CONTRACT_SESSION_SEARCH_PARAM, normalizedSessionId);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function parseWorkspaceFilesFolderFromSearch(search: string): string | undefined {
  const params = new URLSearchParams(search);
  return normalizeWorkspaceFolderValue(
    params.get(WORKSPACE_FILES_FOLDER_SEARCH_PARAM) ?? undefined,
  );
}

export function replaceWorkspaceFilesFolderSearch(
  search: string,
  folder: string | undefined,
): string {
  const params = new URLSearchParams(search);
  params.delete(WORKSPACE_FILES_FOLDER_SEARCH_PARAM);
  const normalizedFolder = normalizeWorkspaceFolderValue(folder);
  if (normalizedFolder != null) {
    params.set(WORKSPACE_FILES_FOLDER_SEARCH_PARAM, normalizedFolder);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function buildWorkspaceFilePath(fileId: string): string {
  return `${WORKSPACE_PREFIX}/files/${encodeURIComponent(fileId)}`;
}

export function buildWorkspacePatchboardPath(): string {
  return `${WORKSPACE_PREFIX}/patchboard`;
}

export function buildWorkspacePasskeyPrfTestPath(): string {
  return `${WORKSPACE_PREFIX}/passkey-prf`;
}

export function buildWorkspaceKitchenSinkPath(): string {
  return `${WORKSPACE_PREFIX}/kitchen-sink`;
}

export function buildWorkspaceImpersonatePath(clerkUserId: string): string {
  return `${WORKSPACE_PREFIX}/impersonate/${encodeURIComponent(clerkUserId)}`;
}

export function readWorkspaceResearchRunIdFromSearch(search: string): string | undefined {
  const params = new URLSearchParams(search);
  return normalizeWorkspaceResearchRunId(
    params.get(WORKSPACE_RESEARCH_RUN_SEARCH_PARAM) ?? undefined,
  );
}

export function replaceWorkspaceResearchRunSearch(
  search: string,
  runId: string | undefined,
): string {
  const params = new URLSearchParams(search);
  params.delete(WORKSPACE_RESEARCH_RUN_SEARCH_PARAM);
  const normalizedRunId = normalizeWorkspaceResearchRunId(runId);
  if (normalizedRunId != null) {
    params.set(WORKSPACE_RESEARCH_RUN_SEARCH_PARAM, normalizedRunId);
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function buildWorkspaceAdminPath(): string {
  return `${WORKSPACE_PREFIX}/admin`;
}

export function buildWorkspaceAdminWorkspacesPath(): string {
  return `${WORKSPACE_PREFIX}/admin/workspaces`;
}

export function buildWorkspaceAdminWorkspacePath(workspaceId: string): string {
  return `${WORKSPACE_PREFIX}/admin/workspaces/${encodeURIComponent(workspaceId)}`;
}

export function buildWorkspaceAdminUsersPath(): string {
  return `${WORKSPACE_PREFIX}/admin/users`;
}

export function buildWorkspaceAdminInvitesPath(): string {
  return `${WORKSPACE_PREFIX}/admin/invites`;
}

export function buildWorkspaceAdminUserPath(clerkUserId: string): string {
  return `${WORKSPACE_PREFIX}/admin/users/${encodeURIComponent(clerkUserId)}`;
}

export function buildWorkspaceAdminJobsPath(): string {
  return `${WORKSPACE_PREFIX}/admin/jobs`;
}
