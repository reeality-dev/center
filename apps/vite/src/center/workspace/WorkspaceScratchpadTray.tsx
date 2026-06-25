import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { FiPlus, FiTrash2, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { FileBrowserIconGrid } from "./IconGrid.js";
import { buildWorkspaceFilePath } from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { useWorkspaceProtectedAccessState } from "./workspaceProtectedAccess.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUpload,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";
import {
  clearWorkspaceEntityDragData,
  getActiveWorkspaceEntityDragData,
  readWorkspaceEntityDragData,
  WorkspaceEntityBoundary,
  writeWorkspaceEntityDragData,
  type WorkspaceEntityDragData,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import {
  WorkspaceEntityThumbnailAdapter,
  type WorkspaceEntityThumbnailAdapterItem,
} from "./WorkspaceEntityThumbnailAdapter.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import {
  useOptionalOpenWorkspaceEntityModal,
  useWorkspaceEntityModalRenderer,
} from "./WorkspaceEntityModal.js";
import { WorkspaceContextMenu } from "./WorkspaceContextMenu.js";
import {
  parseDraggedWorkspaceAssetDataFromDataTransfer,
  parseDraggedWorkspaceFileIdsFromDataTransfer,
} from "./workspaceFileDragData.js";
import { buildWorkspaceEntityPath, workspaceEntityTypeLabel } from "./workspaceEntityRegistry.js";
import {
  workspaceChromeImportanceStyle,
  workspaceChromeImportanceValue,
} from "./workspaceChromeStyles.js";

type ScratchpadItem = {
  id: string;
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  addedAt: string;
};

type Scratchpad = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  items: ScratchpadItem[];
};

type ScratchpadsState = {
  scratchpads: Scratchpad[];
  activeScratchpadId: string | null;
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
};

type WorkspaceFilesPayload = {
  files: WorkspaceFileListEntry[];
};

const SCRATCHPAD_ENTITY_TYPE = "center.scratchpad";
const MINI_TRAY_WIDTH = "2.55rem";
const MINI_TRAY_PULL_OUT_WIDTH = "8.5rem";
const MINI_TRAY_ITEM_SIZE_REM = 1.85;
const MINI_TRAY_ITEM_GAP_REM = 0.24;
const MINI_TRAY_PADDING_REM = 0.28;
const MINI_TRAY_MAX_VISIBLE_ITEMS = 5;
const SCRATCHPAD_QUERY_OPTIONS = { retry: false } as const;

type ScratchpadItemContextMenu = {
  scratchpadId: string;
  itemId: string;
  x: number;
  y: number;
};

function scratchpadStateEqual(left: ScratchpadsState, right: ScratchpadsState): boolean {
  if (left.activeScratchpadId !== right.activeScratchpadId || left.updatedAt !== right.updatedAt) {
    return false;
  }
  if (left.scratchpads.length !== right.scratchpads.length) {
    return false;
  }
  return left.scratchpads.every((scratchpad, index) => {
    const other = right.scratchpads[index];
    if (
      !other ||
      scratchpad.id !== other.id ||
      scratchpad.title !== other.title ||
      scratchpad.createdAt !== other.createdAt ||
      scratchpad.updatedAt !== other.updatedAt ||
      scratchpad.items.length !== other.items.length
    ) {
      return false;
    }
    return scratchpad.items.every((item, itemIndex) => {
      const otherItem = other.items[itemIndex];
      return (
        otherItem != null &&
        item.id === otherItem.id &&
        item.entity.entityType === otherItem.entity.entityType &&
        item.entity.entityId === otherItem.entity.entityId &&
        item.label === otherItem.label &&
        item.path === otherItem.path &&
        item.text === otherItem.text &&
        item.addedAt === otherItem.addedAt
      );
    });
  });
}

function focusRemainsInside(event: FocusEvent<HTMLElement>): boolean {
  const relatedTarget = event.relatedTarget;
  return relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget);
}

function isPointerInScratchpadPullRegion(event: Pick<globalThis.DragEvent, "clientX" | "clientY">): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    Number.isFinite(event.clientX) &&
    Number.isFinite(event.clientY) &&
    event.clientX <= window.innerWidth / 3 &&
    event.clientY >= (window.innerHeight * 2) / 3
  );
}

function nowIso(): string {
  return new Date().toISOString();
}

function scratchpadItemId(entity: WorkspaceEntityReference): string {
  return `${entity.entityType.trim()}:${entity.entityId.trim()}:${entity.revisionId?.trim() ?? ""}`;
}

function scratchpadItemFromDrag(detail: WorkspaceEntityDragData): ScratchpadItem | null {
  const entityType = detail.entity.entityType.trim();
  const entityId = detail.entity.entityId.trim();
  if (!entityType || !entityId) {
    return null;
  }
  const entity: WorkspaceEntityReference = {
    entityType,
    entityId,
    revisionId: detail.entity.revisionId?.trim() || undefined,
  };
  return {
    id: scratchpadItemId(entity),
    entity,
    label: detail.label?.trim() || undefined,
    path: detail.path?.trim() || buildWorkspaceEntityPath(entity) || undefined,
    text: detail.text?.trim() || undefined,
    addedAt: nowIso(),
  };
}

