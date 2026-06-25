import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { FiImage, FiPlus, FiSave, FiStar, FiUploadCloud } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  buildWorkspaceEntitySelectionDescriptor,
  useOptionalSelection,
  type SelectionDescriptor,
  type SelectionOrigin,
} from "../visual-lab/selection.js";
import { VISUAL_LAB_SELECTABLE_CLASS_NAME } from "../visual-lab/selection-ui.js";
import { FileBrowserIconGrid, iconGridFileBrowserCellStyle } from "./IconGrid.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUpload,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";
import {
  buildWorkspaceAssetsPath,
  buildWorkspaceFilePath,
  replaceWorkspaceFilesFolderSearch,
} from "./parseWorkspacePath.js";
import {
  WorkspaceAssetImageFilterPanel,
  type WorkspaceAssetImageFilterPlacement,
  type WorkspaceQueriesPayload,
} from "./WorkspaceAssetImageFilters.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceContextMenu } from "./WorkspaceContextMenu.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceFile } from "./WorkspaceFile.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import {
  WORKSPACE_FILES_ROOT_FOLDER,
  WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM,
  WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
  WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  useWorkspaceFileLightboxRenderer,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import {
  ContentContext,
  ContentContextItem,
  ListItemCtxChip,
  WORKSPACE_COLUMN_BODY_INSET_STYLE,
  WorkspaceColumnHeader,
  WorkspaceColumnView,
  WorkspaceListEmptyState,
  WorkspaceListDetailLoadingState,
  WorkspaceListRow,
  CenterSelect,
} from "./WorkspaceUiPrimitives.js";
import {
  CENTER_FILE_DRAG_MIME,
  hasDraggedWorkspaceFileIds,
  parseDraggedWorkspaceFileIds,
  setDraggedWorkspaceAssetData,
  setDraggedWorkspaceFileIds,
} from "./workspaceFileDragData.js";
import {
  WorkspaceEntityContextRows,
  type WorkspaceEntityContextView,
} from "./WorkspaceEntityContextViews.js";
import { useOptionalOpenWorkspaceEntityModal } from "./WorkspaceEntityModal.js";
import { useEntityActions } from "./useEntityActions.js";
import { useModal } from "./WorkspaceModalState.js";
import {
  WORKSPACE_UI_PLACEMENTS,
  WorkspaceDefaultUiControls,
  WorkspaceUiProvider,
  useWorkspaceUiThumbnailSize,
  workspaceThumbnailGridMinColumnWidth,
} from "./WorkspaceUiContext.js";
import {
  WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
  buildWorkspaceAssetImageFilterEntityId,
} from "./workspaceAssetImageFilterEntities.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";

type CenterWorkspaceAssetsProps = {
  assetId?: string;
  search?: string;
  navigate: (pathname: string, search?: string) => void;
};

type WorkspaceAssetKind = "character" | "environment" | "object";

type WorkspaceAsset = {
  id: string;
  kind: WorkspaceAssetKind;
  name: string;
  description: string;
  imageFileIds: string[];
  referenceImageFileIds?: string[];
  imageFilterPlacements?: WorkspaceAssetImageFilterPlacement[];
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

type WorkspaceAssetsPayload = {
  exists: boolean;
  assets: WorkspaceAsset[];
  updatedAt?: string;
};

type WorkspaceFileListEntry = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded: boolean;
  author: string;
  entityMetadata?: unknown;
  updatedAt?: string;
};

type WorkspaceFilesPayload = {
  files: WorkspaceFileListEntry[];
};

const mutedTextStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const fieldLabelStyle: CSSProperties = {
  display: "flex",
  minWidth: 0,
  flexDirection: "column",
  gap: "0.35rem",
  color: "var(--workspace-text-muted)",
  fontSize: "0.72rem",
  fontWeight: 700,
  textTransform: "uppercase",
};

const fieldControlStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  minWidth: 0,
  padding: "0.55rem 0.65rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.7rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  fontSize: "0.86rem",
  outline: "none",
};

const detailBodyStyle: CSSProperties = {
  ...WORKSPACE_COLUMN_BODY_INSET_STYLE,
  display: "flex",
  flex: 1,
  minHeight: 0,
  flexDirection: "column",
  gap: "0.85rem",
  overflowY: "auto",
};

const dropRootStyle: CSSProperties = {
  position: "relative",
  display: "flex",
  flex: 1,
  minHeight: 0,
  width: "100%",
  height: "100%",
};

const dropOverlayStyle: CSSProperties = {
  position: "absolute",
  inset: "0.55rem",
  zIndex: 40,
  display: "grid",
  placeItems: "center",
  border: "1px dashed var(--workspace-accent-cyan)",
  borderRadius: "1rem",
  background: "rgba(8, 13, 22, 0.68)",
  color: "var(--workspace-text)",
  fontSize: "0.9rem",
  fontWeight: 700,
  pointerEvents: "none",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 60px rgba(0,0,0,0.32)",
  backdropFilter: "blur(10px) saturate(1.1)",
};

const detailFormGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))",
  gap: "0.65rem",
};

const sectionStyle: CSSProperties = {
  display: "flex",
  minWidth: 0,
  flexDirection: "column",
  gap: "0.65rem",
  paddingTop: "0.85rem",
  borderTop: "1px solid var(--workspace-border)",
};

const sectionHeaderStyle: CSSProperties = {
  display: "flex",
  minWidth: 0,
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.75rem",
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text-soft)",
  fontSize: "0.8rem",
  fontWeight: 700,
};

const assetFileChipStyle: CSSProperties = {
  width: "100%",
  maxWidth: "100%",
};

type ImageDisplayMode = "details" | "thumbs";

const REFERENCE_IMAGE_LIMIT = 4;

function formatAssetKind(kind: WorkspaceAssetKind): string {
  switch (kind) {
    case "character":
      return "Character";
    case "environment":
      return "Environment";
    case "object":
      return "Asset";
  }
}

function assetSectionLabel(sectionKey: string): string {
  switch (sectionKey) {
    case "character":
      return "Characters";
    case "environment":
      return "Environments";
    case "object":
      return "Assets";
    default:
      return "Assets";
  }
}

function assetKindSortRank(kind: WorkspaceAssetKind): number {
  switch (kind) {
    case "character":
      return 0;
    case "environment":
      return 1;
    case "object":
      return 2;
  }
}

function newAssetName(kind: WorkspaceAssetKind): string {
  switch (kind) {
    case "character":
      return "New character";
    case "environment":
      return "New environment";
    case "object":
      return "New asset";
  }
}

function assetContextAccent(kind: WorkspaceAssetKind): "default" | "cyan" | "green" {
  switch (kind) {
    case "character":
      return "cyan";
    case "environment":
      return "green";
    case "object":
      return "default";
  }
}

type WorkspaceAssetEntityContext = {
  kind: WorkspaceAssetKind;
  imageCount: number;
  message: string | null;
  error: string | null;
};

