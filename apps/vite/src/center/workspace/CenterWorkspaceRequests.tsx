import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { LuHandHelping } from "react-icons/lu";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceHandoffSelectionPackage } from "./WorkspaceCollaborationLaunchButton.js";

import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import {
  ContentInnerContent,
  ContentView,
  DocumentColumnHost,
  DocumentView,
  WORKSPACE_COLUMN_BODY_INSET_STYLE,
  WorkspaceColumnHeader,
  WorkspaceListEmptyState,
  WorkspaceListRow,
} from "./WorkspaceUiPrimitives.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceRequestsSearch,
  WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM,
  replaceWorkspaceDocumentsBranchSearch,
} from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";

export type WorkspaceSelectionItem = {
  key?: string;
  entityType: string;
  entityId: string;
  label?: string;
  path?: string;
};

export type WorkspaceRequest = {
  id: string;
  workspaceId?: string;
  workspaceName?: string;
  content?: string;
  audience?: "friend" | "everyone";
  requesterClerkUserId?: string;
  status?: "open" | "claimed" | "completed";
  claimedByClerkUserId?: string;
  claimedAt?: string;
  chatSessionId?: string;
  publicSharedFileIds?: string[];
  selection?: WorkspaceSelectionItem[];
  sharedEntitySummary?: string;
  archivedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type RequestsPayload = {
  viewer?: {
    clerkUserId?: string;
    isFriend?: boolean;
  };
  requests?: WorkspaceRequest[];
  updatedAt?: string;
};

export type RequestsQuery = {
  requestId?: string;
  workspaceId?: string;
};

export type WorkspaceDocumentBranch = {
  id: string;
  documentId: string;
  status: "draft" | "submitted" | "merged" | "rejected";
  proposerClerkUserId: string;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  isStale?: boolean;
  mergeFailureReason?: string | null;
  draftDocument?: {
    title?: string;
  };
};

export type CollaborationBranchesQuery = {
  sourceType: "request" | "session";
  sourceId: string;
  workspaceId?: string;
};

export type CollaborationBranchesPayload = {
  sourceType?: "request" | "session";
  sourceId?: string;
  branches?: WorkspaceDocumentBranch[];
};

const mutedTextStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text-muted)",
  fontSize: "0.82rem",
  lineHeight: 1.5,
};

export function requestTitle(request: WorkspaceRequest): string {
  const normalized = requestContent(request).replace(/\s+/g, " ").trim();
  if (!normalized) return "Untitled request";
  return normalized.length > 72 ? `${normalized.slice(0, 69).trimEnd()}...` : normalized;
}

function requestContent(request: WorkspaceRequest): string {
  return request.content?.trim() || "Untitled request";
}

function statusLabel(request: WorkspaceRequest, viewerClerkUserId?: string): string {
  if (request.status === "completed") {
    return "Completed";
  }
  if (request.status === "claimed") {
    return request.claimedByClerkUserId === viewerClerkUserId ? "Claimed by you" : "Claimed";
  }
  return "Open";
}

function selectedDocumentCount(request: WorkspaceRequest): number {
  return (request.selection ?? []).filter((item) => {
    const entityType = item.entityType.toLowerCase();
    return (
      entityType === "document" ||
      entityType === "center.document" ||
      entityType === "document-text" ||
      entityType === "document-revision"
    );
  }).length;
}

function canViewerClaimAndOpenRequest(request: WorkspaceRequest, viewerClerkUserId?: string): boolean {
  return request.status === "open" && request.requesterClerkUserId !== viewerClerkUserId;
}

export function requestWorkspaceSearch(request: WorkspaceRequest): string {
  const workspaceId = request.workspaceId?.trim() ?? "";
  if (!workspaceId) return "";
  const params = new URLSearchParams();
  params.set("workspaceId", workspaceId);
  return params.toString();
}

export type PreparedDocumentBranchLink = {
  documentId?: string;
  documentTitle?: string;
  branchId?: string;
};

export function rememberPreparedDocumentBranches(branches: PreparedDocumentBranchLink[]): void {
  if (typeof window === "undefined" || branches.length <= 1) return;
  const preparedBranches = branches
    .map((branch, index) => ({
      documentId: branch.documentId?.trim() ?? "",
      documentTitle: branch.documentTitle?.trim() || `Document ${index + 1}`,
      branchId: branch.branchId?.trim() ?? "",
    }))
    .filter((branch) => branch.documentId && branch.branchId);
  if (preparedBranches.length <= 1) return;
  for (const branch of preparedBranches) {
    window.sessionStorage.setItem(
      `center:prepared-document-branches:${branch.branchId}`,
      JSON.stringify({ count: preparedBranches.length, branches: preparedBranches }),
    );
  }
}