function scratchpadItemFromFile(file: WorkspaceFileListEntry): ScratchpadItem {
  const entity = { entityType: "center.file", entityId: file.id };
  return {
    id: scratchpadItemId(entity),
    entity,
    label: file.fileName.split("/").filter(Boolean).at(-1) ?? file.fileName,
    path: buildWorkspaceFilePath(file.id),
    text: file.fileName,
    addedAt: nowIso(),
  };
}

function scratchpadItemFromFileId(fileId: string): ScratchpadItem {
  const entity = { entityType: "center.file", entityId: fileId };
  return {
    id: scratchpadItemId(entity),
    entity,
    label: "File",
    path: buildWorkspaceFilePath(fileId),
    addedAt: nowIso(),
  };
}

function scratchpadItemFromAsset(asset: {
  assetId: string;
  name: string;
  description?: string;
}): ScratchpadItem {
  const entity = { entityType: "center.asset", entityId: asset.assetId };
  return {
    id: scratchpadItemId(entity),
    entity,
    label: asset.name,
    path: buildWorkspaceEntityPath(entity) ?? undefined,
    text: asset.description,
    addedAt: nowIso(),
  };
}

function mergeScratchpadItems(current: ScratchpadItem[], additions: ScratchpadItem[]): ScratchpadItem[] {
  const byId = new Map<string, ScratchpadItem>();
  for (const item of current) {
    byId.set(item.id, item);
  }
  for (const item of additions) {
    byId.set(item.id, item);
  }
  return [...byId.values()].slice(0, 200);
}

function miniTrayHeightForItems(itemCount: number): string {
  const visibleItems = Math.max(1, Math.min(MINI_TRAY_MAX_VISIBLE_ITEMS, itemCount));
  const gaps = Math.max(0, visibleItems - 1) * MINI_TRAY_ITEM_GAP_REM;
  const height = visibleItems * MINI_TRAY_ITEM_SIZE_REM + gaps + MINI_TRAY_PADDING_REM * 2;
  return `${height.toFixed(2)}rem`;
}

function miniTrayShellStyle(isPulledOut: boolean, itemCount: number): CSSProperties {
  return {
    width: MINI_TRAY_WIDTH,
    height: miniTrayHeightForItems(itemCount),
    overflow: "visible",
    boxSizing: "border-box",
    position: "relative",
    zIndex: isPulledOut ? 45 : 1,
  };
}

function miniTraySurfaceStyle(
  active: boolean,
  isDropTarget: boolean,
  isPulledOut: boolean,
  importance = 1,
  itemCount = 1,
): CSSProperties {
  const value = workspaceChromeImportanceValue(importance);
  const engaged = value >= 0.8 || isDropTarget || isPulledOut;
  const height = miniTrayHeightForItems(itemCount);
  return {
    display: "grid",
    alignContent: "start",
    gridTemplateColumns: "1.85rem",
    gap: "0.24rem",
    position: "absolute",
    left: 0,
    top: 0,
    width: isPulledOut ? MINI_TRAY_PULL_OUT_WIDTH : MINI_TRAY_WIDTH,
    height,
    maxHeight: miniTrayHeightForItems(MINI_TRAY_MAX_VISIBLE_ITEMS),
    overflow: "hidden",
    boxSizing: "border-box",
    padding: "0.28rem",
    borderRadius: "0 0.85rem 0.85rem 0",
    borderTop: isDropTarget
      ? "1px solid rgba(34, 211, 238, 0.85)"
      : engaged
        ? "1px solid var(--workspace-border-strong)"
        : "1px solid transparent",
    borderRight: isDropTarget
      ? "1px solid rgba(34, 211, 238, 0.85)"
      : engaged
        ? "1px solid var(--workspace-border-strong)"
        : "1px solid transparent",
    borderBottom: isDropTarget
      ? "1px solid rgba(34, 211, 238, 0.85)"
      : engaged
        ? "1px solid var(--workspace-border-strong)"
        : "1px solid transparent",
    borderLeft: 0,
    background: !engaged
      ? "linear-gradient(180deg, rgba(18, 18, 20, 0.2), rgba(10, 10, 11, 0.08))"
      : active
      ? "linear-gradient(180deg, rgba(22, 78, 99, 0.42), rgba(10, 10, 11, 0.92))"
      : "linear-gradient(180deg, rgba(18, 18, 20, 0.96), rgba(10, 10, 11, 0.9))",
    boxShadow: isDropTarget
      ? "0 0 0 2px rgba(34, 211, 238, 0.16), 0 14px 34px rgba(0, 0, 0, 0.46)"
      : engaged
        ? "0 14px 34px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.06)"
        : "none",
    transformOrigin: "left center",
    transition:
      "width 180ms ease, border-color 180ms ease, box-shadow 180ms ease, background 180ms ease",
  };
}