const WORKSPACE_ASSET_ENTITY_CONTEXT_VIEWS: WorkspaceEntityContextView<WorkspaceAssetEntityContext>[] = [
  {
    id: "asset.summary",
    entityTypes: ["center.asset"],
    order: 10,
    render: ({ kind, imageCount, message, error }) => (
      <ContentContext>
        <ContentContextItem accent={assetContextAccent(kind)}>{formatAssetKind(kind)}</ContentContextItem>
        <ContentContextItem>
          {imageCount} image{imageCount === 1 ? "" : "s"}
        </ContentContextItem>
        {message ? <ContentContextItem accent="green">{message}</ContentContextItem> : null}
        {error ? (
          <WorkspaceErrorToast actionName="workspace.assets" message={error} />
        ) : null}
      </ContentContext>
    ),
  },
];

function formatUploadPath(asset: WorkspaceAsset, file: File): string {
  const safeName = asset.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const prefix = asset.kind === "character"
      ? "characters"
      : asset.kind === "environment"
        ? "environments"
        : "assets";
  return `${prefix}/${safeName || asset.id}/${file.name}`;
}

function workspaceFileFolder(fileName: string): string {
  const parts = fileName.trim().split("/").filter(Boolean);
  if (parts.length <= 1) {
    return WORKSPACE_FILES_ROOT_FOLDER;
  }
  return parts.slice(0, -1).join("/");
}

function workspaceFileBaseName(fileName: string): string {
  const parts = fileName.trim().split("/").filter(Boolean);
  return parts[parts.length - 1] ?? fileName;
}

function assetSelectionOrigin(asset: WorkspaceAsset | null | undefined): SelectionOrigin {
  const owningLabel = asset?.name.trim() || (asset ? formatAssetKind(asset.kind) : undefined);
  const origin: SelectionOrigin = {
    screen: "Assets",
    surface: "Image gallery",
    groupKey: asset ? `workspace.assets:${asset.id}:images` : "workspace.assets:images",
    groupLabel: owningLabel ? `Assets / ${owningLabel} / Image gallery` : "Assets / Image gallery",
  };
  if (asset) {
    origin.owningEntityType = "center.asset";
    origin.owningEntityId = asset.id;
    origin.owningLabel = owningLabel;
  }
  return origin;
}

function fileSelection(file: WorkspaceFileListEntry, asset?: WorkspaceAsset | null): SelectionDescriptor {
  const selectionOrigin = assetSelectionOrigin(asset);
  return buildWorkspaceEntitySelectionDescriptor({
    entity: { entityType: "center.file", entityId: file.id },
    label: workspaceFileBaseName(file.fileName),
    context: "Workspace image",
    summary: file.fileName,
    selectionOrigin,
    meta: {
      fileName: file.fileName,
      contentType: file.contentType,
      size: file.size,
      ...(file.entityMetadata ? { entityMetadata: file.entityMetadata } : {}),
      selectionOrigin,
      selectionScreen: selectionOrigin.screen,
      selectionSurface: selectionOrigin.surface,
      owningEntityType: selectionOrigin.owningEntityType,
      owningEntityId: selectionOrigin.owningEntityId,
      owningLabel: selectionOrigin.owningLabel,
    },
  });
}

function fileIdFromSelectionKey(key: string): string | null {
  const marker = "center-file:";
  return key.startsWith(marker) ? key.slice(marker.length) : null;
}

function imageFilesFromTransfer(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) {
    return [];
  }
  return Array.from(dataTransfer.files).filter((file) => {
    const type = file.type.toLowerCase();
    return type.startsWith("image/");
  });
}

function transferMayContainFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) {
    return false;
  }
  return Array.from(dataTransfer.types).includes("Files");
}

function transferMayContainWorkspaceFiles(dataTransfer: DataTransfer | null): boolean {
  return dataTransfer?.types.includes(CENTER_FILE_DRAG_MIME) ?? false;
}

async function uploadWorkspaceImage(asset: WorkspaceAsset, file: File): Promise<string> {
  const contentType = file.type || "application/octet-stream";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error(`${file.name} is not an image.`);
  }
  const prep = (await runAction({
    action: "center.workspace.files.prepareUpload",
    opts: {
      fileName: formatUploadPath(asset, file),
      size: file.size,
      contentType,
    },
  })) as WorkspaceEncryptedFileUploadPreparation;
  const upload = await prepareWorkspaceEncryptedUpload({
    blob: file,
    preparation: prep,
  });
  await putWorkspaceUpload(prep.uploadUrl, upload.body, upload.contentType);
  await runAction({
    action: "center.workspace.files.completeUpload",
    opts: upload.encryption
      ? { fileId: prep.fileId, encryption: upload.encryption }
      : { fileId: prep.fileId },
  });
  return prep.fileId;
}

