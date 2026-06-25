import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { FiExternalLink } from "react-icons/fi";

import { AgentChatMarkdownContent } from "./WorkspaceAgentChatPanel.js";
import {
  WorkspaceEntityBoundary,
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import {
  WORKSPACE_ENTITY_MODAL_ID,
  WORKSPACE_ENTITY_MODAL_ID_PARAM,
  WORKSPACE_ENTITY_MODAL_REVISION_PARAM,
  WORKSPACE_ENTITY_MODAL_TYPE_PARAM,
  useOptionalOpenWorkspaceEntityModal,
} from "./WorkspaceEntityModal.js";
import { useOptionalWorkspaceOpenSplitPage } from "./WorkspaceNavigationContext.js";
import {
  WorkspaceFileTileVisual,
  type WorkspaceFileTileVisualPreviewVariant,
  type WorkspaceFileTileVisualVideoMode,
} from "./WorkspaceFileTileVisual.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceEntityMetadataTable } from "./WorkspaceEntityMetadataTable.js";
import {
  buildWorkspaceEntityPath,
  normalizeWorkspaceEntityType,
  workspaceEntityFullPageActionLabel,
  workspaceEntityTypeLabel,
} from "./workspaceEntityRegistry.js";
import { buildWorkspaceEntitySelectionDescriptor, useOptionalSelection } from "../visual-lab/selection.js";
import {
  selectionDataAttributes,
  VISUAL_LAB_SELECTABLE_CLASS_NAME,
} from "../visual-lab/selection-ui.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";

type WorkspaceEntityCardDensity = "low" | "medium" | "high";

type WorkspaceEntityCardMeasuredDensity = "micro" | WorkspaceEntityCardDensity;

type WorkspaceEntityCardMeasuredBounds = {
  width?: number;
  height?: number;
};

export type WorkspaceEntityActionDecoration = {
  id: string;
  ariaLabel: string;
  title?: string;
  icon: ReactNode;
  active?: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

export type WorkspaceEntityCardWidgetProps = {
  entity?: WorkspaceEntityReference;
  entityType?: string;
  entityId?: string;
  revisionId?: string;
  rendererId?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
  density?: WorkspaceEntityCardDensity;
  interactive?: boolean;
  decorations?: ReactNode;
  actionDecorations?: WorkspaceEntityActionDecoration[];
  headerClassName?: string;
  dragRequiresAlt?: boolean;
  onOpen?: () => void;
  onNavigate?: (path: string) => void;
  onThumbnailSelectStart?: () => void;
  previewVariant?: WorkspaceFileTileVisualPreviewVariant;
  videoPlaybackMode?: WorkspaceFileTileVisualVideoMode;
  viewportZoom?: number;
};

function rgba(rgb: string, alpha: number): string {
  return `rgba(${rgb}, ${alpha})`;
}

function entityAccentColor(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null): string {
  const key = `${props.rendererId ?? ""} ${entity?.entityType ?? props.entityType ?? ""}`;
  if (key.includes("document") || key.includes("form")) return "56, 189, 248";
  if (key.includes("file") || key.includes("folder")) return "167, 139, 250";
  if (key.includes("object") || key.includes("asset")) return "34, 211, 238";
  if (key.includes("chat") || key.includes("agent")) return "52, 211, 153";
  if (key.includes("request")) return "251, 191, 36";
  if (key.includes("query")) return "45, 212, 191";
  if (key.includes("widget")) return "244, 114, 182";
  return "34, 211, 238";
}

function workspaceEntityCardMeasuredDensityForBounds(
  bounds: WorkspaceEntityCardMeasuredBounds | null | undefined,
): WorkspaceEntityCardMeasuredDensity {
  const width = typeof bounds?.width === "number" && Number.isFinite(bounds.width) ? bounds.width : 0;
  const height = typeof bounds?.height === "number" && Number.isFinite(bounds.height) ? bounds.height : 0;
  if (width <= 0 || height <= 0) {
    return "low";
  }
  if (width < 160 || height < 82) {
    return "micro";
  }
  if (width < 220 || height < 118) {
    return "low";
  }
  if (width >= 300 && height >= 170) {
    return "high";
  }
  return "medium";
}

function workspaceEntityCardFontScaleForViewportZoom(zoom: number | undefined): number {
  if (typeof zoom !== "number" || !Number.isFinite(zoom) || zoom <= 1) {
    return 1;
  }
  return Math.max(0.5, Math.min(1, 1 / zoom));
}

type EntityThumbnailFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  directPreviewUrl?: string;
};

function readEntityThumbnailFiles(value: unknown): EntityThumbnailFile[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry): EntityThumbnailFile[] => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const fileName = typeof record.fileName === "string" ? record.fileName : "";
    const contentType = typeof record.contentType === "string" ? record.contentType : "";
    const size = typeof record.size === "number" && Number.isFinite(record.size) ? record.size : 0;
    const directPreviewUrl = typeof record.directPreviewUrl === "string" ? record.directPreviewUrl.trim() : "";
    if (!id || !fileName) {
      return [];
    }
    return [{ id, fileName, contentType, size, ...(directPreviewUrl ? { directPreviewUrl } : {}) }];
  });
}