export function RequestListRow({
  request,
  viewerClerkUserId,
}: {
  request: WorkspaceRequest;
  viewerClerkUserId?: string;
}) {
  const title = requestTitle(request);
  const status = statusLabel(request, viewerClerkUserId);
  return (
    <WorkspaceListRow title={title} titleText={title} token={status} tokenTitle={status} />
  );
}

export function RequestDetail({
  request,
  viewerClerkUserId,
  busyAction,
  actionError,
  onClaim,
  onOpenChat,
  onOpenCopy,
}: {
  request: WorkspaceRequest;
  viewerClerkUserId?: string;
  busyAction: string | null;
  actionError: string | null;
  onClaim: () => void;
  onOpenChat: () => void;
  onOpenCopy: () => void;
}) {
  const isClaimedByViewer = request.claimedByClerkUserId === viewerClerkUserId;
  const isRequester = request.requesterClerkUserId === viewerClerkUserId;
  const isOpen = request.status === "open";
  const canOpenCopy = selectedDocumentCount(request) > 0 && isClaimedByViewer;
  const canOpenChat = (isRequester && !isOpen) || isClaimedByViewer;
  const canClaimAndOpenChat = isOpen && !isRequester && !isClaimedByViewer;
  const selectionItems = useMemo(
    () =>
      (request.selection ?? []).map((item) => ({
        ...item,
        key: item.key ?? `${item.entityType}:${item.entityId}`,
      })),
    [request.selection],
  );
  const isBusy = busyAction != null;

  return (
    <DocumentColumnHost>
      <DocumentView isActive>
        <ContentView>
          <WorkspaceColumnHeader
            title={requestTitle(request)}
            splitColumnSide="right"
            leading={<LuHandHelping size={17} aria-hidden />}
          />
          <ContentInnerContent style={{ overflowY: "auto", ...WORKSPACE_COLUMN_BODY_INSET_STYLE }}>
            <div
              style={{
                display: "grid",
                gap: "var(--workspace-column-content-y-gap)",
              }}
            >
              <p style={{ margin: 0, color: "var(--workspace-text)", lineHeight: 1.6 }}>
                {requestContent(request)}
              </p>

              <WorkspaceHandoffSelectionPackage items={selectionItems} />

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <WorkspaceButton
                  type="button"
                  appearance="primary"
                  size="sm"
                  disabled={!canOpenCopy || isBusy}
                  onClick={onOpenCopy}
                >
                  Open working copy
                </WorkspaceButton>
                <WorkspaceButton
                  type="button"
                  appearance="primary"
                  size="sm"
                  disabled={(!canOpenChat && !canClaimAndOpenChat) || isBusy}
                  onClick={canClaimAndOpenChat ? onClaim : onOpenChat}
                >
                  Open chat
                </WorkspaceButton>
              </div>

              {actionError ? (
                <WorkspaceErrorToast actionName="workspace.requests" message={actionError} />
              ) : null}
            </div>
          </ContentInnerContent>
        </ContentView>
      </DocumentView>
    </DocumentColumnHost>
  );
}

