import { useActionQuery } from "@center/center";
import { useReducedMotion } from "framer-motion";
import { FiChevronLeft, FiChevronRight, FiExternalLink } from "react-icons/fi";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { buildWorkspaceFilePath } from "./parseWorkspacePath.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  type UseModalResult,
  useModal,
  useOptionalWorkspaceModalRenderer,
  useWorkspaceModalRenderer,
} from "./WorkspaceModalState.js";
import {
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { WorkspaceFileEntitySurface } from "./WorkspaceFileEntityModal.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import {
  buildWorkspaceEntityPath,
  workspaceEntityFullPageActionLabel,
  workspaceEntityTypeLabel,
} from "./workspaceEntityRegistry.js";
import {
  readWorkspaceEntitySourceRect,
  type WorkspaceEntitySourceRect,
} from "./workspaceEntitySourceElement.js";
import {
  type WorkspaceSelectionItem,
} from "./WorkspaceAssistantContext.js";

/** Matches `ROOT_FOLDER` in `CenterWorkspaceFileBrowser` for folder search restoration. */
export const WORKSPACE_FILES_ROOT_FOLDER = "(root)";
export const WORKSPACE_ENTITY_LIGHTBOX_MODAL_ID = "workspace.entities.lightbox";
export const WORKSPACE_SELECTION_QUICKLOOK_MODAL_ID = "workspace.selection.quicklook";
export const WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM = "entityType";
export const WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM = "entityId";
export const WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM = "entityRevisionId";
export const WORKSPACE_ENTITY_LIGHTBOX_PARAM_KEYS = [
  WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM,
  WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM,
  WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM,
] as const;

export const WORKSPACE_FILE_LIGHTBOX_MODAL_ID = WORKSPACE_ENTITY_LIGHTBOX_MODAL_ID;
export const WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM = WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM;
export const WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS = WORKSPACE_ENTITY_LIGHTBOX_PARAM_KEYS;

const LIGHTBOX_LOCKED_ARROW_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.85rem" };

function lightboxOriginMotion(rect: WorkspaceEntitySourceRect | null, reducedMotion: boolean) {
  if (reducedMotion || rect == null || typeof window === "undefined") {
    return undefined;
  }
  const sourceCenterX = rect.left + rect.width / 2;
  const sourceCenterY = rect.top + rect.height / 2;
  const viewportCenterX = window.innerWidth / 2;
  const viewportCenterY = window.innerHeight / 2;
  const sourceScale = Math.max(0.08, Math.min(0.32, Math.min(rect.width / Math.max(window.innerWidth * 0.72, 1), rect.height / Math.max(window.innerHeight * 0.68, 1))));
  return {
    initial: {
      opacity: 0.72,
      x: sourceCenterX - viewportCenterX,
      y: sourceCenterY - viewportCenterY,
      scale: sourceScale,
      filter: "blur(1px)",
    },
    animate: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      filter: "blur(0px)",
    },
    exit: {
      opacity: 0,
      scale: 0.96,
    },
    transition: {
      type: "spring",
      stiffness: 420,
      damping: 34,
      mass: 0.8,
    },
  } as const;
}

function captureLightboxKeyboardEvent(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}

function splitFilePath(fileName: string): { dir: string | null; base: string } {
  const normalized = fileName.trim();
  if (!normalized.includes("/")) return { dir: null, base: normalized };
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length === 0) return { dir: null, base: normalized };
  return {
    dir: parts.slice(0, -1).join("/"),
    base: parts[parts.length - 1] ?? normalized,
  };
}

export type WorkspaceFileLightboxFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  entityMetadata?: unknown;
};

export type WorkspaceEntityLightboxItem = {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  file?: WorkspaceFileLightboxFile;
  meta?: Record<string, unknown>;
};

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
  cards?: unknown[];
};

export function workspaceEntityLightboxItemFromFile(file: WorkspaceFileLightboxFile): WorkspaceEntityLightboxItem {
  return {
    entity: { entityType: "center.file", entityId: file.id },
    label: splitFilePath(file.fileName).base || file.fileName,
    path: buildWorkspaceFilePath(file.id),
    file,
    meta: {
      fileName: file.fileName,
      contentType: file.contentType,
      size: file.size,
      ...(file.entityMetadata ? { entityMetadata: file.entityMetadata } : {}),
    },
  };
}