function isAssetEntityCard(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null): boolean {
  const entityType = normalizeWorkspaceEntityType(entity?.entityType ?? props.entityType ?? "");
  const kind = typeof props.data?.kind === "string" ? props.data.kind : undefined;
  return (
    props.rendererId === "builtin-entity-card-asset" ||
    entityType === "center.asset" ||
    kind === "object" ||
    kind === "character" ||
    kind === "environment"
  );
}

function isFileEntityCard(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null): boolean {
  const normalizedType = normalizeWorkspaceEntityType(entity?.entityType ?? props.entityType ?? "");
  return normalizedType === "center.file" || normalizedType === "file" || props.rendererId === "builtin-entity-card-file";
}

function isChatEntityCard(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null): boolean {
  const normalizedType = normalizeWorkspaceEntityType(entity?.entityType ?? props.entityType ?? "");
  return (
    normalizedType === "center.chat" ||
    props.rendererId === "builtin-entity-card-chat"
  );
}

function entityDataString(data: Record<string, unknown> | undefined, key: string): string {
  const value = data?.[key];
  return typeof value === "string" ? value.trim() : "";
}

function entityDataNumber(data: Record<string, unknown> | undefined, key: string): number | null {
  const value = data?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

type WorkspaceChatEntityPreviewLine = {
  role?: string;
  text: string;
};

function readChatPreviewLines(value: unknown): WorkspaceChatEntityPreviewLine[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry): WorkspaceChatEntityPreviewLine[] => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const record = entry as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text.trim() : "";
    if (!text) {
      return [];
    }
    return [{
      role: typeof record.role === "string" ? record.role.trim() : undefined,
      text,
    }];
  });
}

function fileEntityPreviewFile(
  props: WorkspaceEntityCardWidgetProps,
  entity: WorkspaceEntityReference | null,
  thumbnailFiles: EntityThumbnailFile[],
): EntityThumbnailFile | null {
  if (!isFileEntityCard(props, entity)) {
    return null;
  }
  const candidate = thumbnailFiles[0] ?? {
    id: entity?.entityId ?? props.entityId ?? "",
    fileName: typeof props.data?.fileName === "string" ? props.data.fileName : props.title ?? "",
    contentType: typeof props.data?.contentType === "string" ? props.data.contentType : props.subtitle ?? "",
    size: typeof props.data?.size === "number" && Number.isFinite(props.data.size) ? props.data.size : 0,
    directPreviewUrl: typeof props.data?.directPreviewUrl === "string" ? props.data.directPreviewUrl.trim() : "",
  };
  const contentType = candidate.contentType.trim().toLowerCase();
  if (!candidate.id.trim() || !candidate.fileName.trim()) {
    return null;
  }
  if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
    return null;
  }
  return candidate;
}

function normalizeAssetKind(value: unknown): "character" | "environment" | "object" | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase().split(/[·:]/, 1)[0]?.trim() ?? "";
  if (normalized === "character") return "character";
  if (normalized === "environment") return "environment";
  if (normalized === "object" || normalized === "asset") return "object";
  return null;
}

function assetKindTitlePrefix(kind: unknown): string | null {
  const normalized = normalizeAssetKind(kind);
  if (normalized === "character") return "Character";
  if (normalized === "environment") return "Environment";
  if (normalized === "object") return "Asset";
  return null;
}

function entityCardDisplayTitle(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null, title: string) {
  const prefix = isAssetEntityCard(props, entity) ? assetKindTitlePrefix(props.data?.kind ?? props.subtitle) : null;
  if (!prefix) return title;
  const marker = `${prefix}:`;
  return title.toLowerCase().startsWith(marker.toLowerCase())
    ? title.slice(marker.length).trim() || title
    : title;
}

function entityCardTypeLabel(props: WorkspaceEntityCardWidgetProps, entity: WorkspaceEntityReference | null): string {
  const assetPrefix = isAssetEntityCard(props, entity)
    ? assetKindTitlePrefix(props.data?.kind ?? props.subtitle ?? props.status)
    : null;
  if (assetPrefix) return assetPrefix;
  const normalizedType = normalizeWorkspaceEntityType(entity?.entityType ?? props.entityType ?? "");
  if (normalizedType === "center.file" || normalizedType === "file") {
    const dataContentType = typeof props.data?.contentType === "string" ? props.data.contentType.trim() : "";
    if (dataContentType.includes("/")) return dataContentType;
    if (typeof props.body === "string" && props.body.includes("/")) return props.body;
  }
  if (props.status?.trim()) return props.status.trim();
  const subtitleType = props.subtitle?.split("·")[0]?.trim();
  if (subtitleType) return subtitleType;
  const entityType = entity?.entityType ?? props.entityType ?? "";
  const label = entityType ? workspaceEntityTypeLabel(entityType) : "";
  return label || props.rendererId?.trim() || "Entity";
}

function normalizedEntityFromProps(props: WorkspaceEntityCardWidgetProps): WorkspaceEntityReference | null {
  if (props.entity?.entityType && props.entity.entityId) {
    return normalizeWorkspaceEntityReference(props.entity);
  }
  if (props.entityType && props.entityId) {
    return normalizeWorkspaceEntityReference({
      entityType: props.entityType,
      entityId: props.entityId,
      revisionId: props.revisionId,
    });
  }
  return null;
}

function fallbackPath(entity: WorkspaceEntityReference | null, path: string | undefined): string | undefined {
  if (path) {
    return path;
  }
  return entity ? buildWorkspaceEntityPath(entity) ?? undefined : undefined;
}

