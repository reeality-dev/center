import { buildWorkspaceDocumentsPath } from "./parseWorkspacePath.js";
import {
  normalizeWorkspaceEntityReference,
  readWorkspaceEntityDragData,
  type WorkspaceEntityReference as WorkspaceBoundaryEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { parseDocumentDocumentHref } from "./workspaceDocumentsLinkHelpers.js";
import {
  nowIso,
  workspaceConnectionKey,
  type WorkspaceDocument,
  type WorkspaceDocumentConnection,
} from "./workspaceDocumentsModel.js";

export function workspaceConnectionMatchesEntity(
  connection: WorkspaceDocumentConnection,
  entity: WorkspaceBoundaryEntityReference,
): boolean {
  return workspaceConnectionKey(connection.entity) === workspaceConnectionKey(entity);
}

export function addWorkspaceDocumentConnection(
  document: WorkspaceDocument,
  connection: WorkspaceDocumentConnection,
): WorkspaceDocument {
  if (workspaceConnectionMatchesEntity(connection, { entityType: "center.document", entityId: document.id })) {
    return document;
  }
  if (document.connections.some((current) => workspaceConnectionMatchesEntity(current, connection.entity))) {
    return document;
  }
  return {
    ...document,
    connections: [...document.connections, connection],
  };
}

export function removeWorkspaceDocumentConnection(
  document: WorkspaceDocument,
  entity: WorkspaceBoundaryEntityReference,
): WorkspaceDocument {
  const nextConnections = document.connections.filter(
    (connection) => !workspaceConnectionMatchesEntity(connection, entity),
  );
  return nextConnections.length === document.connections.length
    ? document
    : { ...document, connections: nextConnections };
}

export function documentConnectionFromEntityDrop(
  dragData: ReturnType<typeof readWorkspaceEntityDragData>,
): WorkspaceDocumentConnection | null {
  if (!dragData) {
    return null;
  }
  return {
    entity: normalizeWorkspaceEntityReference(dragData.entity),
    label: dragData.label,
    path: dragData.path,
    source: dragData.source ?? "workspace.entity-drop",
    connectedAt: nowIso(),
  };
}

function readDocumentLinkTargetsFromBodyHtml(bodyHtml: string): string[] {
  if (typeof DOMParser === "undefined") {
    return [];
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(bodyHtml, "text/html");
  const seen = new Set<string>();
  for (const anchor of Array.from(parsed.querySelectorAll("a[href]"))) {
    const targetDocumentId = parseDocumentDocumentHref(anchor.getAttribute("href"));
    if (targetDocumentId) {
      seen.add(targetDocumentId);
    }
  }
  return [...seen];
}

export function inferredWorkspaceDocumentConnections(
  document: WorkspaceDocument,
  documentsById: Map<string, WorkspaceDocument>,
): WorkspaceDocumentConnection[] {
  return readDocumentLinkTargetsFromBodyHtml(document.bodyHtml)
    .filter((targetDocumentId) => targetDocumentId !== document.id)
    .flatMap((targetDocumentId) => {
      const targetDocument = documentsById.get(targetDocumentId);
      if (!targetDocument) {
        return [];
      }
      return [{
        entity: { entityType: "center.document", entityId: targetDocument.id },
        label: targetDocument.title.trim() || "Untitled",
        path: buildWorkspaceDocumentsPath(targetDocument.id),
        source: "document-link",
        connectedAt: targetDocument.updatedAt,
      }];
    });
}