function AttachedImageTile({
  file,
  asset,
  isAuthReady,
  isAuthenticated,
  isSelectedForInspector,
  draggedFileIds,
  displayMode,
  thumbnailScale,
  onOpen,
  onOpenLightbox,
  onSelect,
  onContextMenu,
  isReferenceImage,
  onToggleReference,
  showReferenceControl = false,
}: {
  file: WorkspaceFileListEntry;
  asset?: WorkspaceAsset | null;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  isSelectedForInspector: boolean;
  draggedFileIds: string[];
  displayMode: ImageDisplayMode;
  thumbnailScale?: number;
  onOpen: () => void;
  onOpenLightbox: () => void;
  onSelect: (event: ReactMouseEvent<HTMLButtonElement>, file: WorkspaceFileListEntry) => void;
  onContextMenu: (event: ReactMouseEvent<HTMLElement>, file: WorkspaceFileListEntry) => void;
  isReferenceImage: boolean;
  onToggleReference: (fileId: string) => void;
  showReferenceControl?: boolean;
}) {
  const resolvedThumbnailScale = useWorkspaceUiThumbnailSize(thumbnailScale ?? 1);
  const selection = fileSelection(file, asset);
  const baseName = workspaceFileBaseName(file.fileName);
  const selectedBorderColor = isSelectedForInspector
    ? "rgba(34, 211, 238, 0.72)"
    : "transparent";
  const selectedBoxShadow = isSelectedForInspector
    ? "0 0 0 1px rgba(34, 211, 238, 0.18)"
    : "none";

  if (displayMode === "thumbs") {
    return (
      <button
        type="button"
        className={VISUAL_LAB_SELECTABLE_CLASS_NAME}
        data-selected={isSelectedForInspector}
        data-selection-key={selection.key}
        data-selection-kind={selection.kind}
        data-selection-label={selection.label}
        data-selection-entity-id={selection.entityId}
        data-selection-context={selection.context}
        data-selection-summary={selection.summary}
        data-selection-origin={JSON.stringify(selection.selectionOrigin)}
        data-selection-meta={JSON.stringify(selection.meta)}
        draggable
        aria-label={baseName}
        title={baseName}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(event, file);
        }}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onOpenLightbox();
        }}
        onContextMenu={(event) => onContextMenu(event, file)}
        onDragStart={(event) => {
          event.stopPropagation();
          setDraggedWorkspaceFileIds(event, draggedFileIds, "copyMove");
        }}
        style={{
          display: "grid",
          placeItems: "center",
          minWidth: 0,
          width: "100%",
          aspectRatio: "1",
          minHeight: `${resolvedThumbnailScale * 3.35}rem`,
          padding: 0,
          border: `1px solid ${selectedBorderColor}`,
          borderRadius: "0.55rem",
          overflow: "hidden",
          background: "transparent",
          color: "var(--workspace-text)",
          cursor: "pointer",
          font: "inherit",
          appearance: "none",
          WebkitAppearance: "none",
          boxSizing: "border-box",
          borderColor: selectedBorderColor,
          boxShadow: selectedBoxShadow,
        }}
      >
        <span style={{ position: "relative", display: "block", width: "100%", height: "100%", minWidth: 0 }}>
          <WorkspaceFileTileVisual
            fileId={file.id}
            fileName={file.fileName}
            contentType={file.contentType}
            size={file.size}
            iconScale={resolvedThumbnailScale}
            isAuthReady={isAuthReady}
            isAuthenticated={isAuthenticated}
            frame="bare"
          />
          {showReferenceControl ? (
            <span
              role="button"
              tabIndex={0}
              aria-pressed={isReferenceImage}
              aria-label={isReferenceImage ? "Remove reference image" : "Use as reference image"}
              title={isReferenceImage ? "Reference image" : "Use as reference image"}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onToggleReference(file.id);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                event.stopPropagation();
                onToggleReference(file.id);
              }}
              style={{
                position: "absolute",
                right: "0.25rem",
                top: "0.25rem",
                display: "inline-flex",
                width: "1.45rem",
                height: "1.45rem",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(148, 163, 184, 0.38)",
                borderRadius: "0.35rem",
                background: isReferenceImage ? "rgba(250, 204, 21, 0.92)" : "rgba(15, 23, 42, 0.82)",
                color: isReferenceImage ? "#111827" : "var(--workspace-text-soft)",
                boxShadow: "0 8px 20px rgba(0, 0, 0, 0.28)",
              }}
            >
              <FiStar size={13} aria-hidden />
            </span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <div
      style={iconGridFileBrowserCellStyle(false)}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => onContextMenu(event, file)}
    >
      <WorkspaceFile
        fileId={file.id}
        fileName={file.fileName}
        contentType={file.contentType}
        size={file.size}
        isAuthReady={isAuthReady}
        isAuthenticated={isAuthenticated}
        onOpen={onOpen}
        onOpenLightbox={onOpenLightbox}
        iconScale={1.15}
        labelSize="0.76rem"
        draggable
        className={VISUAL_LAB_SELECTABLE_CLASS_NAME}
        data-selected={isSelectedForInspector}
        data-selection-key={selection.key}
        data-selection-kind={selection.kind}
        data-selection-label={selection.label}
        data-selection-entity-id={selection.entityId}
        data-selection-context={selection.context}
        data-selection-summary={selection.summary}
        data-selection-origin={JSON.stringify(selection.selectionOrigin)}
        data-selection-meta={JSON.stringify(selection.meta)}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onSelect(event, file);
        }}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onOpenLightbox();
        }}
        onContextMenu={(event) => onContextMenu(event, file)}
        onDragStart={(event) => {
          event.stopPropagation();
          setDraggedWorkspaceFileIds(event, draggedFileIds, "copyMove");
        }}
        style={{
          ...assetFileChipStyle,
          borderColor: selectedBorderColor,
          boxShadow: selectedBoxShadow,
        }}
      />
      {showReferenceControl ? (
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          icon={<FiStar aria-hidden />}
          aria-pressed={isReferenceImage}
          onClick={() => onToggleReference(file.id)}
        >
          {isReferenceImage ? "Reference" : "Use as reference"}
        </WorkspaceButton>
      ) : null}
    </div>
  );
}