function openWorkspacePath(path: string, onNavigate: ((path: string) => void) | undefined) {
  if (onNavigate) {
    onNavigate(path);
    return;
  }
  if (typeof window === "undefined") {
    return;
  }
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function openWorkspaceEntityModalPath(entity: WorkspaceEntityReference, onNavigate: ((path: string) => void) | undefined) {
  if (typeof window === "undefined") {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("modal", WORKSPACE_ENTITY_MODAL_ID);
  url.searchParams.set(WORKSPACE_ENTITY_MODAL_TYPE_PARAM, entity.entityType);
  url.searchParams.set(WORKSPACE_ENTITY_MODAL_ID_PARAM, entity.entityId);
  if (entity.revisionId) {
    url.searchParams.set(WORKSPACE_ENTITY_MODAL_REVISION_PARAM, entity.revisionId);
  } else {
    url.searchParams.delete(WORKSPACE_ENTITY_MODAL_REVISION_PARAM);
  }
  openWorkspacePath(`${url.pathname}${url.search}`, onNavigate);
}

function splitWorkspacePath(path: string): { pathname: string; search: string } {
  if (typeof window === "undefined") {
    const [pathname = path, search = ""] = path.split("?", 2);
    return { pathname, search: search ? `?${search}` : "" };
  }
  const url = new URL(path, window.location.href);
  return { pathname: url.pathname, search: url.search };
}

function WorkspaceEntityThumbnailGrid({
  files,
  compact,
  isAuthReady,
  isAuthenticated,
  onThumbnailSelectStart,
  previewVariant,
}: {
  files: EntityThumbnailFile[];
  compact: boolean;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  onThumbnailSelectStart?: () => void;
  previewVariant?: WorkspaceFileTileVisualPreviewVariant;
}) {
  const selectionContext = useOptionalSelection();
  if (files.length === 0) {
    return null;
  }
  const visibleLimit = compact ? 4 : 48;
  const visibleFiles = files.slice(0, visibleLimit);
  const remainingCount = files.length - visibleFiles.length;
  const tileSize = compact ? "3.05em" : "4.4em";
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fill, minmax(${tileSize}, 1fr))`,
        gridAutoRows: tileSize,
        gap: compact ? "0.32em" : "0.42em",
        minWidth: 0,
        minHeight: 0,
        width: "100%",
        height: "100%",
        alignContent: "center",
        alignItems: "center",
        overflowY: !compact ? "auto" : undefined,
        paddingRight: !compact ? "0.1em" : undefined,
      }}
    >
      {visibleFiles.map((file, index) => {
        const showOverflow = remainingCount > 0 && index === visibleFiles.length - 1;
        const selection = buildWorkspaceEntitySelectionDescriptor({
          entity: { entityType: "center.file", entityId: file.id },
          label: file.fileName,
          context: "Workspace entity card thumbnail",
          summary: file.contentType,
          meta: {
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
          },
        });
        const isSelected = selectionContext?.isSelected(selection.key) ?? false;
        return (
          <button
            key={file.id}
            type="button"
            className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} nodrag nopan`}
            data-selected={isSelected}
            {...selectionDataAttributes(selection)}
            title={file.fileName}
            onPointerDownCapture={(event) => {
              event.stopPropagation();
              onThumbnailSelectStart?.();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUpCapture={(event) => {
              event.stopPropagation();
              onThumbnailSelectStart?.();
            }}
            onPointerUp={(event) => event.stopPropagation()}
            onMouseDownCapture={(event) => {
              event.stopPropagation();
              onThumbnailSelectStart?.();
            }}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onThumbnailSelectStart?.();
              if (workspaceSelectionModifierIntent(event).isAdditiveClick) {
                selectionContext?.toggleSelection(selection);
              } else {
                selectionContext?.replaceSelections([selection]);
              }
            }}
            style={{
              position: "relative",
              display: "grid",
              placeItems: "center",
              minWidth: 0,
              width: "100%",
              height: "100%",
              padding: 0,
              border: isSelected ? "1px solid rgba(212, 212, 216, 0.64)" : "1px solid rgba(148, 163, 184, 0.22)",
              borderRadius: compact ? "0.5em" : "0.62em",
              overflow: "hidden",
              background: "rgba(15, 23, 42, 0.44)",
              cursor: "pointer",
            }}
          >
            <WorkspaceFileTileVisual
              fileId={file.id}
              fileName={file.fileName}
              contentType={file.contentType}
              size={file.size}
              iconScale={compact ? 1.02 : 1.22}
              isAuthReady={isAuthReady}
              isAuthenticated={isAuthenticated}
              previewVariant={previewVariant}
            />
            {showOverflow ? (
              <span
                aria-label={`${remainingCount} more image${remainingCount === 1 ? "" : "s"}`}
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                  color: "var(--workspace-text)",
                  fontSize: compact ? "0.72em" : "0.82em",
                  fontWeight: 800,
                  background: "rgba(2, 6, 23, 0.62)",
                  WebkitBackdropFilter: "blur(2px)",
                  backdropFilter: "blur(2px)",
                }}
              >
                +{remainingCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function WorkspaceEntityFileMediaPreview({
  file,
  compact,
  minimal,
  isAuthReady,
  isAuthenticated,
  previewVariant,
  videoPlaybackMode,
}: {
  file: EntityThumbnailFile;
  compact: boolean;
  minimal?: boolean;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  previewVariant?: WorkspaceFileTileVisualPreviewVariant;
  videoPlaybackMode?: WorkspaceFileTileVisualVideoMode;
}) {
  return (
    <div
      style={{
        width: "100%",
        minWidth: 0,
        minHeight: 0,
        height: "100%",
        border: minimal ? 0 : "1px solid rgba(148, 163, 184, 0.22)",
        borderRadius: minimal ? "inherit" : compact ? "0.55em" : "0.72em",
        overflow: "hidden",
        background: "transparent",
      }}
    >
      <WorkspaceFileTileVisual
        fileId={file.id}
        fileName={file.fileName}
        contentType={file.contentType}
        size={file.size}
        iconScale={2.2}
        isAuthReady={isAuthReady}
        isAuthenticated={isAuthenticated}
        directPreviewUrl={file.directPreviewUrl}
        frame="bare"
        mediaFit="cover"
        previewVariant={previewVariant}
        videoMode={videoPlaybackMode}
      />
    </div>
  );
}

function EntityCardShell({
  entity,
  title,
  body,
  path,
  compact,
  accentColor,
  onOpen,
  onInspect,
  draggable,
  dragRequiresAlt,
  minimal,
  onHoverChange,
  onFocusWithinChange,
  rootRef,
  bareMedia,
  fontScale,
  children,
}: {
  entity: WorkspaceEntityReference | null;
  title: string;
  body?: string;
  path?: string;
  compact: boolean;
  accentColor: string;
  onOpen?: () => void;
  onInspect?: () => void;
  draggable?: boolean;
  dragRequiresAlt?: boolean;
  minimal?: boolean;
  onHoverChange?: (hovered: boolean) => void;
  onFocusWithinChange?: (focused: boolean) => void;
  rootRef?: (node: HTMLElement | null) => void;
  bareMedia?: boolean;
  fontScale: number;
  children: ReactNode;
}) {
  const interactive = Boolean(onOpen);
  const dragSource = draggable ? "workspace.entity-card" : undefined;
  const style: CSSProperties = {
    display: "grid",
    gap: minimal ? 0 : "0.35em",
    minWidth: 0,
    minHeight: 0,
    boxSizing: "border-box",
    gridTemplateRows: "minmax(0, 1fr) auto",
    alignContent: "stretch",
    width: "100%",
    height: "100%",
    position: "relative",
    isolation: "isolate",
    overflow: "hidden",
    fontSize: `${fontScale}rem`,
    border: bareMedia
      ? 0
      : minimal
        ? "1px solid rgba(161, 161, 170, 0.38)"
        : `1px solid ${rgba(accentColor, compact ? 0.26 : 0.32)}`,
    borderRadius: minimal ? "0.42em" : compact ? "0.7em" : "0.9em",
    background: bareMedia
      ? "transparent"
      : minimal
      ? "linear-gradient(180deg, rgba(39,39,42,0.94), rgba(24,24,27,0.94))"
      : [
          "linear-gradient(180deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.045) 32%, rgba(255,255,255,0.015) 100%)",
          `radial-gradient(circle at 14% 0%, ${rgba(accentColor, 0.24)} 0%, transparent 42%)`,
          `linear-gradient(135deg, ${rgba(accentColor, 0.11)} 0%, rgba(15,23,42,0.44) 42%, rgba(2,6,23,0.36) 100%)`,
        ].join(", "),
    backgroundColor: bareMedia ? "transparent" : minimal ? "rgba(24, 24, 27, 0.94)" : "rgba(8, 13, 24, 0.42)",
    boxShadow: bareMedia
      ? "none"
      : minimal
      ? "0 0 0 1px rgba(255,255,255,0.055), 0 8px 18px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.07)"
      : [
          "inset 0 1px 0 rgba(255,255,255,0.18)",
          "inset 0 -1px 0 rgba(15,23,42,0.55)",
          `0 0 0 1px ${rgba(accentColor, 0.08)}`,
          compact ? "0 10px 24px rgba(0,0,0,0.18)" : "0 18px 44px rgba(0,0,0,0.24)",
        ].join(", "),
    WebkitBackdropFilter: minimal ? undefined : "blur(16px) saturate(1.35)",
    backdropFilter: minimal ? undefined : "blur(16px) saturate(1.35)",
    padding: minimal ? 0 : compact ? "0.58em 0.7em" : "0.78em 0.9em",
    cursor: draggable ? "grab" : interactive ? "pointer" : undefined,
  };
  const onKeyDown = interactive
    ? (event: KeyboardEvent<HTMLElement>) => {
        if (event.key !== "Enter" && event.key !== " ") {
          return;
        }
        event.preventDefault();
        onOpen?.();
      }
    : undefined;
  const onDoubleClick = onInspect
    ? (event: MouseEvent<HTMLElement>) => {
        event.preventDefault();
        event.stopPropagation();
        onInspect();
      }
    : undefined;
  const onBlurCapture = onFocusWithinChange
    ? (event: FocusEvent<HTMLElement>) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          onFocusWithinChange(false);
        }
      }
    : undefined;
  const content = (
    <>
      {!minimal ? (
        <>
          <span
            aria-hidden
            style={{
              position: "absolute",
              pointerEvents: "none",
              inset: "1px",
              borderRadius: compact ? "0.62em" : "0.82em",
              background:
                "linear-gradient(160deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.05) 24%, transparent 58%)",
              opacity: 0.8,
            }}
          />
          <span
            aria-hidden
            style={{
              position: "absolute",
              pointerEvents: "none",
              right: "-12%",
              bottom: "-42%",
              width: "42%",
              aspectRatio: "1",
              borderRadius: "999px",
              background: `radial-gradient(circle, ${rgba(accentColor, 0.2)} 0%, transparent 68%)`,
              filter: "blur(2px)",
            }}
          />
        </>
      ) : null}
      {children}
    </>
  );

  if (!entity) {
    return (
      <article
        className="center-workspace-entity-card-shell"
        style={style}
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? `Open ${title}` : undefined}
        onClick={onOpen}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onPointerEnter={onHoverChange ? () => onHoverChange(true) : undefined}
        onPointerLeave={onHoverChange ? () => onHoverChange(false) : undefined}
        onFocusCapture={onFocusWithinChange ? () => onFocusWithinChange(true) : undefined}
        onBlurCapture={onBlurCapture}
        ref={rootRef}
      >
        {content}
      </article>
    );
  }

  return (
    <WorkspaceEntityBoundary
      entity={entity}
      label={title}
      path={path}
      text={body}
      source={dragSource}
      as="article"
      className="center-workspace-entity-card-shell"
      style={style}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Open ${title}` : undefined}
      draggable={draggable}
      dragRequiresAlt={dragRequiresAlt}
      onClick={onOpen}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onPointerEnter={onHoverChange ? () => onHoverChange(true) : undefined}
      onPointerLeave={onHoverChange ? () => onHoverChange(false) : undefined}
      onFocusCapture={onFocusWithinChange ? () => onFocusWithinChange(true) : undefined}
      onBlurCapture={onBlurCapture}
      rootRef={rootRef}
    >
      {content}
    </WorkspaceEntityBoundary>
  );
}

function roundedEntityCardBounds(element: HTMLElement): WorkspaceEntityCardMeasuredBounds | null {
  const rect = element.getBoundingClientRect();
  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  if (width <= 0 || height <= 0) {
    return null;
  }
  return { width, height };
}

function useMeasuredEntityCardBounds(): [
  WorkspaceEntityCardMeasuredBounds | null,
  (node: HTMLElement | null) => void,
] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [bounds, setBounds] = useState<WorkspaceEntityCardMeasuredBounds | null>(null);
  const rootRef = useCallback((node: HTMLElement | null) => {
    setElement(node);
  }, []);

  useEffect(() => {
    if (!element) {
      setBounds(null);
      return;
    }

    const update = () => {
      const next = roundedEntityCardBounds(element);
      setBounds((current) => {
        if (current?.width === next?.width && current?.height === next?.height) {
          return current;
        }
        return next;
      });
    };

    update();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [bounds, rootRef];
}

function WorkspaceChatEntityCardPreview({
  title,
  body,
  data,
  density,
  accentColor,
}: {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  density: WorkspaceEntityCardMeasuredDensity;
  accentColor: string;
}) {
  const minimal = density === "low" || density === "micro";
  const status = entityDataString(data, "chatStatus") || entityDataString(data, "status");
  const model = entityDataString(data, "model");
  const lastMessage =
    entityDataString(data, "lastError") ||
    entityDataString(data, "lastMessage") ||
    entityDataString(data, "prompt") ||
    body?.trim() ||
    "";
  const messageCount = entityDataNumber(data, "messageCount");
  const generatedImageCount = entityDataNumber(data, "generatedImageCount");
  const previewLines = readChatPreviewLines(data?.chatPreviewMessages);
  const hideSummary = data?.hideCanvasChatSummary === true;
  const lineLimit =
    density === "high" ? 5 :
      density === "medium" ? 3 :
        density === "low" ? 2 :
          0;
  const visibleLines = previewLines.length > 0 && lineLimit > 0 ? previewLines.slice(-lineLimit) : [];
  const statusParts = [
    status || "chat",
    messageCount != null ? `${messageCount} msg${messageCount === 1 ? "" : "s"}` : null,
    generatedImageCount != null && generatedImageCount > 0 ? `${generatedImageCount} image${generatedImageCount === 1 ? "" : "s"}` : null,
  ].filter(Boolean);
  const showSummary = density !== "micro" && !hideSummary;
  const showModel = Boolean(model && (density === "high" || (!minimal && density === "medium")));
  const previewRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const node = previewRef.current;
    if (!node) {
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [density, lastMessage, visibleLines.length]);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr) auto",
        alignContent: "stretch",
        gap: minimal ? "0.28em" : "0.42em",
        minWidth: 0,
        minHeight: 0,
        height: "100%",
        padding: minimal ? "0.5em" : undefined,
      }}
    >
      {showSummary ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.35em",
            minWidth: 0,
            color: "var(--workspace-text-muted)",
            fontSize: minimal ? "0.64em" : "0.7em",
            lineHeight: 1.2,
            textTransform: status ? "capitalize" : undefined,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={statusParts.join(" · ")}
        >
          <span
            aria-hidden
            style={{
              flex: "0 0 auto",
              width: "0.42em",
              height: "0.42em",
              borderRadius: "999px",
              background: `rgba(${accentColor}, ${status === "running" ? 0.96 : 0.58})`,
              boxShadow: status === "running" ? `0 0 0 3px rgba(${accentColor}, 0.14)` : undefined,
            }}
          />
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {statusParts.join(" · ")}
          </span>
        </div>
      ) : null}
      {density === "micro" ? (
        <div
          style={{
            minWidth: 0,
            color: "var(--workspace-text)",
            fontSize: "0.72em",
            fontWeight: 700,
            lineHeight: 1.25,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={title}
        >
          {title}
        </div>
      ) : (
        <div
          ref={previewRef}
          className="center-workspace-entity-card-chat-preview"
          style={{
            display: "grid",
            gap: visibleLines.length > 0 ? (minimal ? "0.35em" : "0.55em") : 0,
            minWidth: 0,
            minHeight: 0,
            overflow: "hidden",
            alignContent: "end",
          }}
        >
          {visibleLines.length > 0 ? (
            visibleLines.map((line, index) => (
              <div
                key={`${index}:${line.role ?? ""}`}
                className={[
                  "agent-chat__row",
                  line.role === "user" ? "agent-chat__row--user" : "agent-chat__row--assistant",
                ].join(" ")}
              >
                <div className="agent-chat__message">
                  <div className="agent-chat__bubble">
                    <AgentChatMarkdownContent text={line.text} user={line.role === "user"} />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div
              style={{
                color: "rgba(226, 232, 240, 0.82)",
                fontSize: minimal ? "0.7em" : "0.78em",
                lineHeight: 1.42,
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: density === "high" ? 4 : 2,
                overflow: "hidden",
                overflowWrap: "anywhere",
              }}
            >
              {lastMessage || "Waiting for the first message."}
            </div>
          )}
        </div>
      )}
      {showModel ? (
        <div
          style={{
            color: "var(--workspace-text-subtle)",
            fontSize: "0.66em",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
          title={model}
        >
          {model}
        </div>
      ) : null}
    </div>
  );
}

function WorkspaceDefaultEntityCardPreview({
  title,
  subtitle,
  body,
  density,
  typeLabel,
}: {
  title: string;
  subtitle?: string;
  body?: string;
  density: WorkspaceEntityCardMeasuredDensity;
  typeLabel: string;
}) {
  const compact = density === "low" || density === "micro";
  const previewText = body?.trim() || subtitle?.trim() || typeLabel;
  const bodyLineClamp =
    density === "high" ? 4 :
      density === "medium" ? 3 :
        1;
  return (
    <div
      style={{
        display: "grid",
        alignContent: compact ? "center" : "start",
        gap: compact ? "0.24em" : "0.38em",
        minWidth: 0,
        minHeight: 0,
        height: "100%",
        padding: compact ? "0.5em 0.58em" : undefined,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          minWidth: 0,
          color: "var(--workspace-text)",
          fontSize: compact ? "0.72em" : "0.84em",
          fontWeight: compact ? 720 : 760,
          lineHeight: compact ? 1.2 : 1.28,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={title}
      >
        {title}
      </div>
      {previewText ? (
        <div
          style={{
            color: "rgba(226, 232, 240, 0.82)",
            fontSize: compact ? "0.66em" : "0.76em",
            lineHeight: compact ? 1.28 : 1.42,
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: bodyLineClamp,
            overflow: "hidden",
            overflowWrap: "anywhere",
          }}
          title={previewText}
        >
          {previewText}
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceEntityCardWidget(props: WorkspaceEntityCardWidgetProps) {
  const session = useCenterSession();
  const [shellHovered, setShellHovered] = useState(false);
  const [shellFocused, setShellFocused] = useState(false);
  const [measuredBounds, rootRef] = useMeasuredEntityCardBounds();
  const openSplitPage = useOptionalWorkspaceOpenSplitPage();
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const entity = normalizedEntityFromProps(props);
  const path = fallbackPath(entity, props.path);
  const density = props.density ?? workspaceEntityCardMeasuredDensityForBounds(measuredBounds);
  const rawTitle = props.title?.trim() || entity?.entityId || "Untitled entity";
  const title = entityCardDisplayTitle(props, entity, rawTitle);
  const typeLabel = entityCardTypeLabel(props, entity);
  const thumbnailFiles = readEntityThumbnailFiles(props.data?.thumbnailFiles);
  const filePreview = fileEntityPreviewFile(props, entity, thumbnailFiles);
  const bareMedia = Boolean(filePreview);
  const compact = bareMedia || density === "low" || density === "micro";
  const minimal = compact;
  const assetThumbnailFiles = isAssetEntityCard(props, entity) ? thumbnailFiles : [];
  const entityThumbnailFiles = filePreview ? [] : assetThumbnailFiles.length > 0 ? assetThumbnailFiles : thumbnailFiles;
  const entityMetadata = props.data?.entityMetadata;
  const accentColor = entityAccentColor(props, entity);
  const isChatCard = isChatEntityCard(props, entity);
  const hasVisualPreview = Boolean(isChatCard || filePreview || entityThumbnailFiles.length > 0);
  const showDefaultTextPreview = !hasVisualPreview && Boolean(title || props.body || props.subtitle || typeLabel);
  const canDragEntityCard = Boolean(entity && (!minimal || props.dragRequiresAlt));
  const fontScale = workspaceEntityCardFontScaleForViewportZoom(props.viewportZoom);
  const openCard =
    props.interactive === false
      ? undefined
      : props.onOpen
        ? props.onOpen
        : entity || path
          ? () => {
              if (
                entity &&
                openEntityModal?.({
                  entityType: entity.entityType,
                  entityId: entity.entityId,
                  revisionId: entity.revisionId,
                })
              ) {
                return;
              }
              if (entity) {
                openWorkspaceEntityModalPath(entity, props.onNavigate);
                return;
              }
              if (path) {
                openWorkspacePath(path, props.onNavigate);
              }
            }
          : undefined;
  const inspectCard =
    entity && openEntityModal
      ? () => {
          openEntityModal({
            entityType: entity.entityType,
            entityId: entity.entityId,
            revisionId: entity.revisionId,
          });
        }
      : openCard;
  const canOpenPage = Boolean(path);
  const openPageActionLabel = entity
    ? workspaceEntityFullPageActionLabel(entity.entityType)
    : "Open entity page";
  const onOpenEntityPage = canOpenPage
    ? (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (!path) {
          return;
        }
        if (event.altKey && openSplitPage) {
          openSplitPage(path, title);
          return;
        }
        const { pathname, search } = splitWorkspacePath(path);
        if (props.onNavigate) {
          props.onNavigate(`${pathname}${search}`);
          return;
        }
        if (typeof window === "undefined") {
          return;
        }
        window.history.pushState({}, "", `${pathname}${search}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    : undefined;
  const showHeader = shellHovered || shellFocused;

  return (
    <>
      <WorkspaceEntityCardHeaderStyle />
      <EntityCardShell
        entity={entity}
        title={title}
        body={props.body}
        path={path}
        compact={compact}
        accentColor={accentColor}
        onOpen={openCard}
        onInspect={inspectCard}
        draggable={canDragEntityCard}
        dragRequiresAlt={props.dragRequiresAlt}
        minimal={minimal}
        onHoverChange={setShellHovered}
        onFocusWithinChange={setShellFocused}
        rootRef={rootRef}
        bareMedia={bareMedia}
        fontScale={fontScale}
      >
        <div
          className={[props.headerClassName, "center-workspace-entity-card-header"].filter(Boolean).join(" ")}
          style={{
            display: "flex",
            gap: minimal ? "0.24em" : "0.6em",
            alignItems: "center",
            minWidth: 0,
            boxSizing: "border-box",
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 4,
            width: "auto",
            padding: "0.16em 0.24em",
            borderRadius: minimal ? "0.34em 0.34em 0 0" : compact ? "0.58em 0.58em 0 0" : "0.74em 0.74em 0 0",
            border: `1px solid ${minimal ? "rgba(82, 82, 91, 0.5)" : rgba(accentColor, 0.28)}`,
            background: bareMedia ? "rgba(10, 10, 12, 0.56)" : minimal ? "rgba(24, 24, 27, 0.78)" : "rgba(8, 13, 24, 0.74)",
            boxShadow: bareMedia ? "none" : "0 6px 14px rgba(0, 0, 0, 0.24)",
            WebkitBackdropFilter: bareMedia ? "blur(6px)" : "blur(10px) saturate(1.18)",
            backdropFilter: bareMedia ? "blur(6px)" : "blur(10px) saturate(1.18)",
            opacity: showHeader ? 1 : 0,
            pointerEvents: showHeader ? "auto" : "none",
            transition: "opacity 120ms ease",
            cursor: props.headerClassName ? "grab" : undefined,
          }}
        >
          <div style={{ minWidth: 0, flex: "1 1 0", display: "flex", alignItems: "center", gap: minimal ? "0.24em" : "0.4em" }}>
            <span
              style={{
                display: "block",
                flex: "1 1 0",
                minWidth: 0,
                color: "var(--workspace-text)",
                fontSize: minimal ? "0.74em" : compact ? "0.82em" : "0.88em",
                fontWeight: minimal ? 650 : 750,
                lineHeight: minimal ? 1.2 : 1.35,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                overflowWrap: compact ? "normal" : "anywhere",
                textShadow: minimal ? undefined : "0 1px 8px rgba(0,0,0,0.28)",
              }}
              title={title}
            >
              {title}
            </span>
            {typeLabel && !minimal ? (
              <span
                title={typeLabel}
                style={{
                  flex: "0 1 auto",
                  minWidth: 0,
                  maxWidth: "7.4em",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  border: `1px solid ${rgba(accentColor, 0.34)}`,
                  borderRadius: "999px",
                  color: "var(--workspace-text-soft)",
                  fontSize: compact ? "0.62em" : "0.68em",
                  fontWeight: 750,
                  lineHeight: 1.2,
                  padding: compact ? "0.1em 0.38em" : "0.13em 0.44em",
                  background: [
                    "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.035))",
                    `linear-gradient(135deg, ${rgba(accentColor, 0.18)}, rgba(15,23,42,0.16))`,
                  ].join(", "),
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
                }}
              >
                {typeLabel}
              </span>
            ) : null}
          </div>
          <div style={{ display: "flex", flex: "0 0 auto", alignItems: "center", gap: "0.35em" }}>
          {props.status && !compact && !minimal ? (
            <span
              style={{
                flex: "0 0 auto",
                border: `1px solid ${rgba(accentColor, 0.34)}`,
                borderRadius: "999px",
                color: "var(--workspace-text-soft)",
                fontSize: "0.66em",
                padding: "0.13em 0.42em",
                maxWidth: "6.8em",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                background: [
                  "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.035))",
                  `linear-gradient(135deg, ${rgba(accentColor, 0.18)}, rgba(15,23,42,0.16))`,
                ].join(", "),
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
                WebkitBackdropFilter: "blur(10px) saturate(1.2)",
                backdropFilter: "blur(10px) saturate(1.2)",
              }}
            >
              {props.status}
            </span>
          ) : null}
          {!minimal ? props.actionDecorations?.map((action) => (
            <button
              key={action.id}
              type="button"
              className="nodrag nopan"
              aria-label={action.ariaLabel}
              title={action.title ?? action.ariaLabel}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                action.onClick(event);
              }}
              onPointerDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              style={{
                display: "inline-flex",
                width: compact ? "1.65em" : "1.8em",
                height: compact ? "1.65em" : "1.8em",
                flex: "0 0 auto",
                alignItems: "center",
                justifyContent: "center",
                border: `1px solid ${rgba(accentColor, action.active ? 0.56 : 0.34)}`,
                borderRadius: "0.48em",
                color: "var(--workspace-text-soft)",
                background: [
                  "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.035))",
                  `linear-gradient(135deg, ${rgba(accentColor, action.active ? 0.28 : 0.16)}, rgba(15,23,42,0.18))`,
                ].join(", "),
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
                cursor: "pointer",
              }}
            >
              {action.icon}
            </button>
          )) : null}
          {onOpenEntityPage ? (
            <button
              type="button"
              className="nodrag nopan"
              aria-label={`${openPageActionLabel}. Alt-click to open beside this page.`}
              title={`${openPageActionLabel}. Alt-click to open beside this page.`}
              onClick={onOpenEntityPage}
              onPointerDown={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
              style={{
                display: "inline-flex",
                width: minimal ? "1.28em" : compact ? "1.65em" : "1.8em",
                height: minimal ? "1.28em" : compact ? "1.65em" : "1.8em",
                flex: "0 0 auto",
                alignItems: "center",
                justifyContent: "center",
                border: `1px solid ${minimal ? "rgba(161, 161, 170, 0.32)" : rgba(accentColor, 0.34)}`,
                borderRadius: minimal ? "0.34em" : "0.48em",
                color: "var(--workspace-text-soft)",
                background: minimal
                  ? "rgba(39, 39, 42, 0.72)"
                  : [
                      "linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.035))",
                      `linear-gradient(135deg, ${rgba(accentColor, 0.16)}, rgba(15,23,42,0.18))`,
                    ].join(", "),
                boxShadow: minimal ? "inset 0 1px 0 rgba(255,255,255,0.08)" : "inset 0 1px 0 rgba(255,255,255,0.14)",
                cursor: "pointer",
              }}
            >
              <FiExternalLink size={minimal ? "0.82em" : compact ? "0.9em" : "0.96em"} aria-hidden />
            </button>
          ) : null}
          </div>
        </div>
      {hasVisualPreview || showDefaultTextPreview || (entityMetadata && density === "high" && !minimal) ? (
        <div
          style={{
            display: minimal ? "flex" : "grid",
            flexDirection: minimal ? "column" : undefined,
            justifyContent: minimal ? "center" : undefined,
            gap: minimal ? 0 : "0.35em",
            minWidth: 0,
            minHeight: 0,
            height: "100%",
            gridTemplateRows: "minmax(0, 1fr) auto auto",
            overflow: "hidden",
          }}
        >
          {isChatCard ? (
            <WorkspaceChatEntityCardPreview
              title={title}
              body={props.body}
              data={props.data}
              density={density}
              accentColor={accentColor}
            />
          ) : filePreview ? (
            <WorkspaceEntityFileMediaPreview
              file={filePreview}
              compact={compact}
              minimal={minimal}
              isAuthReady={session.isAuthReady}
              isAuthenticated={session.isAuthenticated}
              previewVariant={props.previewVariant}
              videoPlaybackMode={props.videoPlaybackMode}
            />
          ) : entityThumbnailFiles.length > 0 ? (
            <WorkspaceEntityThumbnailGrid
              files={entityThumbnailFiles}
              compact={compact}
              isAuthReady={session.isAuthReady}
              isAuthenticated={session.isAuthenticated}
              onThumbnailSelectStart={props.onThumbnailSelectStart}
              previewVariant={props.previewVariant}
            />
          ) : showDefaultTextPreview ? (
            <WorkspaceDefaultEntityCardPreview
              title={title}
              subtitle={props.subtitle}
              body={props.body}
              density={density}
              typeLabel={typeLabel}
            />
          ) : null}
          {entityMetadata && density === "high" && !minimal ? <WorkspaceEntityMetadataTable metadata={entityMetadata} compact={compact} /> : null}
        </div>
      ) : null}
      {props.decorations ? (
        <div
          className={minimal ? undefined : "nodrag nopan"}
          style={{
            alignSelf: "stretch",
            minWidth: 0,
            minHeight: 0,
            height: "100%",
            overflow: "hidden",
          }}
        >
          {props.decorations}
        </div>
      ) : null}
      </EntityCardShell>
    </>
  );
}

function WorkspaceEntityCardHeaderStyle() {
  return (
    <style>
      {`
        .center-workspace-entity-card-shell:hover > .center-workspace-entity-card-header,
        .center-workspace-entity-card-shell:focus-within > .center-workspace-entity-card-header {
          opacity: 1 !important;
          pointer-events: auto !important;
        }
      `}
    </style>
  );
}