export function workspaceEntityLightboxItemFromSelection(item: WorkspaceSelectionItem): WorkspaceEntityLightboxItem | null {
  const entity = normalizeWorkspaceEntityReference({
    entityType: item.entityType,
    entityId: item.entityId,
    revisionId: typeof item.meta?.revisionId === "string" ? item.meta.revisionId : undefined,
  });
  if (!entity.entityType || !entity.entityId) {
    return null;
  }
  const fileName = typeof item.meta?.fileName === "string" ? item.meta.fileName : "";
  const contentType = typeof item.meta?.contentType === "string" ? item.meta.contentType : "";
  const size = typeof item.meta?.size === "number" ? item.meta.size : 0;
  const file = entity.entityType === "center.file" && fileName && contentType
    ? {
        id: entity.entityId,
        fileName,
        contentType,
        size,
        entityMetadata: item.meta?.entityMetadata,
      }
    : undefined;
  return {
    entity,
    label: item.label,
    path: item.path,
    text: item.text,
    file,
    meta: item.meta,
  };
}

function normalizeRenderedWorkspaceEntityCard(card: unknown): RenderedWorkspaceEntityCard | null {
  if (!card || typeof card !== "object") return null;
  const rawCard = card as Record<string, unknown>;
  const rawEntity = rawCard.entity;
  if (!rawEntity || typeof rawEntity !== "object") return null;
  const entityRecord = rawEntity as Record<string, unknown>;
  const entityType = typeof entityRecord.entityType === "string" ? entityRecord.entityType : "";
  const entityId = typeof entityRecord.entityId === "string" ? entityRecord.entityId : "";
  const title = typeof rawCard.title === "string" ? rawCard.title : "";
  if (!entityType.trim() || !entityId.trim() || !title.trim()) return null;
  return {
    entity: normalizeWorkspaceEntityReference({
      entityType,
      entityId,
      revisionId: typeof entityRecord.revisionId === "string" ? entityRecord.revisionId : undefined,
    }),
    rendererId: typeof rawCard.rendererId === "string" ? rawCard.rendererId : "center.entity.card",
    title,
    subtitle: typeof rawCard.subtitle === "string" ? rawCard.subtitle : undefined,
    body: typeof rawCard.body === "string" ? rawCard.body : undefined,
    status: typeof rawCard.status === "string" ? rawCard.status : undefined,
    path: typeof rawCard.path === "string" ? rawCard.path : undefined,
    data: rawCard.data && typeof rawCard.data === "object" && !Array.isArray(rawCard.data)
      ? (rawCard.data as Record<string, unknown>)
      : undefined,
  };
}

export function useWorkspaceFileLightboxRenderer({
  modalId,
  modal,
  file,
  files,
  fileIndex,
  onNavigateFile,
  navigate,
  currentFolder: _currentFolder,
  contractSessionId,
}: {
  modalId: string;
  modal: Pick<UseModalResult, "isOpen" | "open" | "replace" | "close">;
  file: WorkspaceFileLightboxFile | null;
  files?: WorkspaceFileLightboxFile[];
  fileIndex?: number;
  onNavigateFile?: (file: WorkspaceFileLightboxFile, index: number) => void;
  navigate: (pathname: string, search?: string) => void;
  currentFolder: string;
  contractSessionId?: string | null;
}) {
  const entityItem = file ? workspaceEntityLightboxItemFromFile(file) : null;
  const entityItems = useMemo(
    () => (files ?? (file ? [file] : [])).map(workspaceEntityLightboxItemFromFile),
    [file, files],
  );
  const onNavigateEntity = useCallback(
    (item: WorkspaceEntityLightboxItem, index: number) => {
      if (item.file) {
        onNavigateFile?.(item.file, index);
      }
    },
    [onNavigateFile],
  );
  useWorkspaceEntityLightboxRenderer({
    modalId,
    modal,
    item: entityItem,
    items: entityItems,
    itemIndex: fileIndex,
    onNavigateEntity,
    navigate,
    currentFolder: _currentFolder,
    contractSessionId,
  });
}

