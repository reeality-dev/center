import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { FiExternalLink, FiX } from "react-icons/fi";
import { useActionQuery } from "@center/center";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM,
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID,
  WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_PARAM_KEYS,
  WorkspaceDocumentSurfacePreviewModalForAgents,
} from "./WorkspaceDocumentSurfacePreview.js";
import {
  normalizeWorkspaceEntityReference,
  normalizeWorkspaceEntityType,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { WorkspaceEntityModalFrame } from "./WorkspaceEntityModalFrame.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { type UseModalResult, useModal } from "./WorkspaceModalState.js";
import {
  buildWorkspaceEntityPath,
  isWorkspaceDocumentEntityType,
  workspaceEntityFullPageActionLabel,
  workspaceEntityTypeLabel,
} from "./workspaceEntityRegistry.js";

export const WORKSPACE_ENTITY_MODAL_ID = "workspace.entity" as const;
export const WORKSPACE_ENTITY_MODAL_TYPE_PARAM = "entityType" as const;
export const WORKSPACE_ENTITY_MODAL_ID_PARAM = "entityId" as const;
export const WORKSPACE_ENTITY_MODAL_REVISION_PARAM = "entityRevisionId" as const;
export const WORKSPACE_ENTITY_MODAL_PARAM_KEYS = [
  WORKSPACE_ENTITY_MODAL_TYPE_PARAM,
  WORKSPACE_ENTITY_MODAL_ID_PARAM,
  WORKSPACE_ENTITY_MODAL_REVISION_PARAM,
] as const;

export type OpenWorkspaceEntityModalInput = {
  type?: string;
  id?: string;
  entityType?: string;
  entityId?: string;
  revisionId?: string;
};

type WorkspaceEntityModalContextValue = {
  openEntityModal: (entity: OpenWorkspaceEntityModalInput) => boolean;
  registerEntityModalRenderer: (id: string, renderer: WorkspaceEntityModalRenderer) => () => void;
};

const WorkspaceEntityModalContext = createContext<WorkspaceEntityModalContextValue | null>(null);

export type WorkspaceEntityModalEntity = {
  entityType: string;
  entityId: string;
  revisionId?: string;
  isNew: boolean;
};

export type WorkspaceEntityModalRenderContext = {
  entity: WorkspaceEntityModalEntity;
  path: string | null;
  title: string;
  navigate: (pathname: string, search?: string) => void;
  close: () => void;
  openFullPage: (() => void) | null;
};

export type WorkspaceEntityModalRenderResult = {
  body: ReactNode;
  title?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  ariaLabel?: string;
  hideTitle?: boolean;
  panelStyle?: CSSProperties;
  columnStyle?: CSSProperties;
  bodyStyle?: CSSProperties;
};

export type WorkspaceEntityModalRenderer = (
  context: WorkspaceEntityModalRenderContext,
) => WorkspaceEntityModalRenderResult | null;

type RenderedWorkspaceEntityCard = {
  entity: WorkspaceEntityReference;
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type WorkspaceEntityCardsRenderPayload = {
  type?: string;
  cards?: unknown[];
};

function splitWorkspacePath(path: string): { pathname: string; search: string } {
  const index = path.indexOf("?");
  if (index < 0) {
    return { pathname: path, search: "" };
  }
  return { pathname: path.slice(0, index), search: path.slice(index) };
}

function openEntityPath(
  navigate: (pathname: string, search?: string) => void,
  path: string,
) {
  const { pathname, search } = splitWorkspacePath(path);
  navigate(pathname, search);
}

function readEntityFromModal(modal: UseModalResult): WorkspaceEntityModalEntity | null {
  const entityType = modal.getParam(WORKSPACE_ENTITY_MODAL_TYPE_PARAM)?.trim() ?? "";
  const entityId = modal.getParam(WORKSPACE_ENTITY_MODAL_ID_PARAM)?.trim() ?? "";
  if (!entityType) {
    return null;
  }
  const entity = normalizeWorkspaceEntityReference({
    entityType,
    entityId,
    revisionId: modal.getParam(WORKSPACE_ENTITY_MODAL_REVISION_PARAM)?.trim() || undefined,
  });
  return {
    ...entity,
    isNew: entity.entityId === "",
  };
}

function normalizeRenderedWorkspaceEntityCard(card: unknown): RenderedWorkspaceEntityCard | null {
  if (!card || typeof card !== "object") {
    return null;
  }
  const rawCard = card as Record<string, unknown>;
  const rawEntity = rawCard.entity;
  if (!rawEntity || typeof rawEntity !== "object") {
    return null;
  }
  const entityRecord = rawEntity as Record<string, unknown>;
  const entityType = typeof entityRecord.entityType === "string" ? entityRecord.entityType : "";
  const entityId = typeof entityRecord.entityId === "string" ? entityRecord.entityId : "";
  const title = typeof rawCard.title === "string" ? rawCard.title : "";
  if (!entityType.trim() || !entityId.trim() || !title.trim()) {
    return null;
  }
  const rendererId = typeof rawCard.rendererId === "string" ? rawCard.rendererId : "";
  return {
    entity: normalizeWorkspaceEntityReference({
      entityType,
      entityId,
      revisionId: typeof entityRecord.revisionId === "string" ? entityRecord.revisionId : undefined,
    }),
    rendererId: rendererId || "center.entity.card",
    title,
    subtitle: typeof rawCard.subtitle === "string" ? rawCard.subtitle : undefined,
    body: typeof rawCard.body === "string" ? rawCard.body : undefined,
    status: typeof rawCard.status === "string" ? rawCard.status : undefined,
    path: typeof rawCard.path === "string" ? rawCard.path : undefined,
    data:
      rawCard.data && typeof rawCard.data === "object" && !Array.isArray(rawCard.data)
        ? (rawCard.data as Record<string, unknown>)
        : undefined,
  };
}

function WorkspaceBareEntityModalFallback({
  entity,
  path,
}: {
  entity: WorkspaceEntityModalEntity;
  path: string | null;
}) {
  return (
    <WorkspaceEntityCardWidget
      entity={entity}
      title={entity.entityId || `New ${workspaceEntityTypeLabel(entity.entityType)}`}
      subtitle={entity.entityType}
      path={path ?? undefined}
    />
  );
}

function WorkspaceResolvedEntityModalFallback({
  entity,
  path,
}: {
  entity: WorkspaceEntityModalEntity;
  path: string | null;
}) {
  const cardQuery = useActionQuery<
    "center.workspace.entityReferences.renderCards",
    {
      entities: { entityType: string; entityId: string; revisionId?: string }[];
    },
    WorkspaceEntityCardsRenderPayload
  >("center.workspace.entityReferences.renderCards", {
    entities: [
      {
        entityType: entity.entityType,
        entityId: entity.entityId,
        revisionId: entity.revisionId,
      },
    ],
  });
  const card = normalizeRenderedWorkspaceEntityCard(cardQuery.data?.cards?.[0]);

  if (cardQuery.isLoading && !card) {
    return <WorkspaceInlineLoading label="Loading entity" style={{ margin: "0.75rem" }} />;
  }

  if (!card) {
    return <WorkspaceBareEntityModalFallback entity={entity} path={path} />;
  }

  return (
    <WorkspaceEntityCardWidget
      entity={card.entity}
      rendererId={card.rendererId}
      title={card.title}
      subtitle={card.subtitle}
      body={card.body}
      status={card.status}
      path={card.path ?? path ?? undefined}
      data={card.data}
    />
  );
}

function WorkspaceEntityModalFallback({
  entity,
  path,
}: {
  entity: WorkspaceEntityModalEntity;
  path: string | null;
}) {
  if (entity.isNew) {
    return <WorkspaceBareEntityModalFallback entity={entity} path={path} />;
  }
  return <WorkspaceResolvedEntityModalFallback entity={entity} path={path} />;
}

function WorkspaceGenericEntityModal({
  modal,
  navigate,
  renderers,
}: {
  modal: UseModalResult;
  navigate: (pathname: string, search?: string) => void;
  renderers: readonly WorkspaceEntityModalRenderer[];
}) {
  const entity = readEntityFromModal(modal);
  const path = entity ? buildWorkspaceEntityPath(entity) : null;
  const title = entity ? workspaceEntityTypeLabel(entity.entityType) : "Entity";
  const openFullPage = entity && path
    ? () => {
        openEntityPath(navigate, path);
      }
    : null;
  const renderContext = entity
    ? {
        entity,
        path,
        title,
        navigate,
        close: modal.close,
        openFullPage,
      }
    : null;
  const custom = renderContext
    ? renderers
        .map((renderer) => renderer(renderContext))
        .find((result): result is WorkspaceEntityModalRenderResult => result != null)
    : null;
  const fallbackBody = entity ? (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        padding: "0.65rem",
        overflow: "hidden",
      }}
    >
      <WorkspaceEntityModalFallback entity={entity} path={path} />
    </div>
  ) : (
    <p style={{ margin: 0, padding: "0.65rem", color: "var(--workspace-text-muted)" }}>
      No entity selected.
    </p>
  );
  const defaultActions = (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
      {openFullPage ? (
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          onClick={openFullPage}
          aria-label={entity ? workspaceEntityFullPageActionLabel(entity.entityType) : "Open full page"}
          title={entity ? workspaceEntityFullPageActionLabel(entity.entityType) : "Open full page"}
        >
          <FiExternalLink size={14} aria-hidden />
        </WorkspaceButton>
      ) : null}
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="sm"
        onClick={modal.close}
        aria-label="Close entity"
        title="Close entity"
      >
        <FiX size={14} aria-hidden />
      </WorkspaceButton>
    </div>
  );

  return (
    <WorkspaceEntityModalFrame
      modal={modal}
      title={custom?.title ?? title}
      leading={custom?.leading}
      actions={custom?.actions ?? defaultActions}
      ariaLabel={custom?.ariaLabel ?? title}
      hideTitle={custom?.hideTitle}
      panelStyle={custom?.panelStyle}
      columnStyle={custom?.columnStyle}
      bodyStyle={custom?.bodyStyle}
    >
      {custom?.body ?? fallbackBody}
    </WorkspaceEntityModalFrame>
  );
}

