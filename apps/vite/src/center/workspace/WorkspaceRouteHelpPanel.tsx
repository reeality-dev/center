import { useActionQuery, useActionQueryRootKey } from "@center/center";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import { CenterWorkspaceDocuments, type WorkspaceDocument } from "./CenterWorkspaceDocuments.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceColumnHeader } from "./WorkspaceUiPrimitives.js";

type WorkspaceRouteHelpResponse = {
  document?: WorkspaceDocument;
  routePath: string;
  reference: string;
};

type WorkspaceRouteHelpDocumentsPageProps = {
  routePath: string;
  routeTitle: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
};

export function WorkspaceRouteHelpDocumentsPage({
  routePath,
  routeTitle,
  search,
  navigate,
}: WorkspaceRouteHelpDocumentsPageProps) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const queryClient = useQueryClient();
  const documentsQueryRootKey = useActionQueryRootKey("center.workspace.documents.get");
  const queryOpts = useMemo(
    () => ({
      routePath,
      routeTitle,
    }),
    [routePath, routeTitle],
  );
  const query = useActionQuery<
    "center.workspace.routeHelp.get",
    typeof queryOpts,
    WorkspaceRouteHelpResponse
  >("center.workspace.routeHelp.get", queryOpts, {
    enabled: isAuthReady && isAuthenticated && routePath.trim() !== "",
  });

  const helpDocumentId = query.data?.document?.id;

  useEffect(() => {
    if (!helpDocumentId) {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: documentsQueryRootKey });
  }, [documentsQueryRootKey, helpDocumentId, queryClient]);

  if (query.status === "pending" && !helpDocumentId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[var(--workspace-panel)]">
        <WorkspaceColumnHeader title="Help" />
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <WorkspaceInlineLoading label="Loading help" />
        </div>
      </div>
    );
  }

  if (!helpDocumentId) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[var(--workspace-panel)]">
        <WorkspaceColumnHeader title="Help" />
        <div className="p-3 text-[0.8125rem] text-[var(--workspace-text-muted)]">
          {query.error instanceof Error ? query.error.message : "Unable to load route help."}
        </div>
      </div>
    );
  }

  return (
    <CenterWorkspaceDocuments
      key={`${routePath}:${helpDocumentId}`}
      documentId={helpDocumentId}
      search={search}
      navigate={navigate}
      suppressRouteFallbackNavigation
      surface="routeHelp"
    />
  );
}