export function CenterWorkspaceRequests({
  navigate,
  search,
}: {
  navigate: (pathname: string, search?: string) => void;
  search?: string;
}) {
  const { isAuthReady, isAuthenticated, clerkUserId } = useCenterSession();
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requestRouteQuery = useMemo<RequestsQuery>(() => {
    const params = new URLSearchParams(search ?? "");
    const requestId = params.get(WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM)?.trim() ?? "";
    const workspaceId = params.get("workspaceId")?.trim() ?? "";
    return {
      ...(requestId !== "" ? { requestId } : {}),
      ...(workspaceId !== "" ? { workspaceId } : {}),
    };
  }, [search]);
  const requestedRequestId = requestRouteQuery.requestId ?? "";

  const query = useActionQuery<"center.workspace.requests.list", RequestsQuery, RequestsPayload>(
    "center.workspace.requests.list",
    requestRouteQuery,
    { enabled: isAuthReady && isAuthenticated },
  );

  const viewerClerkUserId = query.data?.viewer?.clerkUserId ?? clerkUserId;
  const requests = useMemo(() => {
    const rows = (query.data?.requests ?? []).filter(
      (request) => typeof request.id === "string" && request.id.trim() !== "",
    );
    return [...rows].sort((left, right) => {
      if (requestedRequestId !== "" && left.id !== right.id) {
        if (left.id === requestedRequestId) return -1;
        if (right.id === requestedRequestId) return 1;
      }
      const leftIsMine = left.requesterClerkUserId === viewerClerkUserId;
      const rightIsMine = right.requesterClerkUserId === viewerClerkUserId;
      if (leftIsMine !== rightIsMine) {
        return leftIsMine ? -1 : 1;
      }
      const leftTime = Date.parse(left.updatedAt ?? left.createdAt ?? "");
      const rightTime = Date.parse(right.updatedAt ?? right.createdAt ?? "");
      if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
        return rightTime - leftTime;
      }
      return right.id.localeCompare(right.id);
    });
  }, [query.data?.requests, requestedRequestId, viewerClerkUserId]);

  useEffect(() => {
    if (requests.length === 0) {
      setSelectedRequestId(null);
      return;
    }
    if (requestedRequestId !== "" && requests.some((request) => request.id === requestedRequestId)) {
      setSelectedRequestId(requestedRequestId);
      return;
    }
    setSelectedRequestId((current) =>
      current && requests.some((request) => request.id === current) ? current : requests[0]!.id,
    );
  }, [requests, requestedRequestId]);

  const selectedRequest = useMemo(
    () => requests.find((request) => request.id === selectedRequestId) ?? null,
    [requests, selectedRequestId],
  );

  async function runRequestAction(label: string, action: () => Promise<void>) {
    setBusyAction(label);
    setActionError(null);
    try {
      await action();
      await query.refetch();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(null);
    }
  }

  function claimRequest(request: WorkspaceRequest) {
    void runRequestAction("Claiming request and opening chat...", async () => {
      await runAction({
        action: "center.workspace.requests.claim",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      });
      const result = (await runAction({
        action: "center.workspace.requests.open",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { sessionId?: string };
      if (!result.sessionId || result.sessionId.trim() === "") {
        throw new Error("Couldn't open the collaboration chat for this request.");
      }
      navigate(buildWorkspaceChatsPath(result.sessionId), requestWorkspaceSearch(request));
    });
  }

  function openRequestChat(request: WorkspaceRequest) {
    void runRequestAction("Opening chat...", async () => {
      const result = (await runAction({
        action: "center.workspace.requests.open",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { sessionId?: string };
      if (!result.sessionId || result.sessionId.trim() === "") {
        throw new Error("Couldn't open the collaboration chat for this request.");
      }
      navigate(buildWorkspaceChatsPath(result.sessionId), requestWorkspaceSearch(request));
    });
  }

  function openDocumentCopy(request: WorkspaceRequest) {
    void runRequestAction("Preparing editable copy...", async () => {
      const result = (await runAction({
        action: "center.workspace.collaboration.prepareDocumentBranches",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { documentBranches?: PreparedDocumentBranchLink[] };
      const preparedBranches = result.documentBranches ?? [];
      rememberPreparedDocumentBranches(preparedBranches);
      const branch = preparedBranches[0];
      if (!branch?.documentId || !branch.branchId) {
        throw new Error("No editable document copy was prepared for this request.");
      }
      navigate(
        buildWorkspaceDocumentsPath(branch.documentId),
        replaceWorkspaceDocumentsBranchSearch(requestWorkspaceSearch(request), branch.branchId),
      );
    });
  }

  if (query.isError) {
    return (
      <WorkspaceErrorToast
        actionName="workspace.requests"
        message={query.error instanceof Error ? query.error.message : "Unable to load requests."}
      />
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flex: "1 1 auto",
        flexDirection: "column",
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <WorkspaceListDetailView
        items={requests}
        getItemId={(request) => request.id}
        getItemEntity={(request) => ({ entityType: "center.request", entityId: request.id })}
        getItemEntityLabel={requestTitle}
        getItemEntityPath={(request) =>
          `${buildWorkspaceChatsPath()}?${buildWorkspaceRequestsSearch({
            requestId: request.id,
            workspaceId: request.workspaceId,
          })}`
        }
        getItemEntityText={(request) => request.content}
        selectedItemId={selectedRequest?.id ?? null}
        onSelectItem={(id) => {
          const request = requests.find((entry) => entry.id === id);
          if (request && canViewerClaimAndOpenRequest(request, viewerClerkUserId)) {
            claimRequest(request);
            return;
          }
          setSelectedRequestId(id);
        }}
        renderListItem={(request) => (
          <RequestListRow request={request} viewerClerkUserId={viewerClerkUserId} />
        )}
        listEmpty={
          <WorkspaceListEmptyState title="No requests yet">
            <p style={mutedTextStyle}>
              Select documents, then post a request for a friend or public helper. Requests from every workspace you can access appear here.
            </p>
          </WorkspaceListEmptyState>
        }
        rightEmpty={
          <WorkspaceListEmptyState title="Choose a request">
            <p style={mutedTextStyle}>
              Open details to claim work, chat with the requester, or prepare an editable copy.
            </p>
          </WorkspaceListEmptyState>
        }
        rightPanel={
          selectedRequest ? (
            <RequestDetail
              request={selectedRequest}
              viewerClerkUserId={viewerClerkUserId}
              busyAction={busyAction}
              actionError={actionError}
              onClaim={() => claimRequest(selectedRequest)}
              onOpenChat={() => openRequestChat(selectedRequest)}
              onOpenCopy={() => openDocumentCopy(selectedRequest)}
            />
          ) : null
        }
        storageKey="workspace-requests"
        initialSizes={[34, 66]}
        minWidths={[280, 360]}
      />
    </div>
  );
}