function MiniScratchpadItem({
  item,
  file,
  isAuthReady,
  isAuthenticated,
  importance,
  onOpen,
}: {
  item: ScratchpadItem;
  file?: WorkspaceFileListEntry;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  importance: number;
  onOpen: () => void;
}) {
  const label = item.label?.trim() || file?.fileName || workspaceEntityTypeLabel(item.entity.entityType);
  return (
    <WorkspaceEntityBoundary
      entity={item.entity}
      label={label}
      path={item.path}
      text={item.text}
      source="workspace.scratchpad"
      style={{ display: "contents" }}
    >
      <button
        type="button"
        draggable
        aria-label={label}
        title={label}
        onClick={onOpen}
        onDragStart={(event) => {
          event.stopPropagation();
          writeWorkspaceEntityDragData(event.dataTransfer, {
            entity: item.entity,
            label,
            path: item.path,
            text: item.text,
            source: "workspace.scratchpad",
          });
        }}
        onDragEnd={clearWorkspaceEntityDragData}
        style={{
          ...workspaceChromeImportanceStyle(importance),
          display: "grid",
          placeItems: "center",
          width: "1.85rem",
          height: "1.85rem",
          minWidth: 0,
          padding: 0,
          border: "1px solid rgba(148, 163, 184, 0.16)",
          borderRadius: "0.42rem",
          background: "rgba(15, 23, 42, 0.45)",
          color: "var(--workspace-text)",
          cursor: "grab",
          overflow: "hidden",
        }}
      >
        {file ? (
          <WorkspaceFileTileVisual
            fileId={file.id}
            fileName={file.fileName}
            contentType={file.contentType}
            size={file.size}
            isAuthReady={isAuthReady}
            isAuthenticated={isAuthenticated}
            frame="bare"
            iconScale={0.72}
          />
        ) : (
          <span aria-hidden style={{ fontSize: "0.72rem", fontWeight: 800 }}>
            {(label.trim().slice(0, 1) || "?").toUpperCase()}
          </span>
        )}
      </button>
    </WorkspaceEntityBoundary>
  );
}