export function WorkspaceEntityModalProvider({
  navigate,
  children,
}: {
  navigate: (pathname: string, search?: string) => void;
  children: ReactNode;
}) {
  const documentPreviewModal = useModal(WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_ID, {
    clearParamKeys: WORKSPACE_DOCUMENT_SURFACE_PREVIEW_MODAL_PARAM_KEYS,
  });
  const genericEntityModal = useModal(WORKSPACE_ENTITY_MODAL_ID, {
    clearParamKeys: WORKSPACE_ENTITY_MODAL_PARAM_KEYS,
  });
  const [entityModalRenderers, setEntityModalRenderers] = useState<
    { id: string; renderer: WorkspaceEntityModalRenderer }[]
  >([]);

  const openEntityModal = useCallback(
    (input: OpenWorkspaceEntityModalInput): boolean => {
      const entityType = normalizeWorkspaceEntityType(input.entityType ?? input.type ?? "");
      const entityId = (input.entityId ?? input.id ?? "").trim();
      if (!entityType) {
        return false;
      }
      if (isWorkspaceDocumentEntityType(entityType) && entityId) {
        documentPreviewModal.open({
          [WORKSPACE_DOCUMENT_SURFACE_PREVIEW_DOCUMENT_ID_PARAM]: entityId,
        });
        return true;
      }
      genericEntityModal.open({
        [WORKSPACE_ENTITY_MODAL_TYPE_PARAM]: entityType,
        [WORKSPACE_ENTITY_MODAL_ID_PARAM]: entityId,
        [WORKSPACE_ENTITY_MODAL_REVISION_PARAM]: input.revisionId,
      });
      return true;
    },
    [documentPreviewModal.open, genericEntityModal.open],
  );
  const registerEntityModalRenderer = useCallback(
    (id: string, renderer: WorkspaceEntityModalRenderer) => {
      setEntityModalRenderers((current) => [
        { id, renderer },
        ...current.filter((entry) => entry.id !== id),
      ]);
      return () => {
        setEntityModalRenderers((current) => current.filter((entry) => entry.id !== id));
      };
    },
    [],
  );

  const value = useMemo<WorkspaceEntityModalContextValue>(
    () => ({ openEntityModal, registerEntityModalRenderer }),
    [openEntityModal, registerEntityModalRenderer],
  );

  return (
    <WorkspaceEntityModalContext.Provider value={value}>
      {children}
      <WorkspaceDocumentSurfacePreviewModalForAgents
        previewModal={documentPreviewModal}
        navigate={navigate}
        blockDocumentSurfacePushes
      />
      <WorkspaceGenericEntityModal
        modal={genericEntityModal}
        navigate={navigate}
        renderers={entityModalRenderers.map((entry) => entry.renderer)}
      />
    </WorkspaceEntityModalContext.Provider>
  );
}

export function useOpenWorkspaceEntityModal() {
  const context = useContext(WorkspaceEntityModalContext);
  if (!context) {
    throw new Error("useOpenWorkspaceEntityModal must be used inside WorkspaceEntityModalProvider.");
  }
  return context.openEntityModal;
}

export function useOptionalOpenWorkspaceEntityModal() {
  return useContext(WorkspaceEntityModalContext)?.openEntityModal ?? null;
}

export function useWorkspaceEntityModalRenderer(id: string, renderer: WorkspaceEntityModalRenderer) {
  const context = useContext(WorkspaceEntityModalContext);
  const registerEntityModalRenderer = context?.registerEntityModalRenderer;
  const rendererRef = useRef(renderer);
  useEffect(() => {
    rendererRef.current = renderer;
  }, [renderer]);
  const registeredRenderer = useCallback<WorkspaceEntityModalRenderer>(
    (rendererContext) => rendererRef.current(rendererContext),
    [],
  );
  useEffect(
    () => {
      if (!registerEntityModalRenderer) {
        return;
      }
      return registerEntityModalRenderer(id, registeredRenderer);
    },
    [id, registerEntityModalRenderer, registeredRenderer],
  );
}