export function useWorkspaceEntityLightboxRenderer({
  modalId,
  modal,
  item,
  items,
  itemIndex,
  onNavigateEntity,
  navigate,
  currentFolder,
  contractSessionId,
}: {
  modalId: string;
  modal: Pick<UseModalResult, "isOpen" | "open" | "replace" | "close">;
  item: WorkspaceEntityLightboxItem | null;
  items?: WorkspaceEntityLightboxItem[];
  itemIndex?: number;
  onNavigateEntity?: (item: WorkspaceEntityLightboxItem, index: number) => void;
  navigate: (pathname: string, search?: string) => void;
  currentFolder?: string;
  contractSessionId?: string | null;
}) {
  const renderLightbox = useCallback(
    () =>
      modal.isOpen && item != null ? (
        <WorkspaceEntityLightbox
          item={item}
          items={items}
          itemIndex={itemIndex}
          onNavigateEntity={onNavigateEntity}
          onClose={modal.close}
          navigate={navigate}
          currentFolder={currentFolder ?? WORKSPACE_FILES_ROOT_FOLDER}
          contractSessionId={contractSessionId}
        />
      ) : null,
    [
      contractSessionId,
      currentFolder,
      item,
      itemIndex,
      items,
      modal.close,
      modal.isOpen,
      navigate,
      onNavigateEntity,
    ],
  );
  useWorkspaceModalRenderer(modalId, renderLightbox);
}

export function useOptionalWorkspaceEntityLightboxRenderer({
  modalId,
  modal,
  item,
  items,
  itemIndex,
  onNavigateEntity,
  navigate,
  currentFolder,
  contractSessionId,
}: {
  modalId: string;
  modal: Pick<UseModalResult, "isOpen" | "open" | "replace" | "close"> | null;
  item: WorkspaceEntityLightboxItem | null;
  items?: WorkspaceEntityLightboxItem[];
  itemIndex?: number;
  onNavigateEntity?: (item: WorkspaceEntityLightboxItem, index: number) => void;
  navigate: (pathname: string, search?: string) => void;
  currentFolder?: string;
  contractSessionId?: string | null;
}) {
  const renderLightbox = useCallback(
    () =>
      modal?.isOpen && item != null ? (
        <WorkspaceEntityLightbox
          item={item}
          items={items}
          itemIndex={itemIndex}
          onNavigateEntity={onNavigateEntity}
          onClose={modal.close}
          navigate={navigate}
          currentFolder={currentFolder ?? WORKSPACE_FILES_ROOT_FOLDER}
          contractSessionId={contractSessionId}
        />
      ) : null,
    [
      contractSessionId,
      currentFolder,
      item,
      itemIndex,
      items,
      modal,
      navigate,
      onNavigateEntity,
    ],
  );
  return useOptionalWorkspaceModalRenderer(modalId, renderLightbox);
}