export function WorkspaceScratchpadTray() {
  const { isAuthenticated, isAuthReady, workspace } = useCenterSession();
  const workspaceProtectedAccess = useWorkspaceProtectedAccessState({
    enabled: isAuthReady && isAuthenticated,
    workspaceId: workspace?.id,
  });
  const canUseProtectedWorkspaceFiles =
    isAuthReady &&
    isAuthenticated &&
    typeof workspace?.id === "string" &&
    workspace.id.trim() !== "" &&
    workspaceProtectedAccess.hasBackendGrant;
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const scratchpadsQuery = useActionQuery<"center.workspace.scratchpads.get", undefined, ScratchpadsState>(
    "center.workspace.scratchpads.get",
    undefined,
    {
      ...SCRATCHPAD_QUERY_OPTIONS,
      enabled: canUseProtectedWorkspaceFiles,
    },
  );
  const filesQuery = useActionQuery<"center.workspace.files.list", undefined, WorkspaceFilesPayload>(
    "center.workspace.files.list",
    undefined,
    {
      ...SCRATCHPAD_QUERY_OPTIONS,
      enabled: canUseProtectedWorkspaceFiles,
    },
  );
  const [state, setState] = useState<ScratchpadsState>({
    scratchpads: [],
    activeScratchpadId: null,
  });
  const [isDragInScratchpadPullRegion, setIsDragInScratchpadPullRegion] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [trayHovered, setTrayHovered] = useState(false);
  const [itemContextMenu, setItemContextMenu] = useState<ScratchpadItemContextMenu | null>(null);
  const scratchpadDropRegionRef = useRef<HTMLDivElement | null>(null);
  const draggedScratchpadItemRef = useRef<{ scratchpadId: string; itemId: string } | null>(null);
  const lastDragPointRef = useRef<{ x: number; y: number } | null>(null);
  const stateRef = useRef(state);
  const lastSyncedScratchpadsStateRef = useRef<ScratchpadsState | null>(null);
  const scratchpadUndoStackRef = useRef<ScratchpadsState[]>([]);
  const scratchpadRedoStackRef = useRef<ScratchpadsState[]>([]);
  const applyingScratchpadHistoryRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const updateDragPullRegion = (event: globalThis.DragEvent) => {
      if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
        lastDragPointRef.current = { x: event.clientX, y: event.clientY };
      }
      setIsDragInScratchpadPullRegion(isPointerInScratchpadPullRegion(event));
    };
    const clearDragActive = () => {
      setIsDragInScratchpadPullRegion(false);
      setDropTargetId(null);
    };
    const clearOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clearDragActive();
      }
    };
    window.addEventListener("dragstart", updateDragPullRegion, true);
    window.addEventListener("dragenter", updateDragPullRegion, true);
    window.addEventListener("dragover", updateDragPullRegion, true);
    window.addEventListener("dragend", clearDragActive, true);
    window.addEventListener("drop", clearDragActive, true);
    window.addEventListener("pointerup", clearDragActive, true);
    window.addEventListener("keydown", clearOnEscape);
    return () => {
      window.removeEventListener("dragstart", updateDragPullRegion, true);
      window.removeEventListener("dragenter", updateDragPullRegion, true);
      window.removeEventListener("dragover", updateDragPullRegion, true);
      window.removeEventListener("dragend", clearDragActive, true);
      window.removeEventListener("drop", clearDragActive, true);
      window.removeEventListener("pointerup", clearDragActive, true);
      window.removeEventListener("keydown", clearOnEscape);
    };
  }, []);

  useEffect(() => {
    if (itemContextMenu == null) {
      return;
    }
    const closeMenu = () => setItemContextMenu(null);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };
    window.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [itemContextMenu]);

  useEffect(() => {
    if (canUseProtectedWorkspaceFiles) {
      return;
    }
    lastSyncedScratchpadsStateRef.current = null;
    scratchpadUndoStackRef.current = [];
    scratchpadRedoStackRef.current = [];
    setState({
      scratchpads: [],
      activeScratchpadId: null,
    });
  }, [canUseProtectedWorkspaceFiles, workspace?.id]);

  useEffect(() => {
    if (!scratchpadsQuery.data) {
      return;
    }
    const nextState = {
      scratchpads: scratchpadsQuery.data.scratchpads ?? [],
      activeScratchpadId: scratchpadsQuery.data.activeScratchpadId ?? null,
      updatedAt: scratchpadsQuery.data.updatedAt,
    };
    if (
      lastSyncedScratchpadsStateRef.current &&
      scratchpadStateEqual(lastSyncedScratchpadsStateRef.current, nextState)
    ) {
      return;
    }
    lastSyncedScratchpadsStateRef.current = nextState;
    setState((current) => (scratchpadStateEqual(current, nextState) ? current : nextState));
  }, [scratchpadsQuery.data]);

  const filesById = useMemo(
    () => new Map((filesQuery.data?.files ?? []).map((file) => [file.id, file] as const)),
    [filesQuery.data?.files],
  );

  const activeScratchpad =
    state.scratchpads.find((scratchpad) => scratchpad.id === state.activeScratchpadId) ??
    state.scratchpads[0] ??
    null;

  const persistState = useCallback(async (
    nextState: ScratchpadsState,
    options?: { recordHistory?: boolean; clearHistory?: boolean },
  ) => {
    const recordHistory = options?.recordHistory ?? true;
    if (options?.clearHistory) {
      scratchpadUndoStackRef.current = [];
      scratchpadRedoStackRef.current = [];
    }
    if (recordHistory && !applyingScratchpadHistoryRef.current) {
      scratchpadUndoStackRef.current.push(stateRef.current);
      scratchpadRedoStackRef.current = [];
    }
    setState(nextState);
    lastSyncedScratchpadsStateRef.current = nextState;
    await runAction({
      action: "center.workspace.scratchpads.put",
      opts: {
        scratchpads: nextState.scratchpads,
        activeScratchpadId: nextState.activeScratchpadId,
      },
    });
    void scratchpadsQuery.refetch();
  }, [scratchpadsQuery]);

  const createScratchpad = useCallback(async () => {
    const createdAt = nowIso();
    const scratchpad: Scratchpad = {
      id: crypto.randomUUID(),
      title: `Scratchpad ${state.scratchpads.length + 1}`,
      createdAt,
      updatedAt: createdAt,
      items: [],
    };
    await persistState({
      scratchpads: [...state.scratchpads, scratchpad],
      activeScratchpadId: scratchpad.id,
    }, { recordHistory: false, clearHistory: true });
    return scratchpad;
  }, [persistState, state.scratchpads]);

  const updateScratchpadItems = useCallback(async (scratchpadId: string, items: ScratchpadItem[]) => {
    const updatedAt = nowIso();
    let found = false;
    const nextScratchpads = state.scratchpads.map((scratchpad) => {
      if (scratchpad.id !== scratchpadId) {
        return scratchpad;
      }
      found = true;
      return { ...scratchpad, items, updatedAt };
    });
    if (!found) {
      nextScratchpads.push({
        id: scratchpadId,
        title: `Scratchpad ${state.scratchpads.length + 1}`,
        createdAt: updatedAt,
        updatedAt,
        items,
      });
    }
    await persistState({
      scratchpads: nextScratchpads,
      activeScratchpadId: scratchpadId,
    });
  }, [persistState, state.scratchpads]);

  const ensureScratchpadForDrop = useCallback(async (scratchpadId?: string | null): Promise<Scratchpad> => {
    const existing =
      state.scratchpads.find((scratchpad) => scratchpad.id === scratchpadId) ??
      activeScratchpad;
    if (existing) {
      return existing;
    }
    const createdAt = nowIso();
    const scratchpad: Scratchpad = {
      id: crypto.randomUUID(),
      title: "Scratchpad 1",
      createdAt,
      updatedAt: createdAt,
      items: [],
    };
    const nextState = {
      scratchpads: [scratchpad],
      activeScratchpadId: scratchpad.id,
    };
    await persistState(nextState);
    return scratchpad;
  }, [activeScratchpad, persistState, state.scratchpads]);

  const uploadDroppedFiles = useCallback(async (scratchpadId: string, files: File[]) => {
    const uploaded: ScratchpadItem[] = [];
    for (const file of files) {
      const prep = await runAction<
        "center.workspace.files.prepareUpload",
        { fileName: string; size: number; contentType?: string },
        WorkspaceEncryptedFileUploadPreparation
      >({
        action: "center.workspace.files.prepareUpload",
        opts: {
          fileName: `scratchpads/${scratchpadId}/${file.name}`,
          size: file.size,
          contentType: file.type || "application/octet-stream",
        },
      });
      const upload = await prepareWorkspaceEncryptedUpload({
        blob: file,
        preparation: prep,
      });
      await putWorkspaceUpload(prep.uploadUrl, upload.body, upload.contentType);
      const completed = await runAction<
        "center.workspace.files.completeUpload",
        { fileId: string; encryption?: unknown },
        { file: WorkspaceFileListEntry }
      >({
        action: "center.workspace.files.completeUpload",
        opts: upload.encryption
          ? { fileId: prep.fileId, encryption: upload.encryption }
          : { fileId: prep.fileId },
      });
      uploaded.push(scratchpadItemFromFile(completed.file));
    }
    void filesQuery.refetch();
    return uploaded;
  }, [filesQuery]);

  const addDroppedItems = useCallback(async (event: DragEvent<HTMLElement>, scratchpadId?: string | null) => {
    const scratchpad = await ensureScratchpadForDrop(scratchpadId);
    const additions: ScratchpadItem[] = [];
    const draggedEntity = readWorkspaceEntityDragData(event.dataTransfer) ?? getActiveWorkspaceEntityDragData();
    if (draggedEntity) {
      const item = scratchpadItemFromDrag(draggedEntity);
      if (item) {
        additions.push(item);
      }
    }
    for (const fileId of parseDraggedWorkspaceFileIdsFromDataTransfer(event.dataTransfer)) {
      additions.push(filesById.has(fileId) ? scratchpadItemFromFile(filesById.get(fileId)!) : scratchpadItemFromFileId(fileId));
    }
    const draggedAsset = parseDraggedWorkspaceAssetDataFromDataTransfer(event.dataTransfer);
    if (draggedAsset?.assetId) {
      additions.push(scratchpadItemFromAsset(draggedAsset));
    }
    const nativeFiles = Array.from(event.dataTransfer.files ?? []);
    if (nativeFiles.length > 0) {
      setStatusText("Uploading...");
      additions.push(...await uploadDroppedFiles(scratchpad.id, nativeFiles));
    }
    if (additions.length === 0) {
      setStatusText(null);
      return;
    }
    const current =
      state.scratchpads.find((entry) => entry.id === scratchpad.id) ??
      scratchpad;
    await updateScratchpadItems(scratchpad.id, mergeScratchpadItems(current.items, additions));
    setStatusText(null);
  }, [ensureScratchpadForDrop, filesById, state.scratchpads, updateScratchpadItems, uploadDroppedFiles]);

  const onDragOver = useCallback((event: DragEvent<HTMLElement>, scratchpadId?: string | null) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragInScratchpadPullRegion(isPointerInScratchpadPullRegion(event));
    setDropTargetId(scratchpadId ?? activeScratchpad?.id ?? "__new__");
  }, [activeScratchpad?.id]);

  const onDrop = useCallback((event: DragEvent<HTMLElement>, scratchpadId?: string | null) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragInScratchpadPullRegion(false);
    setDropTargetId(null);
    void addDroppedItems(event, scratchpadId).catch((error) => {
      setStatusText(error instanceof Error ? error.message : "Drop failed.");
    });
  }, [addDroppedItems]);

  const removeItem = useCallback(async (scratchpad: Scratchpad, itemId: string) => {
    await updateScratchpadItems(
      scratchpad.id,
      scratchpad.items.filter((item) => item.id !== itemId),
    );
  }, [updateScratchpadItems]);

  useEffect(() => {
    const removeDraggedItemWhenDroppedOutside = (event: globalThis.DragEvent) => {
      const draggedItem = draggedScratchpadItemRef.current;
      if (!draggedItem) {
        return;
      }
      const scratchpad = state.scratchpads.find((entry) => entry.id === draggedItem.scratchpadId);
      if (!scratchpad) {
        draggedScratchpadItemRef.current = null;
        return;
      }
      const bounds = scratchpadDropRegionRef.current?.getBoundingClientRect();
      const point = Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
        ? { x: event.clientX, y: event.clientY }
        : lastDragPointRef.current;
      const insideScratchpad =
        bounds != null &&
        point != null &&
        point.x >= bounds.left &&
        point.x <= bounds.right &&
        point.y >= bounds.top &&
        point.y <= bounds.bottom;
      if (!insideScratchpad) {
        draggedScratchpadItemRef.current = null;
        lastDragPointRef.current = null;
        clearWorkspaceEntityDragData();
        void removeItem(scratchpad, draggedItem.itemId);
      }
    };
    window.addEventListener("drop", removeDraggedItemWhenDroppedOutside, true);
    return () => {
      window.removeEventListener("drop", removeDraggedItemWhenDroppedOutside, true);
    };
  }, [removeItem, state.scratchpads]);

  const clearScratchpad = useCallback(async (scratchpad: Scratchpad) => {
    await updateScratchpadItems(scratchpad.id, []);
  }, [updateScratchpadItems]);

  const openScratchpad = useCallback((scratchpadId: string) => {
    if (!openEntityModal) {
      return;
    }
    openEntityModal({ entityType: SCRATCHPAD_ENTITY_TYPE, entityId: scratchpadId });
  }, [openEntityModal]);

  const createAndOpenScratchpad = useCallback(async () => {
    const scratchpad = await createScratchpad();
    openScratchpad(scratchpad.id);
  }, [createScratchpad, openScratchpad]);

  const setActiveScratchpad = useCallback((scratchpadId: string) => {
    void persistState({
      scratchpads: state.scratchpads,
      activeScratchpadId: scratchpadId,
    }, { recordHistory: false });
  }, [persistState, state.scratchpads]);

  const itemToAdapterItem = useCallback((item: ScratchpadItem): WorkspaceEntityThumbnailAdapterItem => {
    const file = item.entity.entityType === "center.file" ? filesById.get(item.entity.entityId) : undefined;
    const title = item.label?.trim() || file?.fileName || workspaceEntityTypeLabel(item.entity.entityType);
    return {
      id: item.id,
      title,
      subtitle: item.text,
      text: item.text,
      entity: item.entity,
      thumbnail: file
        ? {
            fileId: file.id,
            contentType: file.contentType,
            fileName: file.fileName,
          }
        : undefined,
      data: file
        ? {
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
            entityMetadata: file.entityMetadata,
          }
        : undefined,
    };
  }, [filesById]);

  const openScratchpadItemContextMenu = useCallback((
    event: MouseEvent<HTMLElement>,
    scratchpadId: string,
    itemId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setItemContextMenu({
      scratchpadId,
      itemId,
      x: event.clientX,
      y: event.clientY,
    });
  }, []);

  const startScratchpadItemDrag = useCallback((
    event: DragEvent<HTMLElement>,
    scratchpad: Scratchpad,
    item: ScratchpadItem,
  ) => {
    const file = item.entity.entityType === "center.file" ? filesById.get(item.entity.entityId) : undefined;
    const label = item.label?.trim() || file?.fileName || workspaceEntityTypeLabel(item.entity.entityType);
    draggedScratchpadItemRef.current = { scratchpadId: scratchpad.id, itemId: item.id };
    lastDragPointRef.current = { x: event.clientX, y: event.clientY };
    writeWorkspaceEntityDragData(event.dataTransfer, {
      entity: item.entity,
      label,
      path: item.path,
      text: item.text,
      source: "workspace.scratchpad",
    });
    event.dataTransfer.effectAllowed = "copyMove";
  }, [filesById]);

  const finishScratchpadItemDrag = useCallback((event: DragEvent<HTMLElement>, scratchpad: Scratchpad, item: ScratchpadItem) => {
    const draggedItem = draggedScratchpadItemRef.current;
    draggedScratchpadItemRef.current = null;
    const point = Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
      ? { x: event.clientX, y: event.clientY }
      : lastDragPointRef.current;
    lastDragPointRef.current = null;
    clearWorkspaceEntityDragData();
    if (!draggedItem || draggedItem.scratchpadId !== scratchpad.id || draggedItem.itemId !== item.id || !point) {
      return;
    }
    const bounds = scratchpadDropRegionRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }
    const insideScratchpad =
      point.x >= bounds.left &&
      point.x <= bounds.right &&
      point.y >= bounds.top &&
      point.y <= bounds.bottom;
    if (!insideScratchpad) {
      void removeItem(scratchpad, item.id);
    }
  }, [removeItem]);

  useWorkspaceEntityModalRenderer(
    "center.scratchpad",
    useCallback((context) => {
      if (context.entity.entityType !== SCRATCHPAD_ENTITY_TYPE) {
        return null;
      }
      const modalScratchpad =
        state.scratchpads.find((scratchpad) => scratchpad.id === context.entity.entityId) ??
        activeScratchpad;
      if (!modalScratchpad) {
        return null;
      }
      return {
        title: modalScratchpad.title,
        ariaLabel: modalScratchpad.title,
        actions: (
          <>
            <WorkspaceButton
              type="button"
              appearance="chrome"
              size="sm"
              aria-label="Clear scratchpad"
              title="Clear scratchpad"
              onClick={() => {
                void clearScratchpad(modalScratchpad);
              }}
              style={{ color: "var(--center-brand-rose)" }}
            >
              <FiTrash2 size={14} aria-hidden />
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="chrome"
              size="sm"
              aria-label="Close scratchpad"
              title="Close"
              onClick={context.close}
            >
              <FiX size={14} aria-hidden />
            </WorkspaceButton>
          </>
        ),
        panelStyle: {
          width: "min(54rem, calc(100vw - 2rem))",
          maxWidth: "54rem",
          height: "min(42rem, calc(100vh - 2rem))",
        },
        body: (
          <>
            <div
              ref={scratchpadDropRegionRef}
              onDragOver={(event) => {
                lastDragPointRef.current = { x: event.clientX, y: event.clientY };
                onDragOver(event, modalScratchpad.id);
              }}
              onDragLeave={() => setDropTargetId(null)}
              onDrop={(event) => onDrop(event, modalScratchpad.id)}
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "0.65rem",
                borderRadius: "0 0 0.5rem 0.5rem",
                border: dropTargetId === modalScratchpad.id ? "1px solid rgba(34, 211, 238, 0.62)" : "1px solid transparent",
                background: dropTargetId === modalScratchpad.id ? "rgba(34, 211, 238, 0.08)" : "transparent",
              }}
            >
              {modalScratchpad.items.length === 0 ? (
                <div
                  style={{
                    display: "grid",
                    minHeight: "12rem",
                    placeItems: "center",
                    color: "var(--workspace-text-subtle)",
                    fontSize: "0.8rem",
                  }}
                >
                  Drop entities or files
                </div>
              ) : (
                <FileBrowserIconGrid minColumnWidth="7.5rem" gap="0.65rem">
                  {modalScratchpad.items.map((item) => (
                    <div
                      key={item.id}
                      data-scratchpad-item-id={item.id}
                      draggable
                      onContextMenuCapture={(event) => openScratchpadItemContextMenu(event, modalScratchpad.id, item.id)}
                      onDragStart={(event) => startScratchpadItemDrag(event, modalScratchpad, item)}
                      onDrag={(event) => {
                        if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
                          lastDragPointRef.current = { x: event.clientX, y: event.clientY };
                        }
                      }}
                      onDragEnd={(event) => finishScratchpadItemDrag(event, modalScratchpad, item)}
                      style={{ position: "relative", minWidth: 0 }}
                    >
                      <WorkspaceEntityThumbnailAdapter
                        item={itemToAdapterItem(item)}
                        dense={false}
                        isAuthReady={isAuthReady}
                        isAuthenticated={isAuthenticated}
                        onOpenEntityLightbox={(gridItem) => {
                          openEntityModal?.(gridItem.entity);
                        }}
                      />
                    </div>
                  ))}
                </FileBrowserIconGrid>
              )}
            </div>
            {itemContextMenu != null && itemContextMenu.scratchpadId === modalScratchpad.id ? (
              <WorkspaceContextMenu
                position={itemContextMenu}
                onClick={(event) => event.stopPropagation()}
              >
                <WorkspaceButton
                  appearance="fileBrowserContextMenuItem"
                  role="menuitem"
                  style={{ color: "var(--center-brand-rose)" }}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setItemContextMenu(null);
                    void removeItem(modalScratchpad, itemContextMenu.itemId);
                  }}
                  onClick={() => {
                    setItemContextMenu(null);
                    void removeItem(modalScratchpad, itemContextMenu.itemId);
                  }}
                >
                  Delete
                </WorkspaceButton>
              </WorkspaceContextMenu>
            ) : null}
          </>
        ),
      };
    }, [
      activeScratchpad,
      clearScratchpad,
      dropTargetId,
      finishScratchpadItemDrag,
      isAuthReady,
      isAuthenticated,
      itemToAdapterItem,
      onDragOver,
      onDrop,
      openEntityModal,
      openScratchpadItemContextMenu,
      removeItem,
      startScratchpadItemDrag,
      state.scratchpads,
      itemContextMenu,
    ]),
  );

  useEffect(() => {
    if (
      itemContextMenu != null &&
      !state.scratchpads
        .find((scratchpad) => scratchpad.id === itemContextMenu.scratchpadId)
        ?.items.some((item) => item.id === itemContextMenu.itemId)
    ) {
      setItemContextMenu(null);
    }
  }, [itemContextMenu, state.scratchpads]);

  const visibleScratchpad =
    activeScratchpad?.items.length ? activeScratchpad : state.scratchpads.find((scratchpad) => scratchpad.items.length > 0) ?? null;
  const visibleScratchpads = state.scratchpads.filter((scratchpad) => scratchpad.items.length > 0);
  const miniItems = visibleScratchpad?.items.slice(0, 5) ?? [];
  const hiddenCount = Math.max(0, (visibleScratchpad?.items.length ?? 0) - miniItems.length);
  const hasMiniItems = miniItems.length > 0;
  const plusDropTargetActive = dropTargetId === "__new__" || (!hasMiniItems && dropTargetId === activeScratchpad?.id);
  const trayPulledOut = hasMiniItems && (isDragInScratchpadPullRegion || dropTargetId != null);
  const plusPulledOut = !hasMiniItems && (isDragInScratchpadPullRegion || plusDropTargetActive);
  const trayEngaged = trayHovered || trayPulledOut;
  const trayImportance = trayEngaged ? 1 : 0.18;
  const plusImportance = trayHovered || plusPulledOut ? 1 : 0.18;
  if (!canUseProtectedWorkspaceFiles) {
    return null;
  }
  return (
    <div
      aria-label="Scratchpads"
      onPointerEnter={() => setTrayHovered(true)}
      onPointerLeave={() => setTrayHovered(false)}
      onFocusCapture={() => setTrayHovered(true)}
      onBlurCapture={(event) => {
        if (!focusRemainsInside(event)) {
          setTrayHovered(false);
        }
      }}
      style={{
        display: "grid",
        justifyItems: "start",
        gap: "0.35rem",
        width: MINI_TRAY_WIDTH,
        overflow: "visible",
        position: "relative",
        zIndex: trayPulledOut || plusPulledOut ? 45 : 1,
      }}
    >
      {visibleScratchpad && hasMiniItems ? (
        <section
          aria-label={visibleScratchpad.title}
          style={miniTrayShellStyle(trayPulledOut, miniItems.length + (hiddenCount > 0 ? 1 : 0))}
        >
          <div
            onClick={() => openScratchpad(visibleScratchpad.id)}
            onDragOver={(event) => onDragOver(event, visibleScratchpad.id)}
            onDragLeave={() => setDropTargetId(null)}
            onDrop={(event) => onDrop(event, visibleScratchpad.id)}
            style={{
              ...miniTraySurfaceStyle(
                true,
                dropTargetId === visibleScratchpad.id,
                trayPulledOut,
                trayImportance,
                miniItems.length + (hiddenCount > 0 ? 1 : 0),
              ),
              cursor: "pointer",
            }}
          >
            {miniItems.map((item) => (
              <MiniScratchpadItem
                key={item.id}
                item={item}
                file={item.entity.entityType === "center.file" ? filesById.get(item.entity.entityId) : undefined}
                isAuthReady={isAuthReady}
                isAuthenticated={isAuthenticated}
                importance={trayImportance}
                onOpen={() => openScratchpad(visibleScratchpad.id)}
              />
            ))}
            {hiddenCount > 0 ? (
              <button
                type="button"
                onClick={() => openScratchpad(visibleScratchpad.id)}
                style={{
                  ...workspaceChromeImportanceStyle(trayImportance),
                  width: "1.85rem",
                  height: "1.25rem",
                  padding: 0,
                  border: "1px solid rgba(148, 163, 184, 0.16)",
                  borderRadius: "0.4rem",
                  background: "rgba(15, 23, 42, 0.45)",
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.62rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
                title={`${hiddenCount} more`}
              >
                +{hiddenCount}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
      {visibleScratchpads.length > 1 ? (
        <div style={{ ...workspaceChromeImportanceStyle(trayImportance), display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.18rem", width: MINI_TRAY_WIDTH }}>
          {visibleScratchpads.slice(0, 6).map((scratchpad) => (
            <button
              key={scratchpad.id}
              type="button"
              aria-label={scratchpad.title}
              title={scratchpad.title}
              onClick={() => setActiveScratchpad(scratchpad.id)}
              style={{
                width: "0.42rem",
                height: "0.42rem",
                padding: 0,
                border: "none",
                borderRadius: "999px",
                background: scratchpad.id === visibleScratchpad?.id ? "var(--workspace-accent-cyan)" : "var(--workspace-border-strong)",
                cursor: "pointer",
              }}
            />
          ))}
        </div>
      ) : null}
      <WorkspaceButton
        type="button"
        appearance="nav"
        importance={plusImportance}
        aria-label="New scratchpad"
        title={statusText ?? "New scratchpad"}
        onClick={() => {
          if (activeScratchpad && activeScratchpad.items.length === 0) {
            openScratchpad(activeScratchpad.id);
            return;
          }
          void createAndOpenScratchpad();
        }}
        onDragOver={(event) => onDragOver(event, null)}
        onDragLeave={() => setDropTargetId(null)}
        onDrop={(event) => onDrop(event, null)}
        style={{
          width: plusPulledOut ? MINI_TRAY_PULL_OUT_WIDTH : MINI_TRAY_WIDTH,
          height: MINI_TRAY_WIDTH,
          minWidth: MINI_TRAY_WIDTH,
          minHeight: MINI_TRAY_WIDTH,
          maxWidth: plusPulledOut ? MINI_TRAY_PULL_OUT_WIDTH : MINI_TRAY_WIDTH,
          maxHeight: MINI_TRAY_WIDTH,
          flex: "0 0 auto",
          borderRadius: "0 999px 999px 0",
          transition: "width 180ms ease, max-width 180ms ease",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.85rem",
            height: "1.85rem",
            color: "var(--workspace-text-muted)",
          }}
        >
          <FiPlus size={16} />
        </span>
      </WorkspaceButton>
    </div>
  );
}
