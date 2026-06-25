import {
  useRef,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  buildWorkspaceEntitySelectionDescriptor,
  useOptionalSelection,
  type SelectionDescriptor,
  type SelectionOrigin,
} from "../visual-lab/selection.js";
import {
  selectionDataAttributes,
  VISUAL_LAB_SELECTABLE_CLASS_NAME,
} from "../visual-lab/selection-ui.js";
import { buildWorkspaceFilePath } from "./parseWorkspacePath.js";
import {
  clearWorkspaceEntityDragData,
  WorkspaceEntityBoundary,
  writeWorkspaceEntityDragData,
} from "./WorkspaceEntityBoundary.js";
import { useOptionalOpenWorkspaceEntityModal } from "./WorkspaceEntityModal.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import { setDraggedWorkspaceFileIds } from "./workspaceFileDragData.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";

export type WorkspaceSelectableFileThumbnailFile = {
  id: string;
  fileName: string;
  contentType: string;
  size?: number;
  entityMetadata?: unknown;
};

type WorkspaceSelectableFileThumbnailProps = {
  file: WorkspaceSelectableFileThumbnailFile;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  directPreviewUrl?: string | null;
  dense?: boolean;
  selectionOrigin?: SelectionOrigin;
  context?: string;
  className?: string;
  style?: CSSProperties;
  onSelectStart?: () => void;
  onSelectionClick?: (event: ReactMouseEvent<HTMLButtonElement>, selection: SelectionDescriptor) => boolean;
  onSelect?: (selection: SelectionDescriptor) => void;
  onOpenLightbox?: () => void;
  allowCanvasNodeDrag?: boolean;
};

function joinClassNames(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

function workspaceFileBaseName(fileName: string): string {
  const parts = fileName.trim().split("/").filter(Boolean);
  return parts[parts.length - 1] ?? fileName;
}

function buildWorkspaceFileThumbnailSelection(
  file: WorkspaceSelectableFileThumbnailFile,
  selectionOrigin?: SelectionOrigin,
  context = "Workspace image",
): SelectionDescriptor {
  const meta = {
    fileName: file.fileName,
    contentType: file.contentType,
    size: file.size ?? 0,
    ...(file.entityMetadata ? { entityMetadata: file.entityMetadata } : {}),
    ...(selectionOrigin
      ? {
          selectionOrigin,
          selectionScreen: selectionOrigin.screen,
          selectionSurface: selectionOrigin.surface,
          owningEntityType: selectionOrigin.owningEntityType,
          owningEntityId: selectionOrigin.owningEntityId,
          owningLabel: selectionOrigin.owningLabel,
        }
      : {}),
  };
  return buildWorkspaceEntitySelectionDescriptor({
    entity: { entityType: "center.file", entityId: file.id },
    label: workspaceFileBaseName(file.fileName),
    context,
    summary: file.fileName,
    selectionOrigin,
    meta,
  });
}

export function WorkspaceSelectableFileThumbnail({
  file,
  isAuthReady,
  isAuthenticated,
  directPreviewUrl,
  dense = true,
  selectionOrigin,
  context,
  className,
  style,
  onSelectStart,
  onSelectionClick,
  onSelect,
  onOpenLightbox,
}: WorkspaceSelectableFileThumbnailProps) {
  const selectionContext = useOptionalSelection();
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const selection = buildWorkspaceFileThumbnailSelection(file, selectionOrigin, context);
  const isSelected = selectionContext?.isSelected(selection.key) ?? false;
  const label = workspaceFileBaseName(file.fileName);
  const size = file.size ?? 0;
  const pointerDownRef = useRef<{ x: number; y: number; button: number } | null>(null);
  const pointerSelectionHandledRef = useRef(false);

  function stopSurfacePointer(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onSelectStart?.();
    pointerDownRef.current = { x: event.clientX, y: event.clientY, button: event.button };
  }

  function applySelection(event: ReactMouseEvent<HTMLButtonElement> | ReactPointerEvent<HTMLButtonElement>) {
    const intent = workspaceSelectionModifierIntent(event);
    if (intent.isAdditiveClick) {
      selectionContext?.toggleSelection(selection);
    } else {
      selectionContext?.replaceSelections([selection]);
    }
    onSelect?.(selection);
  }

  function selectFile(event: ReactMouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (pointerSelectionHandledRef.current) {
      pointerSelectionHandledRef.current = false;
      return;
    }
    onSelectStart?.();
    if (onSelectionClick?.(event, selection)) {
      onSelect?.(selection);
      return;
    }
    applySelection(event);
  }

  function selectFileFromPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const pointerDown = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!pointerDown || pointerDown.button !== 0) {
      return;
    }
    const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
    if (moved > 4) {
      return;
    }
    if (event.shiftKey) {
      return;
    }
    onSelectStart?.();
    applySelection(event);
    pointerSelectionHandledRef.current = true;
  }

  function startFileDrag(event: ReactDragEvent<HTMLButtonElement>) {
    event.stopPropagation();
    writeWorkspaceEntityDragData(event.dataTransfer, {
      entity: { entityType: "center.file", entityId: file.id },
      label,
      path: buildWorkspaceFilePath(file.id),
      text: file.fileName,
      source: "workspace.file-thumbnail",
    });
    setDraggedWorkspaceFileIds(event, [file.id], "copyMove");
  }

  return (
    <WorkspaceEntityBoundary
      entity={{ entityType: "center.file", entityId: file.id }}
      label={label}
      path={buildWorkspaceFilePath(file.id)}
      text={file.fileName}
      source="workspace.file-thumbnail"
      style={{ display: "contents" }}
    >
      <button
        type="button"
        className={joinClassNames(
          VISUAL_LAB_SELECTABLE_CLASS_NAME,
          "nodrag nopan",
          className,
        )}
        data-selected={isSelected}
        {...selectionDataAttributes(selection)}
        draggable
        aria-label={label}
        title={label}
        onPointerDownCapture={stopSurfacePointer}
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUpCapture={selectFileFromPointerUp}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={selectFile}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onSelectStart?.();
          if (onOpenLightbox) {
            onOpenLightbox();
            return;
          }
          if (
            openEntityModal?.({
              entityType: "center.file",
              entityId: file.id,
            })
          ) {
            return;
          }
        }}
        onDragStart={startFileDrag}
        onDragEnd={clearWorkspaceEntityDragData}
        style={{
          position: "relative",
          display: "grid",
          placeItems: "center",
          minWidth: 0,
          width: "100%",
          aspectRatio: "1",
          padding: 0,
          border: isSelected ? "1px solid rgba(34, 211, 238, 0.82)" : "1px solid transparent",
          borderRadius: dense ? "0.42rem" : "0.52rem",
          overflow: "hidden",
          background: "transparent",
          boxShadow: isSelected ? "0 0 0 1px rgba(34, 211, 238, 0.18)" : "none",
          cursor: "pointer",
          appearance: "none",
          WebkitAppearance: "none",
          ...style,
        }}
      >
        <WorkspaceFileTileVisual
          fileId={file.id}
          fileName={file.fileName}
          contentType={file.contentType}
          size={size}
          iconScale={1}
          isAuthReady={isAuthReady}
          isAuthenticated={isAuthenticated}
          directPreviewUrl={directPreviewUrl}
          frame="bare"
        />
      </button>
    </WorkspaceEntityBoundary>
  );
}