export function WorkspaceEntityLightbox({
  item,
  items,
  itemIndex,
  onNavigateEntity,
  onClose,
  navigate,
  currentFolder: _currentFolder,
  contractSessionId,
}: {
  item: WorkspaceEntityLightboxItem | null;
  items?: WorkspaceEntityLightboxItem[];
  itemIndex?: number;
  onNavigateEntity?: (item: WorkspaceEntityLightboxItem, index: number) => void;
  onClose: () => void;
  navigate: (pathname: string, search?: string) => void;
  currentFolder: string;
  contractSessionId?: string | null;
}) {
  const reducedMotion = useReducedMotion();
  const galleryItems = items?.length ? items : item ? [item] : [];
  const matchedIndex = item == null
    ? -1
    : galleryItems.findIndex((entry) =>
        entry.entity.entityType === item.entity.entityType &&
        entry.entity.entityId === item.entity.entityId &&
        (entry.entity.revisionId ?? "") === (item.entity.revisionId ?? ""));
  const requestedIndex = typeof itemIndex === "number" ? itemIndex : matchedIndex;
  const currentIndex = galleryItems.length > 0
    ? Math.min(Math.max(requestedIndex >= 0 ? requestedIndex : 0, 0), galleryItems.length - 1)
    : -1;
  const activeItem = currentIndex >= 0 ? galleryItems[currentIndex] ?? item : item;
  const hasGallery = galleryItems.length > 1;
  const canNavigateGallery = hasGallery && currentIndex >= 0;
  const [sourceRect, setSourceRect] = useState<WorkspaceEntitySourceRect | null>(() =>
    activeItem ? readWorkspaceEntitySourceRect(activeItem.entity) : null,
  );

  function navigateGallery(offset: -1 | 1) {
    if (!canNavigateGallery) return;
    const nextIndex = (currentIndex + offset + galleryItems.length) % galleryItems.length;
    const nextItem = galleryItems[nextIndex];
    if (nextItem) onNavigateEntity?.(nextItem, nextIndex);
  }

  useEffect(() => {
    if (activeItem == null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!LIGHTBOX_LOCKED_ARROW_KEYS.has(event.key)) {
        return;
      }
      captureLightboxKeyboardEvent(event);
      if (event.key === "ArrowLeft") {
        if (canNavigateGallery) navigateGallery(-1);
        return;
      }
      if (event.key === "ArrowRight" && canNavigateGallery) {
        navigateGallery(1);
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [activeItem, canNavigateGallery, currentIndex, galleryItems, onNavigateEntity]);

  useEffect(() => {
    if (activeItem == null) {
      setSourceRect(null);
      return;
    }
    setSourceRect(readWorkspaceEntitySourceRect(activeItem.entity));
  }, [activeItem?.entity.entityId, activeItem?.entity.entityType, activeItem?.entity.revisionId]);

  if (activeItem == null) {
    return null;
  }

  const entity = activeItem.entity;
  const title = activeItem.label?.trim() || entity.entityId || workspaceEntityTypeLabel(entity.entityType);
  const path = activeItem.path ?? buildWorkspaceEntityPath(entity);
  const openFullPage = path
    ? () => {
        const index = path.indexOf("?");
        navigate(index >= 0 ? path.slice(0, index) : path, index >= 0 ? path.slice(index) : "");
        onClose();
      }
    : null;

  return (
    <WorkspaceModalDialog
      open={true}
      onClose={onClose}
      ariaLabel={`Preview ${title}`}
      overlayStyle={{
        zIndex: 10010,
        padding: hasGallery ? "0.75rem 4.75rem" : "0.75rem",
        background: "rgba(2, 6, 23, 0.88)",
      }}
      panelStyle={{
        display: "flex",
        flexDirection: "column",
        gap: 0,
        padding: 0,
        maxWidth: "min(96vw, 58rem)",
        maxHeight: "min(92vh, 44rem)",
        width: "100%",
        minHeight: 0,
        borderRadius: "0.35rem",
        border: "1px solid #252528",
        background: "#0f0f11",
        overflow: "hidden",
      }}
      panelMotionProps={{
        layout: false,
        ...lightboxOriginMotion(sourceRect, Boolean(reducedMotion)),
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", padding: "0.45rem 0.55rem", borderBottom: "1px solid #1a1a1c" }}>
        <span style={{ flex: "1 1 8rem", minWidth: 0, fontSize: "0.86rem", fontWeight: 600, color: "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={title}>
          {title}
        </span>
        {hasGallery ? <span style={{ ...muted, fontSize: "0.76rem" }}>{currentIndex + 1} / {galleryItems.length}</span> : null}
        {openFullPage ? (
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            onClick={openFullPage}
            title={workspaceEntityFullPageActionLabel(entity.entityType)}
            icon={<FiExternalLink size={14} aria-hidden />}
          >
            Open
          </WorkspaceButton>
        ) : null}
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: "14rem", display: "flex", padding: "0.75rem", overflow: "auto" }}>
        {hasGallery ? (
          <LightboxNavigationButtons
            canGoPrevious={canNavigateGallery}
            canGoNext={canNavigateGallery}
            onPrevious={() => navigateGallery(-1)}
            onNext={() => navigateGallery(1)}
            panelMaxWidthRem={58}
          />
        ) : null}
        <WorkspaceEntityLightboxCard
          item={activeItem}
          path={path ?? undefined}
          contractSessionId={contractSessionId}
        />
      </div>
    </WorkspaceModalDialog>
  );
}

export function WorkspaceSelectionQuickLook({
  navigate: _navigate,
  contractSessionId: _contractSessionId,
}: {
  navigate: (pathname: string, search?: string) => void;
  contractSessionId?: string | null;
}) {
  // This preview surface is temporarily disabled because its current render path can
  // crash the entire protected workspace shell. The full-page entity/file views remain
  // the supported path until quick-look is rebuilt against the shared modal owners.
  return null;
}

function LightboxNavigationButtons({
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
  panelMaxWidthRem,
}: {
  canGoPrevious: boolean;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  panelMaxWidthRem: number;
}) {
  const outsideOffset = `max(0.75rem, calc(50vw - min(48vw, ${panelMaxWidthRem / 2}rem) - 3.25rem))`;
  const buttonStyle = (enabled: boolean, side: "left" | "right"): CSSProperties => ({
    position: "fixed",
    [side]: outsideOffset,
    top: "50%",
    zIndex: 10020,
    display: "grid",
    placeItems: "center",
    width: "2.5rem",
    height: "2.5rem",
    border: "1px solid rgba(148, 163, 184, 0.24)",
    borderRadius: "999px",
    background: enabled ? "rgba(2, 6, 23, 0.72)" : "rgba(2, 6, 23, 0.28)",
    color: enabled ? "#e2e8f0" : "rgba(148, 163, 184, 0.42)",
    cursor: enabled ? "pointer" : "default",
    transform: "translateY(-50%)",
  });
  return (
    <>
      <button
        type="button"
        aria-label="Previous entity"
        onClick={(event) => {
          event.stopPropagation();
          onPrevious();
        }}
        disabled={!canGoPrevious}
        style={buttonStyle(canGoPrevious, "left")}
      >
        <FiChevronLeft size={22} aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Next entity"
        onClick={(event) => {
          event.stopPropagation();
          onNext();
        }}
        disabled={!canGoNext}
        style={buttonStyle(canGoNext, "right")}
      >
        <FiChevronRight size={22} aria-hidden />
      </button>
    </>
  );
}

function WorkspaceEntityLightboxCard({
  item,
  path,
  contractSessionId,
}: {
  item: WorkspaceEntityLightboxItem;
  path?: string;
  contractSessionId?: string | null;
}) {
  if (item.entity.entityType === "center.file") {
    return (
      <div style={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
        <WorkspaceFileEntitySurface
          entity={{ ...item.entity, isNew: false }}
          file={item.file ?? null}
          text={item.text}
          contractSessionId={contractSessionId}
        />
      </div>
    );
  }

  return <WorkspaceEntityLightboxGenericCard item={item} path={path} />;
}

function WorkspaceEntityLightboxGenericCard({
  item,
  path,
}: {
  item: WorkspaceEntityLightboxItem;
  path?: string;
}) {
  const cardQuery = useActionQuery<
    "center.workspace.entityReferences.renderCards",
    { entities: { entityType: string; entityId: string; revisionId?: string }[] },
    WorkspaceEntityCardsRenderPayload
  >("center.workspace.entityReferences.renderCards", {
    entities: [item.entity],
  });
  const card = normalizeRenderedWorkspaceEntityCard(cardQuery.data?.cards?.[0]);

  if (cardQuery.isLoading && !card) {
    return <WorkspaceInlineLoading label="Loading entity" style={{ margin: "auto" }} />;
  }

  return (
    <WorkspaceEntityCardWidget
      entity={card?.entity ?? item.entity}
      rendererId={card?.rendererId}
      title={card?.title ?? item.label ?? item.entity.entityId}
      subtitle={card?.subtitle ?? workspaceEntityTypeLabel(item.entity.entityType)}
      body={card?.body ?? item.text}
      status={card?.status}
      path={card?.path ?? path}
      data={card?.data}
    />
  );
}

export function WorkspaceFileLightbox({
  file,
  files,
  fileIndex,
  onNavigateFile,
  onClose,
  navigate,
  currentFolder: _currentFolder,
  contractSessionId,
  galleryLabel: _galleryLabel,
}: {
  file: WorkspaceFileLightboxFile | null;
  files?: WorkspaceFileLightboxFile[];
  fileIndex?: number;
  onNavigateFile?: (file: WorkspaceFileLightboxFile, index: number) => void;
  onClose: () => void;
  navigate: (pathname: string, search?: string) => void;
  /** Folder path used to restore Files-browser search when opening Details (not the literal route segment). */
  currentFolder: string;
  contractSessionId?: string | null;
  galleryLabel?: string;
}) {
  const entityItem = file ? workspaceEntityLightboxItemFromFile(file) : null;
  const entityItems = useMemo(
    () => (files ?? (file ? [file] : [])).map(workspaceEntityLightboxItemFromFile),
    [file, files],
  );
  const activeIndex = typeof fileIndex === "number" ? fileIndex : entityItem
    ? entityItems.findIndex((item) => item.entity.entityId === entityItem.entity.entityId)
    : -1;
  return (
    <WorkspaceEntityLightbox
      item={entityItem}
      items={entityItems}
      itemIndex={activeIndex >= 0 ? activeIndex : undefined}
      onNavigateEntity={(item, index) => {
        if (item.file) {
          onNavigateFile?.(item.file, index);
        }
      }}
      onClose={onClose}
      navigate={navigate}
      currentFolder={WORKSPACE_FILES_ROOT_FOLDER}
      contractSessionId={contractSessionId}
    />
  );
}
