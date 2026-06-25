import { useActionQuery, useActionQueryRootKey } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
  platformModelsEqual,
} from "@center/center/workspace/platformModelDiff";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiExternalLink, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  WorkspaceDocumentDockColumn,
  WorkspaceDocumentsEditorStyles,
  type WorkspaceDocument,
} from "./CenterWorkspaceDocuments.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceEntityModalFrame } from "./WorkspaceEntityModalFrame.js";
import { type UseModalResult, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { DocumentColumnHost } from "./WorkspaceUiPrimitives.js";

type WorkspaceDocumentsGetPayload = {
  exists: boolean;
  documents: WorkspaceDocument[];
  layout?: unknown;
};

/** Single workspace modal for in-place document preview (timeline, agents, etc.). */
export const WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID = "workspace.document.preview" as const;

export const WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM = "documentId" as const;

export const WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_PARAM_KEYS = [
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM,
] as const;

type WorkspaceDocumentSurfacePreviewViewProps = {
  previewModal: Pick<UseModalResult, "isOpen" | "close" | "canGoBack" | "back" | "minimize">;
  previewDocument: WorkspaceDocument;
  documents: WorkspaceDocument[];
  persistUi: "idle" | "saving" | "saved";
  onUpdateTitle: (title: string) => void;
  onUpdateBody: (bodyHtml: string) => void;
  onUpdateComments?: (comments: WorkspaceDocument["comments"]) => void;
  onUpdateTime: (time: string) => void;
  /** In-modal “open this document” (e.g. same-doc link in body). */
  onOpenDocumentLink: (documentId: string) => void;
  onFocusDocument: () => void;
  onOpenFullPage: () => void;
  navigate: (pathname: string, search?: string) => void;
  search: string;
};

/**
 * Full-height document preview in `WorkspaceEntityModalFrame` + `WorkspaceDocumentDockColumn`, shared with CenterWorkspaceTimeline
 * and agent/chat “open shared document” paths.
 */
export function WorkspaceDocumentSurfacePreviewView({
  previewModal,
  previewDocument,
  documents,
  persistUi,
  onUpdateTitle,
  onUpdateBody,
  onUpdateComments = () => undefined,
  onUpdateTime,
  onOpenDocumentLink,
  onFocusDocument,
  onOpenFullPage,
  navigate,
  search,
}: WorkspaceDocumentSurfacePreviewViewProps) {
  return (
    <WorkspaceEntityModalFrame
      modal={previewModal}
      title="Document preview"
      actions={
        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={onOpenFullPage}
            aria-label="Open in Documents"
            title="Open in Documents"
          >
            <FiExternalLink size={14} aria-hidden />
          </WorkspaceButton>
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={previewModal.close}
            aria-label="Close document preview"
            title="Close document preview"
          >
            <FiX size={14} aria-hidden />
          </WorkspaceButton>
        </div>
      }
      panelStyle={{
        width: "min(96vw, 78rem)",
        maxWidth: "78rem",
        height: "min(88vh, 58rem)",
      }}
    >
      <WorkspaceDocumentsEditorStyles />
      <DocumentColumnHost
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          padding: "0.6rem",
          boxSizing: "border-box",
        }}
      >
        <WorkspaceDocumentDockColumn
          document={previewDocument}
          documents={documents}
          activeDocument={previewDocument}
          isActive
          isPreviewingRevision={false}
          persistUi={persistUi}
          canClose={false}
          onFocus={onFocusDocument}
          onClose={previewModal.close}
          onUpdateTitle={onUpdateTitle}
          onUpdateBody={onUpdateBody}
          onUpdateComments={onUpdateComments}
          onUpdateTime={onUpdateTime}
          onUndo={() => undefined}
          onRedo={() => undefined}
          onEnterEditScope={() => undefined}
          onLeaveEditScope={() => undefined}
          onOpenLinkChooser={() => undefined}
          onCreateItemFromSelection={() => false}
          onOpenComponent={() => undefined}
          onOpenDocumentLink={(targetId, _event) => onOpenDocumentLink(targetId)}
          onOpenSearchSession={() => undefined}
          onRequestRemoveComponent={() => undefined}
          onRequestRemoveDocumentLink={() => undefined}
          onReady={() => undefined}
          dragHandleProps={undefined}
          navigate={navigate}
          search={search}
        />
      </DocumentColumnHost>
    </WorkspaceEntityModalFrame>
  );
}

type WorkspaceDocumentSurfacePreviewModalForAgentsProps = {
  /** Same instance as `useModal(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID)` in the parent (e.g. chat) for `open`. */
  previewModal: UseModalResult;
  navigate: (pathname: string, search?: string) => void;
  /** When true, navigation to `/workspace/documents` is ignored so the user stays on the current surface. */
  blockDocumentSurfacePushes?: boolean;
};

/**
 * Registers the shared document preview modal and loads `center.workspace.documents` for the modal only.
 * Parent should call `useModal(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID, { clearParamKeys: ... })` and pass the result here as `previewModal`.
 */
