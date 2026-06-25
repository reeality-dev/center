import { type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";

import { IconGridCell } from "./IconGrid.js";
import { buildWorkspaceEntityPath, workspaceEntityTypeLabel } from "./workspaceEntityRegistry.js";
import {
  clearWorkspaceEntityDragData,
  normalizeWorkspaceEntityReference,
  WorkspaceEntityBoundary,
  writeWorkspaceEntityDragData,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import { WorkspaceSelectableFileThumbnail } from "./WorkspaceSelectableFileThumbnail.js";
import { useWorkspaceUiThumbnailSize } from "./WorkspaceUiContext.js";
import { type SelectionDescriptor, type SelectionOrigin } from "../visual-lab/selection.js";

export type WorkspaceEntityThumbnailAdapterItem = {
  id: string;
  title: string;
  subtitle?: string;
  text?: string;
  entity: WorkspaceEntityReference;
  thumbnail?: {
    fileId?: string;
    url?: string;
    contentType?: string;
    fileName?: string;
  };
  data?: Record<string, unknown>;
};

type WorkspaceEntityThumbnailAdapterProps = {
  item: WorkspaceEntityThumbnailAdapterItem;
  dense?: boolean;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  selectionOrigin?: SelectionOrigin;
  onEntitySelectStart?: () => void;
  onSelectionClick?: (event: ReactMouseEvent<HTMLButtonElement>, selection: SelectionDescriptor) => boolean;
  onOpenFileLightbox?: (item: WorkspaceEntityThumbnailAdapterItem) => void;
  onOpenEntityLightbox?: (item: WorkspaceEntityThumbnailAdapterItem) => void;
  allowCanvasNodeDrag?: boolean;
};

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function firstLetter(title: string): string {
  return title.trim().slice(0, 1).toUpperCase() || "?";
}

function fallbackEntityGlyphStyle(dense: boolean): CSSProperties {
  return {
    width: dense ? "2.5rem" : "2.8rem",
    height: dense ? "2.5rem" : "2.8rem",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: dense ? "0.5rem" : "0.55rem",
    background: "rgba(148, 163, 184, 0.14)",
    color: "var(--workspace-text)",
    fontSize: dense ? "0.9rem" : "1rem",
    fontWeight: 800,
  };
}

function fileThumbnailFromItem(item: WorkspaceEntityThumbnailAdapterItem) {
  const entity = normalizeWorkspaceEntityReference(item.entity);
  if (entity.entityType !== "center.file") {
    return null;
  }
  const thumbnail = item.thumbnail;
  const fileId = thumbnail?.fileId?.trim() || entity.entityId;
  const contentType = thumbnail?.contentType?.trim() || String(item.data?.contentType ?? "").trim();
  const fileName = thumbnail?.fileName?.trim() || String(item.data?.fileName ?? "").trim() || item.title;
  if (!fileId || !contentType) {
    return null;
  }
  return {
    id: fileId,
    fileName,
    contentType,
    size: readNumber(item.data?.size),
    entityMetadata: item.data?.entityMetadata,
    directPreviewUrl: thumbnail?.url,
  };
}

export function WorkspaceEntityThumbnailAdapter({
  item,
  dense = false,
  isAuthReady,
  isAuthenticated,
  selectionOrigin,
  onEntitySelectStart,
  onSelectionClick,
  onOpenFileLightbox,
  onOpenEntityLightbox,
  allowCanvasNodeDrag = false,
}: WorkspaceEntityThumbnailAdapterProps) {
  const thumbnailSize = useWorkspaceUiThumbnailSize(dense ? 1.32 : 1.58);
  const entity = normalizeWorkspaceEntityReference(item.entity);
  const file = fileThumbnailFromItem({ ...item, entity });
  if (file) {
    return (
      <WorkspaceSelectableFileThumbnail
        file={file}
        isAuthReady={isAuthReady}
        isAuthenticated={isAuthenticated}
        directPreviewUrl={file.directPreviewUrl}
        dense={dense}
        selectionOrigin={selectionOrigin}
        context="Workspace query image"
        onSelectStart={onEntitySelectStart}
        onSelectionClick={onSelectionClick}
        onOpenLightbox={onOpenFileLightbox ? () => onOpenFileLightbox(item) : undefined}
        allowCanvasNodeDrag={allowCanvasNodeDrag}
      />
    );
  }

  const path = buildWorkspaceEntityPath(entity) ?? undefined;
  return (
    <WorkspaceEntityBoundary
      entity={entity}
      label={item.title}
      path={path}
      text={item.text ?? item.subtitle}
      source="workspace.entity-thumbnail"
      style={{ display: "contents" }}
    >
      <IconGridCell
        variant="fileBrowser"
        selected={false}
        type="button"
        aria-label={item.title}
        title={`${item.title} (${workspaceEntityTypeLabel(entity.entityType)})`}
        draggable
        onDragStart={(event) => {
          event.stopPropagation();
          writeWorkspaceEntityDragData(event.dataTransfer, {
            entity,
            label: item.title,
            path,
            text: item.text ?? item.subtitle,
            source: "workspace.entity-thumbnail",
          });
        }}
        onDragEnd={clearWorkspaceEntityDragData}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onEntitySelectStart?.();
          onOpenEntityLightbox?.(item);
        }}
        style={{
          display: "grid",
          placeItems: "center",
          gap: 0,
          width: "100%",
          aspectRatio: "1",
          minHeight: 0,
          height: "auto",
          padding: dense ? "0.22rem" : "0.28rem",
          borderRadius: dense ? "0.55rem" : "0.65rem",
          cursor: "grab",
        }}
      >
        {item.thumbnail?.url ? (
          <WorkspaceFileTileVisual
            fileId={item.id}
            contentType={item.thumbnail.contentType ?? "image/*"}
            fileName={item.thumbnail.fileName ?? item.title}
            size={0}
            iconScale={thumbnailSize}
            isAuthReady={isAuthReady}
            isAuthenticated={isAuthenticated}
            directPreviewUrl={item.thumbnail.url}
          />
        ) : (
          <span aria-hidden style={fallbackEntityGlyphStyle(dense)}>
            {firstLetter(item.title)}
          </span>
        )}
      </IconGridCell>
    </WorkspaceEntityBoundary>
  );
}