export function CenterWorkspaceAssets({
  assetId,
  search = "",
  navigate,
}: CenterWorkspaceAssetsProps) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const selectionContext = useOptionalSelection();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [draftName, setDraftName] = useState("");
  const [draftKind, setDraftKind] = useState<WorkspaceAssetKind>("character");
  const [draftDescription, setDraftDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isCreating, setIsCreating] = useState<WorkspaceAssetKind | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const [referenceDropActive, setReferenceDropActive] = useState(false);
  const [mainImageDropActive, setMainImageDropActive] = useState(false);
  const [dropTargetAssetId, setDropTargetAssetId] = useState<string | null>(null);
  const [fileSelectionAnchorId, setFileSelectionAnchorId] = useState<string | null>(null);
  const [localSelectedImageKeys, setLocalSelectedImageKeys] = useState<Set<string>>(() => new Set());
  const lightboxModal = useModal(WORKSPACE_FILE_LIGHTBOX_MODAL_ID, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const [activeImageFilterId, setActiveImageFilterId] = useState<string | null>(null);
  const [imageFilterPrompt, setImageFilterPrompt] = useState("Group by setting");
  const [isImageFilterComposerOpen, setIsImageFilterComposerOpen] = useState(false);
  const [isGeneratingImageFilter, setIsGeneratingImageFilter] = useState(false);
  const [imageFilterMessage, setImageFilterMessage] = useState<string | null>(null);
  const [imageContextMenu, setImageContextMenu] = useState<{
    fileId: string;
    x: number;
    y: number;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const assetsQuery = useActionQuery<"center.workspace.assets.list", Record<string, never>, WorkspaceAssetsPayload>(
    "center.workspace.assets.list",
    {},
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const filesQuery = useActionQuery<"center.workspace.files.list", Record<string, never>, WorkspaceFilesPayload>(
    "center.workspace.files.list",
    {},
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const queriesQuery = useActionQuery<"center.workspace.queries.list", Record<string, never>, WorkspaceQueriesPayload>(
    "center.workspace.queries.list",
    {},
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );

  const assets = Array.isArray(assetsQuery.data?.assets)
    ? assetsQuery.data.assets.filter((asset) => asset.archivedAt == null)
    : [];
  const groupedAssets = useMemo(
    () =>
      [...assets].sort((left, right) => {
        const kindRank = assetKindSortRank(left.kind) - assetKindSortRank(right.kind);
        if (kindRank !== 0) {
          return kindRank;
        }
        const rightTime = Date.parse(right.updatedAt);
        const leftTime = Date.parse(left.updatedAt);
        return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime);
      }),
    [assets],
  );
  const selectedAsset = useMemo(() => {
    if (assets.length === 0) {
      return null;
    }
    if (assetId) {
      return assets.find((asset) => asset.id === assetId) ?? assets[0] ?? null;
    }
    return assets[0] ?? null;
  }, [assetId, assets]);

  const imageFiles = useMemo(
    () => (filesQuery.data?.files ?? []).filter((file) => file.contentType.toLowerCase().startsWith("image/")),
    [filesQuery.data?.files],
  );
  const imageFileById = useMemo(
    () => new Map(imageFiles.map((file) => [file.id, file] as const)),
    [imageFiles],
  );
  const selectedImageFiles = selectedAsset?.imageFileIds
    .map((id) => imageFileById.get(id))
    .filter((file): file is WorkspaceFileListEntry => file != null) ?? [];
  const selectedAssetImageFileIdSet = useMemo(
    () => new Set(selectedAsset?.imageFileIds ?? []),
    [selectedAsset?.imageFileIds],
  );
  const selectedAssetReferenceImageFileIdSet = useMemo(
    () => new Set((selectedAsset?.referenceImageFileIds ?? []).slice(0, REFERENCE_IMAGE_LIMIT)),
    [selectedAsset?.referenceImageFileIds],
  );
  const selectedReferenceImageFiles = selectedAsset?.referenceImageFileIds
    ?.slice(0, REFERENCE_IMAGE_LIMIT)
    ?.map((id) => imageFileById.get(id))
    .filter((file): file is WorkspaceFileListEntry => file != null) ?? [];
  const selectedMainImageFiles = selectedImageFiles.filter(
    (file) => !selectedAssetReferenceImageFileIdSet.has(file.id),
  );
  const imageFilterPlacements = selectedAsset?.imageFilterPlacements ?? [];
  const queryResultById = useMemo(
    () => new Map((queriesQuery.data?.results ?? []).map((result) => [result.id, result] as const)),
    [queriesQuery.data?.results],
  );
  const visibleImageFileIds = useMemo(
    () => selectedImageFiles.map((file) => file.id),
    [selectedImageFiles],
  );
  const selectedWorkspaceFileIds = useMemo(
    () => {
      const ids = selectionContext?.selectedItems
        .filter((item) => item.kind === "center.file")
        .map((item) => fileIdFromSelectionKey(item.key))
        .filter((id): id is string => id != null) ?? [];
      for (const key of localSelectedImageKeys) {
        const fileId = fileIdFromSelectionKey(key);
        if (fileId) {
          ids.push(fileId);
        }
      }
      return [...new Set(ids)];
    },
    [localSelectedImageKeys, selectionContext?.selectedItems],
  );
  const selectedAttachedImageFileIds = useMemo(
    () => selectedWorkspaceFileIds.filter((fileId) => selectedAssetImageFileIdSet.has(fileId)),
    [selectedAssetImageFileIdSet, selectedWorkspaceFileIds],
  );
  const selectedImageFileById = useMemo(
    () => new Map(selectedImageFiles.map((file) => [file.id, file] as const)),
    [selectedImageFiles],
  );
  const lightboxFileId = lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "";
  const lightboxFile = lightboxModal.isOpen
    ? selectedImageFiles.find((file) => file.id === lightboxFileId) ?? null
    : null;
  const lightboxFileIndex = lightboxFile == null
    ? -1
    : selectedImageFiles.findIndex((file) => file.id === lightboxFile.id);
  const lightboxCurrentFolder = lightboxFile == null
    ? WORKSPACE_FILES_ROOT_FOLDER
    : workspaceFileFolder(lightboxFile.fileName);
  const handleLightboxNavigate = useCallback(
    (file: WorkspaceFileLightboxFile) => {
      lightboxModal.replace({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
    },
    [lightboxModal.replace],
  );
  useWorkspaceFileLightboxRenderer({
    modalId: WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
    modal: lightboxModal,
    file: lightboxFile,
    files: selectedImageFiles,
    fileIndex: lightboxFileIndex,
    onNavigateFile: handleLightboxNavigate,
    navigate,
    currentFolder: lightboxCurrentFolder,
  });

  const openWorkspaceFile = useCallback(
    (file: WorkspaceFileListEntry) => {
      const folder = workspaceFileFolder(file.fileName);
      navigate(
        buildWorkspaceFilePath(file.id),
        replaceWorkspaceFilesFolderSearch(
          search,
          folder === WORKSPACE_FILES_ROOT_FOLDER ? undefined : folder,
        ),
      );
    },
    [navigate, search],
  );

  const handleWorkspaceFileSelect = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>, file: WorkspaceFileListEntry) => {
      event.preventDefault();
      event.stopPropagation();

      const selection = fileSelection(file, selectedAsset);
      const intent = workspaceSelectionModifierIntent(event);
      const isToggle = intent.isAdditiveClick;
      if (intent.isRangeClick && fileSelectionAnchorId != null) {
        const anchorIndex = visibleImageFileIds.indexOf(fileSelectionAnchorId);
        const targetIndex = visibleImageFileIds.indexOf(file.id);
        if (anchorIndex >= 0 && targetIndex >= 0) {
          const start = Math.min(anchorIndex, targetIndex);
          const end = Math.max(anchorIndex, targetIndex);
          const rangeSelections = visibleImageFileIds
            .slice(start, end + 1)
            .map((id) => selectedImageFileById.get(id))
            .filter((entry): entry is WorkspaceFileListEntry => entry != null)
            .map((entry) => fileSelection(entry, selectedAsset));
          if (isToggle) {
            selectionContext?.addSelections(rangeSelections);
            setLocalSelectedImageKeys((current) => {
              const next = new Set(current);
              for (const entry of rangeSelections) {
                next.add(entry.key);
              }
              return next;
            });
          } else {
            selectionContext?.replaceSelections(rangeSelections);
            setLocalSelectedImageKeys(new Set(rangeSelections.map((entry) => entry.key)));
          }
          return;
        }
      }

      setFileSelectionAnchorId(file.id);
      if (isToggle) {
        selectionContext?.toggleSelection(selection);
        setLocalSelectedImageKeys((current) => {
          const next = new Set(current);
          if (next.has(selection.key)) {
            next.delete(selection.key);
          } else {
            next.add(selection.key);
          }
          return next;
        });
        return;
      }
      selectionContext?.replaceSelections([selection]);
      setLocalSelectedImageKeys(new Set([selection.key]));
    },
    [fileSelectionAnchorId, selectedAsset, selectedImageFileById, selectionContext, visibleImageFileIds],
  );

  const draggedWorkspaceFileIdsFor = useCallback(
    (fileId: string) => {
      return selectedWorkspaceFileIds.includes(fileId) && selectedWorkspaceFileIds.length > 0
        ? selectedWorkspaceFileIds
        : [fileId];
    },
    [selectedWorkspaceFileIds],
  );

  const isWorkspaceImageSelected = useCallback(
    (file: WorkspaceFileListEntry) => {
      const key = fileSelection(file, selectedAsset).key;
      return localSelectedImageKeys.has(key) || (selectionContext?.isSelected(key) ?? false);
    },
    [localSelectedImageKeys, selectedAsset, selectionContext],
  );

  useEffect(() => {
    if (selectedAsset == null) {
      setDraftName("");
      setDraftKind("character");
      setDraftDescription("");
      setLocalSelectedImageKeys(new Set());
      return;
    }
    setDraftName(selectedAsset.name);
    setDraftKind(selectedAsset.kind);
    setDraftDescription(selectedAsset.description);
    setLocalSelectedImageKeys(new Set());
  }, [selectedAsset?.id, selectedAsset?.name, selectedAsset?.kind, selectedAsset?.description]);

  useEffect(() => {
    if (assetId || selectedAsset == null) {
      return;
    }
    navigate(buildWorkspaceAssetsPath(selectedAsset.id));
  }, [assetId, navigate, selectedAsset]);

  useEffect(() => {
    setActiveImageFilterId((current) => {
      if (current == null) {
        return null;
      }
      return selectedAsset?.imageFilterPlacements?.some((placement) => placement.id === current)
        ? current
        : null;
    });
  }, [selectedAsset?.id, selectedAsset?.imageFilterPlacements]);

  useEffect(() => {
    setIsImageFilterComposerOpen(false);
    setImageFilterMessage(null);
  }, [selectedAsset?.id]);

  const refetchAll = useCallback(async () => {
    await Promise.all([assetsQuery.refetch(), filesQuery.refetch(), queriesQuery.refetch()]);
  }, [assetsQuery, filesQuery, queriesQuery]);

  const createAsset = useCallback(
    async (kind: WorkspaceAssetKind) => {
      if (isCreating != null) {
        return;
      }
      setIsCreating(kind);
      setError(null);
      setMessage(null);
      try {
        const result = (await runAction({
          action: "center.workspace.assets.create",
          opts: {
            kind,
            name: newAssetName(kind),
          },
        })) as { asset?: WorkspaceAsset };
        await assetsQuery.refetch();
        if (result.asset?.id) {
          navigate(buildWorkspaceAssetsPath(result.asset.id));
        }
        setMessage(`${formatAssetKind(kind)} created.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setIsCreating(null);
      }
    },
    [assetsQuery, isCreating, navigate],
  );

  useEffect(() => {
    if (imageContextMenu == null) {
      return;
    }
    function close() {
      setImageContextMenu(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      }
    }
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [imageContextMenu]);

  async function updateSelectedAsset(
    patch: Partial<Pick<WorkspaceAsset, "kind" | "name" | "description" | "imageFileIds" | "referenceImageFileIds">>,
  ) {
    if (selectedAsset == null) {
      return;
    }
    await runAction({
      action: "center.workspace.assets.update",
      opts: {
        assetId: selectedAsset.id,
        patch,
      },
    });
    await assetsQuery.refetch();
  }

  const sectionHeaderActions = useCallback(
    (sectionKey: string) => {
      const kind =
        sectionKey === "character"
          ? "character"
          : sectionKey === "environment"
            ? "environment"
            : sectionKey === "object"
              ? "object"
              : null;
      if (kind == null) {
        return null;
      }
      const label = newAssetName(kind);
      return (
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="xs"
          icon={<FiPlus aria-hidden />}
          aria-label={label}
          title={label}
          disabled={isCreating != null}
          onClick={() => void createAsset(kind)}
        />
      );
    },
    [createAsset, isCreating],
  );

  async function saveDraft() {
    if (selectedAsset == null || isSaving) {
      return;
    }
    setIsSaving(true);
    setError(null);
    setMessage(null);
    try {
      await updateSelectedAsset({
        kind: draftKind,
        name: draftName,
        description: draftDescription,
      });
      setMessage("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  }

  async function generateImageFilter(promptInput: string, placement?: WorkspaceAssetImageFilterPlacement) {
    if (selectedAsset == null || isGeneratingImageFilter) {
      return;
    }
    const prompt = promptInput.trim();
    if (!prompt) {
      setImageFilterMessage("Enter a filter prompt.");
      return;
    }
    setIsGeneratingImageFilter(true);
    setError(null);
    setImageFilterMessage(null);
    try {
      const result = (await runAction({
        action: "center.workspace.assets.imageFilters.generate",
        opts: {
          assetId: selectedAsset.id,
          prompt,
          placementId: placement?.id,
          selectedImageFileIds:
            selectedAttachedImageFileIds.length > 0 ? selectedAttachedImageFileIds : undefined,
        },
      })) as { placement?: WorkspaceAssetImageFilterPlacement | null };
      await refetchAll();
      if (result.placement?.id) {
        setActiveImageFilterId(result.placement.id);
      }
      if (!placement) {
        setIsImageFilterComposerOpen(false);
      } else {
        setImageFilterPrompt(prompt);
      }
      setImageFilterMessage(placement ? "Filter updated." : "Filter created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGeneratingImageFilter(false);
    }
  }

  async function rerunImageFilter(placement: WorkspaceAssetImageFilterPlacement) {
    if (selectedAsset == null || isGeneratingImageFilter) {
      return;
    }
    setIsGeneratingImageFilter(true);
    setError(null);
    setImageFilterMessage(null);
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.run",
        opts: {
          assetId: selectedAsset.id,
          placementId: placement.id,
          force: true,
        },
      });
      await refetchAll();
      setImageFilterMessage("Filter rerun.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGeneratingImageFilter(false);
    }
  }

  async function deleteImageFilter(placement: WorkspaceAssetImageFilterPlacement) {
    if (selectedAsset == null || isGeneratingImageFilter) {
      return;
    }
    setIsGeneratingImageFilter(true);
    setError(null);
    setImageFilterMessage(null);
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.delete",
        opts: {
          assetId: selectedAsset.id,
          placementId: placement.id,
        },
      });
      setActiveImageFilterId(null);
      await refetchAll();
      setImageFilterMessage("Filter deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGeneratingImageFilter(false);
    }
  }

  const openImageFilterEntityModal = useCallback(
    (placement: WorkspaceAssetImageFilterPlacement) => {
      if (!selectedAsset) {
        return;
      }
      const opened = openEntityModal?.({
        entityType: WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
        entityId: buildWorkspaceAssetImageFilterEntityId({
          assetId: selectedAsset.id,
          placementId: placement.id,
        }),
      });
      if (!opened) {
        navigate(buildWorkspaceAssetsPath(selectedAsset.id), search);
      }
    },
    [navigate, openEntityModal, search, selectedAsset],
  );

  async function attachImageFileIds(fileIds: string[]) {
    if (selectedAsset == null || fileIds.length === 0) {
      return;
    }
    setError(null);
    setMessage(null);
    const nextIds = [...new Set([...selectedAsset.imageFileIds, ...fileIds])];
    await updateSelectedAsset({ imageFileIds: nextIds });
  }

  async function setReferenceImageFileIds(fileIds: string[], statusMessage?: string) {
    if (selectedAsset == null) {
      return;
    }
    const attachedImageFileIds = new Set(selectedAsset.imageFileIds);
    const nextIds = [...new Set(fileIds.filter((id) => attachedImageFileIds.has(id)))].slice(0, REFERENCE_IMAGE_LIMIT);
    setError(null);
    setMessage(null);
    await updateSelectedAsset({ referenceImageFileIds: nextIds });
    setMessage(statusMessage ?? `${nextIds.length} reference image${nextIds.length === 1 ? "" : "s"} selected.`);
  }

  async function addReferenceImageFileIds(fileIds: string[]) {
    if (selectedAsset == null || fileIds.length === 0) {
      return;
    }
    const current = selectedAsset.referenceImageFileIds ?? [];
    const nextIds = [...current, ...fileIds];
    const normalizedNextIds = nextIds
      .filter((id, index, allIds) => allIds.indexOf(id) === index)
      .filter((id) => selectedAsset.imageFileIds.includes(id))
      .slice(0, REFERENCE_IMAGE_LIMIT);
    const addedCount = normalizedNextIds.filter((id) => !current.includes(id)).length;
    await setReferenceImageFileIds(
      nextIds,
      addedCount <= 0
        ? `${current.length} reference image${current.length === 1 ? "" : "s"} selected.`
        : `${normalizedNextIds.length} reference image${normalizedNextIds.length === 1 ? "" : "s"} selected.`,
    );
  }

  async function removeReferenceImageFileIds(fileIds: string[]) {
    if (selectedAsset == null || fileIds.length === 0) {
      return;
    }
    const removeIdSet = new Set(fileIds);
    const nextIds = (selectedAsset.referenceImageFileIds ?? []).filter((id) => !removeIdSet.has(id));
    await setReferenceImageFileIds(nextIds);
  }

  async function toggleReferenceImageFileId(fileId: string) {
    if (selectedAsset == null || !selectedAsset.imageFileIds.includes(fileId)) {
      return;
    }
    const current = selectedAsset.referenceImageFileIds ?? [];
    const nextIds = current.includes(fileId)
      ? current.filter((id) => id !== fileId)
      : [...current, fileId];
    await setReferenceImageFileIds(nextIds);
  }

  async function transferImageFileIdsToAsset(targetAssetId: string, fileIds: string[], mode: "copy" | "move") {
    const targetAsset = assets.find((asset) => asset.id === targetAssetId);
    if (targetAsset == null || fileIds.length === 0) {
      return;
    }
    const validImageFileIds = fileIds.filter((fileId) => imageFileById.has(fileId));
    if (validImageFileIds.length === 0) {
      setError("Drop image files onto an asset.");
      return;
    }
    setError(null);
    setMessage(null);
    const validImageFileIdSet = new Set(validImageFileIds);
    for (const asset of assets) {
      const nextIds =
        asset.id === targetAsset.id
          ? [...new Set([...asset.imageFileIds, ...validImageFileIds])]
          : mode === "move"
            ? asset.imageFileIds.filter((fileId) => !validImageFileIdSet.has(fileId))
            : asset.imageFileIds;
      if (
        nextIds.length === asset.imageFileIds.length &&
        nextIds.every((fileId, index) => fileId === asset.imageFileIds[index])
      ) {
        continue;
      }
      await runAction({
        action: "center.workspace.assets.update",
        opts: {
          assetId: asset.id,
          patch: {
            imageFileIds: nextIds,
            referenceImageFileIds:
              asset.id === targetAsset.id
                ? asset.referenceImageFileIds ?? []
                : (asset.referenceImageFileIds ?? []).filter((fileId) => nextIds.includes(fileId)),
          },
        },
      });
    }
    await assetsQuery.refetch();
    setMessage(`${validImageFileIds.length} image${validImageFileIds.length === 1 ? "" : "s"} ${mode === "copy" ? "copied" : "moved"} to ${targetAsset.name.trim() || formatAssetKind(targetAsset.kind)}.`);
  }

  async function removeImageFileIds(fileIds: string[]) {
    if (selectedAsset == null || fileIds.length === 0) {
      return;
    }
    setError(null);
    setMessage(null);
    const removeIdSet = new Set(fileIds);
    const nextImageFileIds = selectedAsset.imageFileIds.filter((id) => !removeIdSet.has(id));
    await updateSelectedAsset({
      imageFileIds: nextImageFileIds,
      referenceImageFileIds: (selectedAsset.referenceImageFileIds ?? []).filter((id) => !removeIdSet.has(id)),
    });
    setImageContextMenu(null);
    setMessage(`${fileIds.length} image${fileIds.length === 1 ? "" : "s"} removed.`);
  }

  const contextMenuRemovalIds = useMemo(() => {
    if (imageContextMenu == null || selectedAsset == null) {
      return [];
    }
    const clickedIsSelected = selectedAttachedImageFileIds.includes(imageContextMenu.fileId);
    if (clickedIsSelected && selectedAttachedImageFileIds.length > 0) {
      return selectedAttachedImageFileIds;
    }
    return selectedAsset.imageFileIds.includes(imageContextMenu.fileId) ? [imageContextMenu.fileId] : [];
  }, [imageContextMenu, selectedAsset, selectedAttachedImageFileIds]);
  const imageActionSubjects = useMemo(() => {
    if (imageContextMenu == null || selectedAsset == null) {
      return [];
    }
    const actionFileIds = contextMenuRemovalIds.length > 0
      ? contextMenuRemovalIds
      : selectedAsset.imageFileIds.includes(imageContextMenu.fileId)
        ? [imageContextMenu.fileId]
        : [];
    return actionFileIds.map((fileId) => {
      const file = imageFileById.get(fileId);
      return {
        entity: { entityType: "center.file", entityId: fileId },
        label: file ? workspaceFileBaseName(file.fileName) : fileId,
        path: buildWorkspaceFilePath(fileId),
        text: file?.fileName,
        source: "workspace.assets.gallery",
      };
    });
  }, [contextMenuRemovalIds, imageContextMenu, imageFileById, selectedAsset]);
  const imageEntityActions = useEntityActions(imageActionSubjects, {
    enabled: imageContextMenu != null,
  });
  const imageContextMenuItems = imageEntityActions.actions;

  const openImageContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLElement>, file: WorkspaceFileListEntry) => {
      event.preventDefault();
      event.stopPropagation();
      if (!selectionContext?.isSelected(fileSelection(file, selectedAsset).key)) {
        selectionContext?.replaceSelections([fileSelection(file, selectedAsset)]);
        setFileSelectionAnchorId(file.id);
      }
      setImageContextMenu({ fileId: file.id, x: event.clientX, y: event.clientY });
    },
    [selectedAsset, selectionContext],
  );

  const onUploadImages = useCallback(
    async (files: File[]) => {
      if (selectedAsset == null || files.length === 0 || isUploading) {
        return;
      }
      setIsUploading(true);
      setError(null);
      setMessage(null);
      try {
        const uploadedIds: string[] = [];
        for (const file of files) {
          uploadedIds.push(await uploadWorkspaceImage(selectedAsset, file));
        }
        await refetchAll();
        await attachImageFileIds(uploadedIds);
        setMessage(`${uploadedIds.length} image${uploadedIds.length === 1 ? "" : "s"} uploaded.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setIsUploading(false);
      }
    },
    [attachImageFileIds, isUploading, refetchAll, selectedAsset],
  );

  const handleImageDragOver = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (selectedAsset == null || isUploading || !transferMayContainFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setIsDraggingImages(true);
    },
    [isUploading, selectedAsset],
  );

  const handleImageDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }
    setIsDraggingImages(false);
  }, []);

  const handleImageDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (hasDraggedWorkspaceFileIds(event)) {
        return;
      }
      const files = imageFilesFromTransfer(event.dataTransfer);
      if (selectedAsset == null || files.length === 0) {
        setIsDraggingImages(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setIsDraggingImages(false);
      void onUploadImages(files);
    },
    [onUploadImages, selectedAsset],
  );

  const handleReferenceImagesDragOver = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (selectedAsset == null || !transferMayContainWorkspaceFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      setReferenceDropActive(true);
    },
    [selectedAsset],
  );

  const handleReferenceImagesDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }
    setReferenceDropActive(false);
  }, []);

  const handleReferenceImagesDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      const fileIds = parseDraggedWorkspaceFileIds(event);
      if (fileIds.length === 0) {
        setReferenceDropActive(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setReferenceDropActive(false);
      void addReferenceImageFileIds(fileIds);
    },
    [selectedAsset],
  );

  const handleMainImagesDragOver = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (selectedAsset == null || !transferMayContainWorkspaceFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      setMainImageDropActive(true);
    },
    [selectedAsset],
  );

  const handleMainImagesDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }
    setMainImageDropActive(false);
  }, []);

  const handleMainImagesDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      const fileIds = parseDraggedWorkspaceFileIds(event);
      if (fileIds.length === 0) {
        setMainImageDropActive(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setMainImageDropActive(false);
      void removeReferenceImageFileIds(fileIds);
    },
    [selectedAsset],
  );

  const handleAssetRowDragOver = useCallback((assetId: string, event: ReactDragEvent<HTMLButtonElement>) => {
    if (!hasDraggedWorkspaceFileIds(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
    setDropTargetAssetId(assetId);
  }, []);

  const handleAssetRowDragLeave = useCallback((assetId: string, event: ReactDragEvent<HTMLButtonElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }
    setDropTargetAssetId((current) => (current === assetId ? null : current));
  }, []);

  const handleAssetRowDrop = useCallback(
    (assetId: string, event: ReactDragEvent<HTMLButtonElement>) => {
      const fileIds = parseDraggedWorkspaceFileIds(event);
      if (fileIds.length === 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setDropTargetAssetId(null);
      void transferImageFileIdsToAsset(assetId, fileIds, event.altKey ? "copy" : "move");
    },
    [assets, assetsQuery, imageFileById],
  );

  const handleAssetRowDragStart = useCallback(
    (assetId: string, event: ReactDragEvent<HTMLButtonElement>) => {
      const asset = assets.find((entry) => entry.id === assetId);
      if (!asset) {
        return;
      }
      setDraggedWorkspaceAssetData(event, {
        assetId: asset.id,
        kind: asset.kind,
        name: asset.name,
        description: asset.description,
        imageFileIds: asset.imageFileIds,
        referenceImageFileIds: asset.referenceImageFileIds ?? [],
      });
    },
    [assets],
  );

  useEffect(() => {
    if (selectedAsset == null) {
      return;
    }

    function onWindowDragOver(event: globalThis.DragEvent) {
      if (isUploading || !transferMayContainFiles(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
      setIsDraggingImages(true);
    }

    function onWindowDrop(event: globalThis.DragEvent) {
      const files = imageFilesFromTransfer(event.dataTransfer);
      if (files.length === 0) {
        setIsDraggingImages(false);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setIsDraggingImages(false);
      void onUploadImages(files);
    }

    function onWindowDragEnd() {
      setIsDraggingImages(false);
    }

    window.addEventListener("dragover", onWindowDragOver);
    window.addEventListener("drop", onWindowDrop, true);
    window.addEventListener("dragend", onWindowDragEnd);
    return () => {
      window.removeEventListener("dragover", onWindowDragOver);
      window.removeEventListener("drop", onWindowDrop, true);
      window.removeEventListener("dragend", onWindowDragEnd);
    };
  }, [isUploading, onUploadImages, selectedAsset]);

  if (!isAuthReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="assets"
        initialSizes={[28, 72]}
        minWidths={[220, 360]}
        listTitle="Assets"
        detailTitle="Asset details"
        label="Loading session."
      />
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (assetsQuery.isLoading) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="assets"
        initialSizes={[28, 72]}
        minWidths={[220, 360]}
        listTitle="Assets"
        detailTitle="Asset details"
        label="Loading assets from the workspace backend."
      />
    );
  }

  const detailTitle = draftName.trim() || selectedAsset?.name.trim() || "Asset";

  return (
    <div
      style={dropRootStyle}
      onDragOver={handleImageDragOver}
      onDragEnter={handleImageDragOver}
      onDragLeave={handleImageDragLeave}
      onDrop={handleImageDrop}
    >
      <WorkspaceListDetailView
        storageKey="assets"
        initialSizes={[28, 72]}
        minWidths={[220, 360]}
        items={groupedAssets}
        getItemId={(asset) => asset.id}
        selectedItemId={selectedAsset?.id ?? null}
        onSelectItem={(id) => navigate(buildWorkspaceAssetsPath(id))}
        getItemEntity={(asset) => ({ entityType: "center.asset", entityId: asset.id })}
        getItemEntityLabel={(asset) => asset.name.trim() || formatAssetKind(asset.kind)}
        getItemEntityPath={(asset) => buildWorkspaceAssetsPath(asset.id)}
        getItemEntityText={(asset) =>
          `${formatAssetKind(asset.kind)} with ${asset.imageFileIds.length} image${asset.imageFileIds.length === 1 ? "" : "s"}`
        }
        isItemDropHighlighted={(asset) => dropTargetAssetId === asset.id}
        onItemDragStart={handleAssetRowDragStart}
        onItemDragOver={handleAssetRowDragOver}
        onItemDragLeave={handleAssetRowDragLeave}
        onItemDrop={handleAssetRowDrop}
        listSectionKey={(asset) => asset.kind}
        listSectionLabel={assetSectionLabel}
        listSectionOrder={["character", "environment", "object"]}
        listSectionHeaderActions={sectionHeaderActions}
        listHeader={
          <WorkspaceColumnHeader
            title="Assets"
            leading={<FiImage aria-hidden />}
            splitColumnSide="left"
          />
        }
        listEmpty={<WorkspaceListEmptyState>No assets yet.</WorkspaceListEmptyState>}
        renderListItem={(asset) => {
          const name = asset.name.trim() || formatAssetKind(asset.kind);
          return (
            <WorkspaceListRow
              title={name}
              titleText={name}
              token={formatAssetKind(asset.kind)}
              tokenTitle={formatAssetKind(asset.kind)}
              accessory={
                <ListItemCtxChip
                  icon={<FiImage size={12} />}
                  count={asset.imageFileIds.length}
                  label={dropTargetAssetId === asset.id ? "drop" : "drag to canvas"}
                />
              }
            />
          );
        }}
        rightEmpty={<WorkspaceListEmptyState>Select an asset.</WorkspaceListEmptyState>}
        rightPanel={
          selectedAsset ? (
            <WorkspaceColumnView grow padding="none" scroll="hidden">
            <WorkspaceColumnHeader
              title={detailTitle}
              leading={<FiImage aria-hidden />}
              splitColumnSide="right"
              actions={
                <>
                  <WorkspaceButton
                    type="button"
                    appearance="chrome"
                    size="sm"
                    icon={<FiUploadCloud aria-hidden />}
                    onClick={() => imageInputRef.current?.click()}
                    disabled={isUploading}
                  >
                    {isUploading ? "Uploading" : "Upload"}
                  </WorkspaceButton>
                  <WorkspaceButton
                    type="button"
                    appearance="primary"
                    size="sm"
                    icon={<FiSave aria-hidden />}
                    onClick={() => void saveDraft()}
                    disabled={isSaving}
                  >
                    {isSaving ? "Saving" : "Save"}
                  </WorkspaceButton>
                </>
              }
            />
            <WorkspaceEntityContextRows
              entityType="center.asset"
              context={{
                kind: draftKind,
                imageCount: selectedImageFiles.length,
                message,
                error,
              }}
              views={WORKSPACE_ASSET_ENTITY_CONTEXT_VIEWS}
            />
            <div
              style={{
                padding: "0 var(--workspace-column-content-x-inset)",
                color: "var(--workspace-text-muted)",
                fontSize: "0.74rem",
              }}
            >
              Drag up to four images into References, then drag this asset into Canvas to use them in prompts.
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: "none" }}
              onChange={(event) => {
                const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
                event.currentTarget.value = "";
                void onUploadImages(files);
              }}
            />
            <div style={detailBodyStyle}>
              <section style={detailFormGridStyle}>
                <label style={fieldLabelStyle}>
                  Name
                  <input
                    value={draftName}
                    onChange={(event) => setDraftName(event.currentTarget.value)}
                    style={fieldControlStyle}
                  />
                </label>
                <div style={fieldLabelStyle}>
                  <span>Type</span>
                  <CenterSelect
                    value={draftKind}
                    onChange={(value) => setDraftKind(value as WorkspaceAssetKind)}
                    ariaLabel="Asset type"
                    options={[
                      { value: "character", label: "Character" },
                      { value: "environment", label: "Environment" },
                      { value: "object", label: "Asset" },
                    ]}
                    fullWidth
                  />
                </div>
              </section>
              <label style={fieldLabelStyle}>
                Description
                <textarea
                  value={draftDescription}
                  onChange={(event) => setDraftDescription(event.currentTarget.value)}
                  rows={5}
                  style={{ ...fieldControlStyle, lineHeight: 1.45, resize: "vertical" }}
                />
              </label>
              <WorkspaceUiProvider
                placementPath={WORKSPACE_UI_PLACEMENTS.assetsImages}
                thumbnailSize={{ defaultValue: 1.65, min: 1, max: 2.5, step: 0.1 }}
              >
                {({ thumbnailSize }) => {
                  const imageThumbnailScale = thumbnailSize?.value ?? 1.65;
                  const referenceThumbnailScale = Math.min(imageThumbnailScale, 1.55);
                  return (
              <section style={sectionStyle}>
                <div style={sectionHeaderStyle}>
                  <h2 style={sectionTitleStyle}>Images</h2>
                  <span style={mutedTextStyle}>
                    {selectedImageFiles.length} attached · {selectedReferenceImageFiles.length} references
                  </span>
                </div>
                <div
                  onDragOver={handleReferenceImagesDragOver}
                  onDragEnter={handleReferenceImagesDragOver}
                  onDragLeave={handleReferenceImagesDragLeave}
                  onDrop={handleReferenceImagesDrop}
                  style={{
                    display: "flex",
                    minWidth: 0,
                    flexDirection: "column",
                    gap: "0.45rem",
                    padding: "0.55rem",
                    border: `1px ${referenceDropActive ? "solid" : "dashed"} ${
                      referenceDropActive ? "var(--workspace-accent-cyan)" : "var(--workspace-border)"
                    }`,
                    borderRadius: "0.65rem",
                    background: referenceDropActive ? "rgba(34, 211, 238, 0.1)" : "var(--workspace-panel-soft)",
                  }}
                >
                  <div style={sectionHeaderStyle}>
                    <h3 style={sectionTitleStyle}>References</h3>
                    <span style={mutedTextStyle}>
                      {selectedReferenceImageFiles.length}/{REFERENCE_IMAGE_LIMIT}
                    </span>
                  </div>
                  {selectedReferenceImageFiles.length > 0 ? (
                    <FileBrowserIconGrid
                      iconScale={referenceThumbnailScale}
                      minColumnWidth={workspaceThumbnailGridMinColumnWidth(referenceThumbnailScale, {
                        min: 3.25,
                        multiplier: 3.25,
                      })}
                      gap="0.45rem"
                    >
                      {selectedReferenceImageFiles.map((file) => (
                        <AttachedImageTile
                          key={file.id}
                          file={file}
                          asset={selectedAsset}
                          isAuthReady={isAuthReady}
                          isAuthenticated={isAuthenticated}
                          isSelectedForInspector={isWorkspaceImageSelected(file)}
                          draggedFileIds={draggedWorkspaceFileIdsFor(file.id)}
                          displayMode="thumbs"
                          thumbnailScale={referenceThumbnailScale}
                          onOpen={() => openWorkspaceFile(file)}
                          onOpenLightbox={() =>
                            lightboxModal.open({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id })
                          }
                          onSelect={handleWorkspaceFileSelect}
                          onContextMenu={openImageContextMenu}
                          isReferenceImage
                          onToggleReference={(fileId) => void toggleReferenceImageFileId(fileId)}
                        />
                      ))}
                    </FileBrowserIconGrid>
                  ) : (
                    <WorkspaceListEmptyState>Drop images here.</WorkspaceListEmptyState>
                  )}
                </div>
                <div
                  onDragOver={handleMainImagesDragOver}
                  onDragEnter={handleMainImagesDragOver}
                  onDragLeave={handleMainImagesDragLeave}
                  onDrop={handleMainImagesDrop}
                  style={{
                    display: "flex",
                    minWidth: 0,
                    flexDirection: "column",
                    gap: "0.5rem",
                    padding: mainImageDropActive ? "0.45rem" : 0,
                    border: mainImageDropActive
                      ? "1px solid var(--workspace-accent-cyan)"
                      : "1px solid transparent",
                    borderRadius: "0.65rem",
                    background: mainImageDropActive ? "rgba(34, 211, 238, 0.08)" : "transparent",
                  }}
                >
                  <WorkspaceAssetImageFilterPanel
                    ariaLabel="Image display mode"
                    placements={imageFilterPlacements}
                    queryResultById={queryResultById}
                    imageFiles={selectedMainImageFiles}
                    activeFilterId={activeImageFilterId}
                    onActiveFilterIdChange={setActiveImageFilterId}
                    prompt={imageFilterPrompt}
                    onPromptChange={setImageFilterPrompt}
                    isComposerOpen={isImageFilterComposerOpen}
                    onComposerOpenChange={setIsImageFilterComposerOpen}
                    isWorking={isGeneratingImageFilter}
                    message={imageFilterMessage}
                    error={error}
                    onCreateOrUpdateFilter={generateImageFilter}
                    onRerunFilter={rerunImageFilter}
                    onDeleteFilter={deleteImageFilter}
                    onOpenFilterEntity={openImageFilterEntityModal}
                    selectionOrigin={assetSelectionOrigin(selectedAsset)}
                    trailingControls={<WorkspaceDefaultUiControls sizeAriaLabel="Image thumbnail size" />}
                    emptyLabel={selectedImageFiles.length > 0 ? "No other images." : "No images attached."}
                    gridGap="0.45rem"
                    renderEmptyState={(label) => <WorkspaceListEmptyState>{label}</WorkspaceListEmptyState>}
                  />
                </div>
              </section>
                  );
                }}
              </WorkspaceUiProvider>
            </div>
            </WorkspaceColumnView>
          ) : null
        }
      />
      {imageContextMenu != null && (contextMenuRemovalIds.length > 0 || imageContextMenuItems.length > 0) ? (
        <WorkspaceContextMenu
          position={imageContextMenu}
          minWidth="11rem"
          onClick={(event) => event.stopPropagation()}
        >
          {contextMenuRemovalIds.length > 0 ? (
            <WorkspaceButton
              type="button"
              appearance="fileBrowserContextMenuItem"
              role="menuitem"
              onClick={() => void removeImageFileIds(contextMenuRemovalIds)}
            >
              Remove {contextMenuRemovalIds.length === 1 ? "image" : `${contextMenuRemovalIds.length} images`}
            </WorkspaceButton>
          ) : null}
          {imageContextMenuItems.map((item) => (
            <WorkspaceButton
              key={item.id}
              type="button"
              appearance="fileBrowserContextMenuItem"
              role="menuitem"
              disabled={item.disabled}
              style={{
                color: item.tone === "danger" ? "var(--center-brand-rose)" : undefined,
                opacity: item.disabled ? 0.55 : 1,
              }}
              onClick={() => {
                if (item.disabled) {
                  return;
                }
                setImageContextMenu(null);
                void item.onSelect();
              }}
            >
              {item.label}
            </WorkspaceButton>
          ))}
        </WorkspaceContextMenu>
      ) : null}
      {isDraggingImages ? <div style={dropOverlayStyle}>Drop images to add them</div> : null}
    </div>
  );
}