export function WorkspaceDocumentSurfacePreviewModalForAgents({
  previewModal,
  navigate: baseNavigate,
  blockDocumentSurfacePushes = true,
}: WorkspaceDocumentSurfacePreviewModalForAgentsProps) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const queryClient = useQueryClient();
  const documentsQueryRootKey = useActionQueryRootKey("center.workspace.documents.get");
  const documentsHistoryQueryRootKey = useActionQueryRootKey(
    "center.workspace.documents.history.get",
  );
  const query = useActionQuery<"center.workspace.documents.get", undefined, WorkspaceDocumentsGetPayload>(
    "center.workspace.documents.get",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [persistUi, setPersistUi] = useState<"idle" | "saving" | "saved">("idle");
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const docs = query.data?.documents;
    if (Array.isArray(docs)) {
      setDocuments(docs);
    }
  }, [query.data?.documents]);

  const previewDocument = useMemo(() => {
    const id =
      previewModal.getParam(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM)?.trim() ?? "";
    if (!id) {
      return null;
    }
    return documents.find((d) => d.id === id) ?? null;
  }, [documents, previewModal.getParam]);
  const previewDocumentId =
    previewModal.getParam(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM)?.trim() ?? "";

  useEffect(() => {
    const id = previewModal.getParam(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM)?.trim() ?? "";
    if (id && documents.length > 0 && !previewDocument) {
      previewModal.close();
    }
  }, [documents.length, previewDocument, previewModal.close, previewModal.getParam]);

  useEffect(() => {
    return () => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
      }
    };
  }, []);

  const navigateFromDocumentSurface = useCallback(
    (pathname: string, search?: string) => {
      if (blockDocumentSurfacePushes && pathname.startsWith("/workspace/documents")) {
        return;
      }
      baseNavigate(pathname, search);
    },
    [baseNavigate, blockDocumentSurfacePushes],
  );

  const openFullDocumentPage = useCallback(
    (documentId: string) => {
      baseNavigate(`/workspace/documents/${encodeURIComponent(documentId)}`, "");
    },
    [baseNavigate],
  );

  const persistDocumentPatch = useCallback(
    (
      documentId: string,
      patch: Partial<Pick<WorkspaceDocument, "title" | "bodyHtml" | "time">>,
    ) => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
        savedHideTimerRef.current = null;
      }
      setPersistUi("saving");
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        void runAction({
          action: "center.workspace.documents.patch",
          opts: {
            documentId,
            patch,
          },
        }).then(
          (result) => {
            const docs = (result as WorkspaceDocumentsGetPayload | null)?.documents;
            if (Array.isArray(docs)) {
              setDocuments(docs);
            }
            void queryClient.invalidateQueries({ queryKey: documentsQueryRootKey });
            void queryClient.invalidateQueries({ queryKey: documentsHistoryQueryRootKey });
            void queryClient.refetchQueries({ queryKey: documentsQueryRootKey, type: "active" });
            void queryClient.refetchQueries({
              queryKey: documentsHistoryQueryRootKey,
              type: "active",
            });
            setPersistUi("saved");
            savedHideTimerRef.current = setTimeout(() => {
              savedHideTimerRef.current = null;
              setPersistUi("idle");
            }, 1800);
          },
          (error) => {
            setPersistUi("idle");
            console.error(
              "[WorkspaceDocumentSurfacePreviewModalForAgents] Failed to save document changes",
              error,
            );
          },
        );
      }, 400);
    },
    [documentsHistoryQueryRootKey, documentsQueryRootKey, queryClient],
  );

  const updateDocument = useCallback(
    (documentId: string, patch: Partial<Pick<WorkspaceDocument, "title" | "bodyHtml" | "time">>) => {
      setDocuments((current) => {
        let changed = false;
        const next = current.map((document) => {
          if (document.id !== documentId) {
            return document;
          }
          const patched = { ...document, ...patch };
          if (
            platformModelsEqual(document, patched, {
              ignoredKeys: CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
            })
          ) {
            return document;
          }
          changed = true;
          return { ...patched, updatedAt: new Date().toISOString() };
        });
        if (!changed) {
          return current;
        }
        persistDocumentPatch(documentId, patch);
        return next;
      });
    },
    [persistDocumentPatch],
  );

  const onOpenInModal = useCallback(
    (id: string) => {
      previewModal.open({ [WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM]: id });
    },
    [previewModal.open],
  );

  useWorkspaceModalRenderer(
    WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID,
    useCallback(
      () =>
        previewDocument ? (
          <WorkspaceDocumentSurfacePreviewView
            previewModal={previewModal}
            previewDocument={previewDocument}
            documents={documents}
            persistUi={persistUi}
            onUpdateTitle={(title) => updateDocument(previewDocument.id, { title })}
            onUpdateBody={(bodyHtml) => updateDocument(previewDocument.id, { bodyHtml })}
            onUpdateTime={(time) => updateDocument(previewDocument.id, { time })}
            onOpenDocumentLink={onOpenInModal}
            onFocusDocument={() => undefined}
            onOpenFullPage={() => openFullDocumentPage(previewDocument.id)}
            navigate={navigateFromDocumentSurface}
            search=""
          />
        ) : previewDocumentId ? (
          <WorkspaceEntityModalFrame
            modal={previewModal}
            title="Document preview"
            actions={
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                onClick={previewModal.close}
                aria-label="Close document preview"
                title="Close document preview"
              >
                <FiX size={14} aria-hidden />
              </WorkspaceButton>
            }
            panelStyle={{
              width: "min(92vw, 28rem)",
              maxWidth: "28rem",
              height: "auto",
            }}
          >
            <p style={{ margin: 0, padding: "0.65rem", color: "var(--workspace-text-muted)" }}>Loading document...</p>
          </WorkspaceEntityModalFrame>
        ) : null,
      [
        documents,
        navigateFromDocumentSurface,
        onOpenInModal,
        openFullDocumentPage,
        persistUi,
        previewDocument,
        previewDocumentId,
        previewModal,
        updateDocument,
      ],
    ),
  );

  return null;
}
