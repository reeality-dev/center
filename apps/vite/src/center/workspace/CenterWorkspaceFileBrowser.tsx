import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import {
  CENTER_IMAGE_DESCRIPTION_ENTITY_METADATA_KEY,
  getEntityMetadataStringValue,
} from "@center/center/workspace/workspaceEntityMetadata";
import { FiFolder } from "react-icons/fi";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
} from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  buildWorkspaceFilePath,
  replaceWorkspaceFilesFolderSearch,
} from "./parseWorkspacePath.js";
import { WORKSPACE_FILE_BROWSER_TOOLBAR_BUTTON_CLASS } from "./WorkspaceButton.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { FileBrowserIconGrid, IconGridCell } from "./IconGrid.js";
import { CenterSelect, WorkspaceListDetailLoadingState } from "./WorkspaceUiPrimitives.js";
import {
  WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM,
  WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
  WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  useWorkspaceFileLightboxRenderer,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { WorkspaceFileTileVisual, isPreviewableMedia } from "./WorkspaceFileTileVisual.js";
import { useWorkspaceAssistantContext, type WorkspaceSelectionItem } from "./WorkspaceAssistantContext.js";
import { buildWorkspaceEntitySelectionItem } from "./WorkspaceEntityBoundary.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { workspaceEntitySourceProps } from "./workspaceEntitySourceElement.js";
import {
  hasDraggedWorkspaceFileIds,
  parseDraggedWorkspaceFileIds,
  setDraggedWorkspaceFileIds,
} from "./workspaceFileDragData.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUpload,
  putWorkspaceUploadWithProgress,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";

const FILE_BROWSER_FOLDER_PARENT_PARAM = "parent";
const FILE_BROWSER_NEW_FOLDER_PARAM_KEYS = [FILE_BROWSER_FOLDER_PARENT_PARAM] as const;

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

/**
 * Finder-style file browser: selection, double-click, filter/sort, uploads, new folder (marker file), drag-move.
 * TODO [P2] Keyboard navigation (arrows, select all, delete) and type-to-select.
 * TODO [P3] List/column view; marquee select; move whole folder trees.
 */

/** Sidebar / grid: drag a folder path to reparent (rename prefix on all contained files). */
const CENTER_FOLDER_DRAG_MIME = "application/x-center-workspace-folder-path";
/** Marker file so empty folders appear in path-derived folder lists. */
const FOLDER_MARKER_NAME = ".center-folder";

function sanitizeFolderSegment(name: string): string {
  return name.trim().replace(/[/\\]/g, "");
}

function buildFolderMarkerPath(parentFolder: string, segment: string): string {
  const s = sanitizeFolderSegment(segment);
  if (s === "") {
    return "";
  }
  return parentFolder === ROOT_FOLDER ? `${s}/${FOLDER_MARKER_NAME}` : `${parentFolder}/${s}/${FOLDER_MARKER_NAME}`;
}

type WorkspaceFilesPayload = {
  files: WorkspaceFileListEntry[];
};

type UploadQueueItem = {
  id: string;
  fileName: string;
  /** 0–1 when length-computable; null while starting or indeterminate */
  progress: number | null;
  status: "uploading" | "done" | "error";
  errorMessage?: string;
};

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.85rem" };
const inputStyle: CSSProperties = {
  flex: "1 1 8rem",
  minWidth: 0,
  boxSizing: "border-box",
  padding: "0.4rem 0.5rem",
  borderRadius: "0.25rem",
  border: "1px solid #252528",
  background: "rgba(15, 23, 42, 0.9)",
  color: "#e2e8f0",
  font: "inherit",
  fontSize: "0.8rem",
};
const ROOT_FOLDER = "(root)";
const EMPTY_WORKSPACE_FILES: WorkspaceFileListEntry[] = [];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

function parentFolder(folder: string): string {
  if (folder === ROOT_FOLDER || folder.trim() === "") {
    return ROOT_FOLDER;
  }
  const parts = folder.split("/").filter(Boolean);
  if (parts.length <= 1) {
    return ROOT_FOLDER;
  }
  return parts.slice(0, -1).join("/");
}

function folderLabel(folder: string): string {
  return folder === ROOT_FOLDER ? "Root" : folder.split("/").filter(Boolean).at(-1) ?? folder;
}

function buildKnownFolders(files: WorkspaceFileListEntry[]): string[] {
  const folders = new Set<string>();
  for (const file of files) {
    const { dir } = splitFilePath(file.fileName);
    if (dir == null) continue;
    const parts = dir.split("/").filter(Boolean);
    for (let index = 0; index < parts.length; index += 1) {
      folders.add(parts.slice(0, index + 1).join("/"));
    }
  }
  return [...folders].sort((a, b) => a.localeCompare(b));
}

type FolderTreeNode = {
  path: string;
  segment: string;
  children: Map<string, FolderTreeNode>;
};

function buildFolderTree(folders: string[]): FolderTreeNode {
  const root: FolderTreeNode = { path: "", segment: "", children: new Map() };
  for (const folderPath of folders) {
    const parts = folderPath.split("/").filter(Boolean);
    let acc = "";
    let parent = root;
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      if (!parent.children.has(part)) {
        parent.children.set(part, { path: acc, segment: part, children: new Map() });
      }
      parent = parent.children.get(part)!;
    }
  }
  return root;
}

function listChildFolders(files: WorkspaceFileListEntry[], currentFolder: string): string[] {
  return buildKnownFolders(files).filter((folder) => parentFolder(folder) === currentFolder);
}

function filterFilesInCurrentFolder(
  files: WorkspaceFileListEntry[],
  currentFolder: string,
): WorkspaceFileListEntry[] {
  return files.filter((file) => {
    const { dir } = splitFilePath(file.fileName);
    if (currentFolder === ROOT_FOLDER) {
      return dir == null;
    }
    return dir === currentFolder;
  });
}

type SortKey = "name" | "size" | "kind" | "dateModified";
type SortDir = "asc" | "desc";

function sortFolderPaths(paths: string[], dir: SortDir): string[] {
  const out = [...paths];
  out.sort((a, b) => folderLabel(a).localeCompare(folderLabel(b)));
  if (dir === "desc") {
    out.reverse();
  }
  return out;
}

function sortFilesInFolder(
  files: WorkspaceFileListEntry[],
  sortKey: SortKey,
  sortDir: SortDir,
): WorkspaceFileListEntry[] {
  const out = [...files];
  const mult = sortDir === "asc" ? 1 : -1;
  out.sort((a, b) => {
    if (sortKey === "name") {
      return mult * splitFilePath(a.fileName).base.localeCompare(splitFilePath(b.fileName).base);
    }
    if (sortKey === "size") {
      return mult * (a.size - b.size);
    }
    if (sortKey === "kind") {
      return mult * a.contentType.localeCompare(b.contentType);
    }
    const ta = a.updatedAt ?? "";
    const tb = b.updatedAt ?? "";
    return mult * ta.localeCompare(tb);
  });
  return out;
}

function matchesNameFilter(label: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") {
    return true;
  }
  return label.toLowerCase().includes(q);
}

const SEL_UP_KEY = "__sel_up__";
function folderSelKey(path: string): string {
  return `folder:${path}`;
}
function fileSelKey(id: string): string {
  return `file:${id}`;
}

function fileHoverTitle(file: WorkspaceFileListEntry): string {
  const description = getEntityMetadataStringValue(
    file.entityMetadata,
    CENTER_IMAGE_DESCRIPTION_ENTITY_METADATA_KEY,
  );
  return description ? `${file.fileName}\n\nImage description: ${description}` : file.fileName;
}

type GridRow =
  | { kind: "up"; key: string }
  | { kind: "folder"; path: string; key: string }
  | { kind: "file"; file: WorkspaceFileListEntry; key: string };

function buildBreadcrumbFolders(currentFolder: string): string[] {
  if (currentFolder === ROOT_FOLDER) {
    return [ROOT_FOLDER];
  }
  const parts = currentFolder.split("/").filter(Boolean);
  return [ROOT_FOLDER, ...parts.map((_, index) => parts.slice(0, index + 1).join("/"))];
}

function normalizeUploadPath(pathname: string, fallbackFileName: string): string {
  const candidate = pathname.trim() || fallbackFileName.trim();
  return candidate.replace(/\\/g, "/").replace(/^\/+/, "");
}

function buildUploadPathForFolder(folder: string, fileName: string): string {
  const normalizedFileName = fileName.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (folder === ROOT_FOLDER || folder.trim() === "") {
    return normalizedFileName;
  }
  return `${folder}/${normalizedFileName}`;
}

function FolderTreeBranch({
  node,
  depth,
  currentFolder,
  onPick,
  onFolderContextMenu,
  onFolderDragStart,
  onFolderDragOver,
  onFolderDragLeave,
  onFolderDrop,
  dropHighlightPath,
}: {
  node: FolderTreeNode;
  depth: number;
  currentFolder: string;
  onPick: (path: string) => void;
  onFolderContextMenu?: (event: MouseEvent, folderPath: string) => void;
  onFolderDragStart?: (event: DragEvent<HTMLButtonElement>, folderPath: string) => void;
  onFolderDragOver?: (event: DragEvent, folderPath: string) => void;
  onFolderDragLeave?: (event: DragEvent, folderPath: string) => void;
  onFolderDrop?: (event: DragEvent, folderPath: string) => void;
  dropHighlightPath?: string | null;
}) {
  const sorted = [...node.children.values()].sort((a, b) => a.segment.localeCompare(b.segment));
  return (
    <ul
      style={{
        listStyle: "none",
        margin: 0,
        padding: 0,
        paddingLeft: depth > 0 ? "0.65rem" : 0,
        borderLeft: depth > 0 ? "1px solid rgba(51, 65, 85, 0.5)" : "none",
      }}
    >
      {sorted.map((child) => {
        const isActive = currentFolder === child.path;
        const isDropTarget = dropHighlightPath === child.path;
        return (
          <li key={child.path} style={{ marginTop: "0.15rem" }}>
            <WorkspaceButton
              type="button"
              appearance="custom"
              icon={
                <FiFolder
                  size={15}
                  style={{ flexShrink: 0, color: isActive ? "var(--workspace-accent-cyan)" : "#64748b" }}
                  aria-hidden
                />
              }
              draggable
              onClick={() => onPick(child.path)}
              onDragStart={(e) => onFolderDragStart?.(e, child.path)}
              onContextMenu={(e) => {
                e.preventDefault();
                onFolderContextMenu?.(e, child.path);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                onFolderDragOver?.(e, child.path);
              }}
              onDragLeave={(e) => onFolderDragLeave?.(e, child.path)}
              onDrop={(e) => onFolderDrop?.(e, child.path)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                width: "100%",
                textAlign: "left",
                padding: "0.28rem 0.4rem",
                borderRadius: "0.25rem",
                border: isDropTarget ? "1px solid rgba(56, 189, 248, 0.7)" : "1px solid transparent",
                background: isDropTarget
                  ? "rgba(14, 165, 233, 0.12)"
                  : isActive
                    ? "rgba(14, 165, 233, 0.14)"
                    : "transparent",
                color: isActive ? "#e0f2fe" : "#cbd5e1",
                cursor: "pointer",
                font: "inherit",
                fontSize: "0.8rem",
              }}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {child.segment}
              </span>
            </WorkspaceButton>
            {child.children.size > 0 ? (
              <FolderTreeBranch
                node={child}
                depth={depth + 1}
                currentFolder={currentFolder}
                onPick={onPick}
                onFolderContextMenu={onFolderContextMenu}
                onFolderDragStart={onFolderDragStart}
                onFolderDragOver={onFolderDragOver}
                onFolderDragLeave={onFolderDragLeave}
                onFolderDrop={onFolderDrop}
                dropHighlightPath={dropHighlightPath}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function CenterWorkspaceFileBrowser({
  contractSessionId,
  currentFolder: controlledFolder,
  navigate,
  onChangeFolder,
}: {
  contractSessionId?: string | null;
  currentFolder?: string;
  navigate: (pathname: string, search?: string) => void;
  onChangeFolder?: (folder: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const { replaceSelectionSource, clearSelectionSource } = useWorkspaceAssistantContext();
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [currentFolder, setCurrentFolder] = useState(controlledFolder ?? ROOT_FOLDER);
  const lightboxModal = useModal(WORKSPACE_FILE_LIGHTBOX_MODAL_ID, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const newFolderModal = useModal("workspace.files.new-folder", {
    clearParamKeys: FILE_BROWSER_NEW_FOLDER_PARAM_KEYS,
  });
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [filterQuery, setFilterQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const iconScale = 1;
  const selectionAnchorIndexRef = useRef<number | null>(null);
  const mainDropRef = useRef<HTMLDivElement | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    parentForNewFolder: string;
  } | null>(null);
  const [newFolderNameInput, setNewFolderNameInput] = useState("");
  const newFolderPrimaryButtonRef = useRef<HTMLButtonElement>(null);
  const [sidebarDropHighlight, setSidebarDropHighlight] = useState<string | null>(null);
  const [rootDropHighlight, setRootDropHighlight] = useState(false);
  const [folderOpMessage, setFolderOpMessage] = useState<string | null>(null);
  const query = useActionQuery<
    "center.workspace.files.list",
    { contractSessionId?: string },
    WorkspaceFilesPayload
  >(
    "center.workspace.files.list",
    { contractSessionId: contractSessionId ?? undefined },
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const files = Array.isArray(query.data?.files) ? query.data.files : EMPTY_WORKSPACE_FILES;
  const lightboxFile = lightboxModal.isOpen
    ? files.find((file) => file.id === (lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "")) ?? null
    : null;
  const newFolderDialog = newFolderModal.isOpen
    ? { parent: newFolderModal.getParam(FILE_BROWSER_FOLDER_PARENT_PARAM)?.trim() || currentFolder }
    : null;
  const knownFolders = useMemo(() => buildKnownFolders(files), [files]);
  const folderTree = useMemo(() => buildFolderTree(knownFolders), [knownFolders]);
  const childFolders = useMemo(
    () => listChildFolders(files, currentFolder),
    [currentFolder, files],
  );
  const rawFilesInFolder = useMemo(
    () => filterFilesInCurrentFolder(files, currentFolder),
    [currentFolder, files],
  );

  const gridRows = useMemo((): GridRow[] => {
    const rows: GridRow[] = [];
    const fq = filterQuery;
    let folders = childFolders.filter(
      (f) => matchesNameFilter(folderLabel(f), fq) || matchesNameFilter(f, fq),
    );
    folders = sortFolderPaths(folders, sortDir);

    let fileRows = rawFilesInFolder;
    fileRows = fileRows.filter((f) => {
      const base = splitFilePath(f.fileName).base;
      return matchesNameFilter(base, fq) || matchesNameFilter(f.fileName, fq);
    });
    fileRows = sortFilesInFolder(fileRows, sortKey, sortDir);

    if (currentFolder !== ROOT_FOLDER) {
      rows.push({ kind: "up", key: SEL_UP_KEY });
    }
    for (const f of folders) {
      rows.push({ kind: "folder", path: f, key: folderSelKey(f) });
    }
    for (const f of fileRows) {
      rows.push({ kind: "file", file: f, key: fileSelKey(f.id) });
    }
    return rows;
  }, [currentFolder, childFolders, filterQuery, rawFilesInFolder, sortKey, sortDir]);
  const lightboxFiles = useMemo(
    () =>
      gridRows.flatMap((row) =>
        row.kind === "file" && isPreviewableMedia(row.file) ? [row.file] : [],
      ),
    [gridRows],
  );
  const lightboxFileIndex = lightboxFile == null
    ? -1
    : lightboxFiles.findIndex((file) => file.id === lightboxFile.id);
  const handleLightboxNavigate = useCallback(
    (file: WorkspaceFileLightboxFile) => {
      if (file.id.trim() !== "") {
        lightboxModal.replace({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
      }
    },
    [lightboxModal.replace],
  );
  useWorkspaceFileLightboxRenderer({
    modalId: WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
    modal: lightboxModal,
    file: lightboxFile,
    files: lightboxFiles,
    fileIndex: lightboxFileIndex,
    onNavigateFile: handleLightboxNavigate,
    navigate,
    currentFolder,
    contractSessionId,
  });

  const breadcrumbFolders = buildBreadcrumbFolders(currentFolder);

  const changeFolder = useCallback(
    (nextFolder: string) => {
      setCurrentFolder(nextFolder);
      onChangeFolder?.(nextFolder);
    },
    [onChangeFolder],
  );

  const handleItemMouseDown = useCallback(
    (index: number, key: string, e: MouseEvent) => {
      e.stopPropagation();
      const intent = workspaceSelectionModifierIntent({
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        button: e.button,
        type: e.type,
      });
      if (intent.isRangeClick && selectionAnchorIndexRef.current != null) {
        const from = Math.min(selectionAnchorIndexRef.current, index);
        const to = Math.max(selectionAnchorIndexRef.current, index);
        const next = new Set<string>();
        for (let i = from; i <= to; i++) {
          const row = gridRows[i];
          if (row != null) {
            next.add(row.key);
          }
        }
        setSelectedKeys(next);
        return;
      }
      if (intent.isAdditiveClick) {
        setSelectedKeys((prev) => {
          const n = new Set(prev);
          if (n.has(key)) {
            n.delete(key);
          } else {
            n.add(key);
          }
          return n;
        });
        selectionAnchorIndexRef.current = index;
        return;
      }
      setSelectedKeys(new Set([key]));
      selectionAnchorIndexRef.current = index;
    },
    [gridRows],
  );

  const handleRowDoubleClick = useCallback(
    (row: GridRow) => {
      if (row.kind === "up") {
        changeFolder(parentFolder(currentFolder));
        return;
      }
      if (row.kind === "folder") {
        changeFolder(row.path);
        return;
      }
      if (row.kind === "file") {
        if (isPreviewableMedia(row.file)) {
          lightboxModal.open({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: row.file.id });
          return;
        }
        navigate(
          buildWorkspaceFilePath(row.file.id),
          replaceWorkspaceFilesFolderSearch(
            "",
            currentFolder === ROOT_FOLDER ? undefined : currentFolder,
          ),
        );
      }
    },
    [changeFolder, currentFolder, lightboxModal.open, navigate],
  );

  useEffect(() => {
    setCurrentFolder(controlledFolder ?? ROOT_FOLDER);
  }, [controlledFolder]);

  useEffect(() => {
    if (currentFolder === ROOT_FOLDER || knownFolders.includes(currentFolder)) {
      return;
    }
    let fallback = parentFolder(currentFolder);
    while (fallback !== ROOT_FOLDER && !knownFolders.includes(fallback)) {
      fallback = parentFolder(fallback);
    }
    setCurrentFolder(fallback);
    onChangeFolder?.(fallback);
  }, [currentFolder, knownFolders, onChangeFolder]);

  useEffect(() => {
    setSelectedKeys(new Set());
    selectionAnchorIndexRef.current = null;
  }, [currentFolder]);

  useEffect(() => {
    const selectedRows = gridRows.filter((row) => selectedKeys.has(row.key));
    if (selectedRows.length === 0) {
      clearSelectionSource("workspace.files");
      return;
    }
    const selectedItems = selectedRows.flatMap<WorkspaceSelectionItem>((row) => {
      if (row.kind === "file") {
        return [buildWorkspaceEntitySelectionItem({
          entity: { entityType: "center.file", entityId: row.file.id },
          label: splitFilePath(row.file.fileName).base,
          path: buildWorkspaceFilePath(row.file.id),
          source: "workspace.files",
          meta: {
            fileName: row.file.fileName,
            contentType: row.file.contentType,
            size: row.file.size,
            ...(row.file.entityMetadata ? { entityMetadata: row.file.entityMetadata } : {}),
          },
        })];
      }
      if (row.kind === "folder") {
        return [buildWorkspaceEntitySelectionItem({
          entity: { entityType: "center.folder", entityId: row.path },
          label: folderLabel(row.path),
          path: `/workspace/files?folder=${encodeURIComponent(row.path)}`,
          source: "workspace.files",
          meta: { folder: row.path },
        })];
      }
      return [];
    });
    replaceSelectionSource("workspace.files", selectedItems);
  }, [clearSelectionSource, gridRows, replaceSelectionSource, selectedKeys]);

  useEffect(() => {
    if (contextMenu == null) {
      return;
    }
    function close() {
      setContextMenu(null);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
      }
    }
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [contextMenu]);

  useWorkspaceModalRenderer(
    "workspace.files.new-folder",
    useCallback(
      () =>
        newFolderDialog != null ? (
          <WorkspaceModalDialog
            open={newFolderModal.isOpen}
            onClose={newFolderModal.close}
            title="New folder"
            defaultFocusRef={newFolderPrimaryButtonRef}
            footer={
              <>
                <WorkspaceButton type="button" appearance="fileBrowserDialogCancel" onClick={newFolderModal.close}>
                  Cancel
                </WorkspaceButton>
                <WorkspaceButton
                  ref={newFolderPrimaryButtonRef}
                  type="button"
                  appearance="fileBrowserDialogConfirm"
                  onClick={() => void submitNewFolder()}
                >
                  Create
                </WorkspaceButton>
              </>
            }
          >
            <div style={{ width: "100%", maxWidth: "22rem" }}>
              <label
                htmlFor="new-folder-name-input"
                style={{ display: "block", fontSize: "0.85rem", color: "#94a3b8", marginBottom: "0.35rem" }}
              >
                Name
              </label>
              <input
                id="new-folder-name-input"
                value={newFolderNameInput}
                onChange={(e) => setNewFolderNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void submitNewFolder();
                  }
                }}
                style={{ ...inputStyle, width: "100%" }}
              />
            </div>
          </WorkspaceModalDialog>
        ) : null,
      [newFolderDialog, newFolderModal.close, newFolderModal.isOpen, newFolderNameInput],
    ),
  );

  if (!isAuthReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="files"
        initialSizes={[24, 76]}
        minWidths={[160, 320]}
        listTitle="Folders"
        detailTitle="Files"
        label="Loading session."
      />
    );
  }
  if (!isAuthenticated) {
    return null;
  }
  if (query.isLoading) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="files"
        initialSizes={[24, 76]}
        minWidths={[160, 320]}
        listTitle="Folders"
        detailTitle="Files"
        label="Loading workspace files."
      />
    );
  }
  if (query.error) {
    return <WorkspaceErrorToast actionName="workspace.files.browser" message={query.error.message} />;
  }

  async function processUploads(files: File[]) {
    if (files.length === 0) {
      return;
    }
    const folderAtStart = currentFolder;
    for (const file of files) {
      const id = crypto.randomUUID();
      setUploadQueue((q) => [
        ...q,
        { id, fileName: file.name, progress: null, status: "uploading" },
      ]);
      try {
        const fileName = normalizeUploadPath(
          buildUploadPathForFolder(folderAtStart, file.name),
          file.name,
        );
        if (!fileName) {
          throw new Error("Invalid path.");
        }
        const contentType = file.type || "application/octet-stream";
        const prep = (await runAction({
          action: "center.workspace.files.prepareUpload",
          opts: {
            fileName,
            size: file.size,
            contentType,
          },
        })) as WorkspaceEncryptedFileUploadPreparation;
        const upload = await prepareWorkspaceEncryptedUpload({
          blob: file,
          preparation: prep,
        });
        await putWorkspaceUploadWithProgress(prep.uploadUrl, upload.body, upload.contentType, (fraction) => {
          setUploadQueue((q) =>
            q.map((item) => (item.id === id ? { ...item, progress: fraction } : item)),
          );
        });
        await runAction({
          action: "center.workspace.files.completeUpload",
          opts: upload.encryption
            ? {
                fileId: prep.fileId,
                encryption: upload.encryption,
              }
            : {
                fileId: prep.fileId,
              },
        });
        await query.refetch();
        setUploadQueue((q) =>
          q.map((item) => (item.id === id ? { ...item, status: "done" as const, progress: 1 } : item)),
        );
        window.setTimeout(() => {
          setUploadQueue((q) => q.filter((item) => item.id !== id));
        }, 2200);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        setUploadQueue((q) =>
          q.map((item) =>
            item.id === id ? { ...item, status: "error" as const, errorMessage } : item,
          ),
        );
        window.setTimeout(() => {
          setUploadQueue((q) => q.filter((item) => item.id !== id));
        }, 8000);
      }
    }
  }

  function parentDirOfFileName(fileName: string): string {
    const { dir } = splitFilePath(fileName);
    return dir == null ? ROOT_FOLDER : dir;
  }

  async function createFolderMarker(parentFolder: string, segment: string) {
    const markerPath = buildFolderMarkerPath(parentFolder, segment);
    if (markerPath === "") {
      throw new Error("Invalid folder name.");
    }
    const prep = (await runAction({
      action: "center.workspace.files.prepareUpload",
      opts: {
        fileName: markerPath,
        size: 0,
        contentType: "application/octet-stream",
      },
    })) as WorkspaceEncryptedFileUploadPreparation;
    const upload = await prepareWorkspaceEncryptedUpload({
      blob: new Blob([], { type: prep.contentType }),
      preparation: prep,
    });
    await putWorkspaceUpload(prep.uploadUrl, upload.body, upload.contentType);
    await runAction({
      action: "center.workspace.files.completeUpload",
      opts: upload.encryption
        ? { fileId: prep.fileId, encryption: upload.encryption }
        : { fileId: prep.fileId },
    });
    await query.refetch();
  }

  async function moveWorkspaceFilesToFolder(fileIds: string[], targetFolder: string) {
    setFolderOpMessage(null);
    try {
      for (const id of fileIds) {
        const file = files.find((f) => f.id === id);
        if (file == null) {
          continue;
        }
        const base = splitFilePath(file.fileName).base;
        const newPath = targetFolder === ROOT_FOLDER ? base : `${targetFolder}/${base}`;
        if (newPath === file.fileName) {
          continue;
        }
        if (parentDirOfFileName(file.fileName) === targetFolder) {
          continue;
        }
        await runAction({
          action: "center.workspace.files.update",
          opts: { fileId: id, fileName: newPath },
        });
      }
      await query.refetch();
    } catch (error) {
      setFolderOpMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function moveWorkspaceFolderToTarget(sourceFolderPath: string, targetParentFolder: string) {
    setFolderOpMessage(null);
    if (sourceFolderPath === targetParentFolder) {
      return;
    }
    if (
      targetParentFolder !== ROOT_FOLDER &&
      (targetParentFolder === sourceFolderPath || targetParentFolder.startsWith(`${sourceFolderPath}/`))
    ) {
      setFolderOpMessage("Cannot move a folder into itself or a subfolder.");
      return;
    }
    const segment = folderLabel(sourceFolderPath);
    if (segment === "Root" || segment === "") {
      setFolderOpMessage("Invalid folder.");
      return;
    }
    const newPrefix = targetParentFolder === ROOT_FOLDER ? segment : `${targetParentFolder}/${segment}`;
    if (newPrefix === sourceFolderPath) {
      return;
    }
    const affected = files.filter(
      (f) => f.fileName === sourceFolderPath || f.fileName.startsWith(`${sourceFolderPath}/`),
    );
    if (affected.length === 0) {
      return;
    }
    const affectedIds = new Set(affected.map((f) => f.id));
    for (const f of files) {
      if (affectedIds.has(f.id)) {
        continue;
      }
      if (f.fileName === newPrefix || f.fileName.startsWith(`${newPrefix}/`)) {
        setFolderOpMessage("Target folder already contains files or folders with that name.");
        return;
      }
    }
    try {
      for (const f of affected) {
        const nextName =
          f.fileName === sourceFolderPath
            ? newPrefix
            : newPrefix + f.fileName.slice(sourceFolderPath.length);
        await runAction({
          action: "center.workspace.files.update",
          opts: { fileId: f.id, fileName: nextName },
        });
      }
      await query.refetch();
    } catch (error) {
      setFolderOpMessage(error instanceof Error ? error.message : String(error));
    }
  }

  function handleFolderRowDragStart(event: DragEvent<HTMLButtonElement>, folderPath: string) {
    event.stopPropagation();
    event.dataTransfer.setData(CENTER_FOLDER_DRAG_MIME, JSON.stringify(folderPath));
    event.dataTransfer.effectAllowed = "move";
  }

  function handleFileDragStart(file: WorkspaceFileListEntry, event: DragEvent<HTMLButtonElement>) {
    const key = fileSelKey(file.id);
    const ids = selectedKeys.has(key)
      ? [...selectedKeys]
          .filter((k) => k.startsWith("file:"))
          .map((k) => k.slice("file:".length))
      : [file.id];
    setDraggedWorkspaceFileIds(event, ids, "copyMove");
  }

  function handleSidebarFolderDragOver(event: DragEvent, folderPath: string) {
    event.preventDefault();
    const hasFiles = hasDraggedWorkspaceFileIds(event);
    const hasFolder = event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME);
    if (hasFiles || hasFolder) {
      event.dataTransfer.dropEffect = "move";
      setSidebarDropHighlight(folderPath);
    }
  }

  function handleSidebarFolderDragLeave(event: DragEvent) {
    event.preventDefault();
    setSidebarDropHighlight(null);
  }

  function handleSidebarFolderDrop(event: DragEvent, folderPath: string) {
    event.preventDefault();
    setSidebarDropHighlight(null);
    const folderRaw = event.dataTransfer.getData(CENTER_FOLDER_DRAG_MIME);
    if (folderRaw !== "") {
      try {
        const source = JSON.parse(folderRaw) as string;
        void moveWorkspaceFolderToTarget(source, folderPath);
      } catch {
        /* ignore */
      }
      return;
    }
    const ids = parseDraggedWorkspaceFileIds(event);
    if (ids.length === 0) {
      return;
    }
    void moveWorkspaceFilesToFolder(ids, folderPath);
  }

  function handleRootDragOver(event: DragEvent) {
    event.preventDefault();
    if (
      hasDraggedWorkspaceFileIds(event) ||
      event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME)
    ) {
      event.dataTransfer.dropEffect = "move";
      setRootDropHighlight(true);
    }
  }

  function handleRootDragLeave(event: DragEvent) {
    event.preventDefault();
    setRootDropHighlight(false);
  }

  function handleRootDrop(event: DragEvent) {
    event.preventDefault();
    setRootDropHighlight(false);
    const folderRaw = event.dataTransfer.getData(CENTER_FOLDER_DRAG_MIME);
    if (folderRaw !== "") {
      try {
        const source = JSON.parse(folderRaw) as string;
        void moveWorkspaceFolderToTarget(source, ROOT_FOLDER);
      } catch {
        /* ignore */
      }
      return;
    }
    const ids = parseDraggedWorkspaceFileIds(event);
    if (ids.length === 0) {
      return;
    }
    void moveWorkspaceFilesToFolder(ids, ROOT_FOLDER);
  }

  function openNewFolderMenu(event: MouseEvent, parentForNewFolder: string) {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({ x: event.clientX, y: event.clientY, parentForNewFolder });
  }

  async function submitNewFolder() {
    if (newFolderDialog == null) {
      return;
    }
    setFolderOpMessage(null);
    try {
      await createFolderMarker(newFolderDialog.parent, newFolderNameInput);
      newFolderModal.close();
      setNewFolderNameInput("");
    } catch (error) {
      setFolderOpMessage(error instanceof Error ? error.message : String(error));
    }
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (
      hasDraggedWorkspaceFileIds(event) ||
      event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME)
    ) {
      return;
    }
    if (!event.dataTransfer.types.includes("Files")) {
      return;
    }
    setDragActive(true);
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (
      hasDraggedWorkspaceFileIds(event) ||
      event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME)
    ) {
      event.dataTransfer.dropEffect = "move";
      return;
    }
    if (!event.dataTransfer.types.includes("Files")) {
      return;
    }
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    if (
      hasDraggedWorkspaceFileIds(event) ||
      event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME)
    ) {
      return;
    }
    const next = event.relatedTarget as Node | null;
    if (mainDropRef.current != null && next != null && mainDropRef.current.contains(next)) {
      return;
    }
    setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragActive(false);
    if (
      hasDraggedWorkspaceFileIds(event) ||
      event.dataTransfer.types.includes(CENTER_FOLDER_DRAG_MIME)
    ) {
      const folderRaw = event.dataTransfer.getData(CENTER_FOLDER_DRAG_MIME);
      if (folderRaw !== "") {
        try {
          const source = JSON.parse(folderRaw) as string;
          void moveWorkspaceFolderToTarget(source, currentFolder);
        } catch {
          /* ignore */
        }
        return;
      }
      const ids = parseDraggedWorkspaceFileIds(event);
      if (ids.length > 0) {
        void moveWorkspaceFilesToFolder(ids, currentFolder);
      }
      return;
    }
    const list = event.dataTransfer.files;
    if (list != null && list.length > 0) {
      void processUploads(Array.from(list));
    }
  }

  const shellStyle: CSSProperties = {
    display: "flex",
    flexDirection: "row",
    flex: 1,
    alignSelf: "stretch",
    minHeight: "min(70vh, calc(100vh - 12rem))",
    width: "100%",
    minWidth: 0,
    border: "1px solid #1a1a1c",
    borderRadius: "0.35rem",
    overflow: "hidden",
    background: "rgba(2, 6, 23, 0.45)",
  };

  const sidebarStyle: CSSProperties = {
    width: "13.5rem",
    flexShrink: 0,
    borderRight: "1px solid #1a1a1c",
    background: "rgba(15, 23, 42, 0.4)",
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
  };

  const mainStyle: CSSProperties = {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    position: "relative",
  };

  const dropOverlayStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    zIndex: 2,
    pointerEvents: "none",
    border: dragActive ? "2px dashed var(--workspace-accent-cyan)" : "2px dashed transparent",
    borderRadius: "0.25rem",
    margin: "0.35rem",
    background: dragActive ? "rgba(14, 165, 233, 0.12)" : "transparent",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "border-color 0.12s, background 0.12s",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", width: "100%", flex: 1, minHeight: 0 }}>
      <div style={shellStyle}>
        <aside style={sidebarStyle} aria-label="Folders">
          <div
            style={{
              padding: "0.5rem 0.55rem 0.35rem",
              fontSize: "0.68rem",
              fontWeight: 600,
              letterSpacing: "0.04em",
              color: "#64748b",
              textTransform: "none",
            }}
          >
            Folders
          </div>
          <div
            style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 0.45rem 0.65rem" }}
            onContextMenu={(e) => {
              if (e.target === e.currentTarget) {
                openNewFolderMenu(e, currentFolder);
              }
            }}
          >
            <WorkspaceButton
              type="button"
              appearance="custom"
              icon={
                <FiFolder
                  size={16}
                  style={{ flexShrink: 0, color: currentFolder === ROOT_FOLDER ? "var(--workspace-accent-cyan)" : "#64748b" }}
                  aria-hidden
                />
              }
              onClick={() => changeFolder(ROOT_FOLDER)}
              onContextMenu={(e) => openNewFolderMenu(e, ROOT_FOLDER)}
              onDragOver={handleRootDragOver}
              onDragLeave={handleRootDragLeave}
              onDrop={handleRootDrop}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                width: "100%",
                textAlign: "left",
                padding: "0.35rem 0.4rem",
                borderRadius: "0.25rem",
                border: rootDropHighlight ? "1px solid rgba(56, 189, 248, 0.75)" : "none",
                background: rootDropHighlight
                  ? "rgba(14, 165, 233, 0.12)"
                  : currentFolder === ROOT_FOLDER
                    ? "rgba(14, 165, 233, 0.14)"
                    : "transparent",
                color: currentFolder === ROOT_FOLDER ? "#e0f2fe" : "#cbd5e1",
                cursor: "pointer",
                font: "inherit",
                fontSize: "0.82rem",
                marginBottom: "0.25rem",
              }}
            >
              Root
            </WorkspaceButton>
            <FolderTreeBranch
              node={folderTree}
              depth={0}
              currentFolder={currentFolder}
              onPick={(path) => changeFolder(path)}
              onFolderContextMenu={(e, path) => openNewFolderMenu(e, path)}
              onFolderDragStart={handleFolderRowDragStart}
              onFolderDragOver={handleSidebarFolderDragOver}
              onFolderDragLeave={handleSidebarFolderDragLeave}
              onFolderDrop={handleSidebarFolderDrop}
              dropHighlightPath={sidebarDropHighlight}
            />
          </div>
        </aside>

        <div
          ref={mainDropRef}
          style={mainStyle}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div style={dropOverlayStyle} aria-hidden={!dragActive}>
            {dragActive ? (
              <span style={{ color: "var(--workspace-accent-cyan)", fontSize: "0.95rem", fontWeight: 500 }}>Drop to upload</span>
            ) : null}
          </div>

          <WorkspaceErrorToast actionName="workspace.files.browser" message={folderOpMessage} />

          <div
            style={{
              flexShrink: 0,
              padding: "0.45rem 0.55rem",
              borderBottom: "1px solid #1a1a1c",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.4rem",
              zIndex: 1,
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem", alignItems: "center", flex: "1 1 12rem", minWidth: 0 }}>
              {breadcrumbFolders.map((folder) => (
                <WorkspaceButton
                  key={folder}
                  type="button"
                  active={folder === currentFolder}
                  appearance="fileBrowserFolderChip"
                  onClick={() => changeFolder(folder)}
                >
                  {folderLabel(folder)}
                </WorkspaceButton>
              ))}
            </div>
            <label
              className={`inline-flex cursor-pointer items-center ${WORKSPACE_FILE_BROWSER_TOOLBAR_BUTTON_CLASS}`}
            >
              <input
                type="file"
                multiple
                aria-label="Upload files"
                style={{ display: "none" }}
                onChange={(event) => {
                  const list = event.currentTarget.files;
                  if (list != null && list.length > 0) {
                    void processUploads(Array.from(list));
                  }
                  event.currentTarget.value = "";
                }}
              />
              Upload
            </label>
          </div>

          {uploadQueue.length > 0 ? (
            <div
              role="status"
              aria-live="polite"
              style={{
                flexShrink: 0,
                padding: "0.35rem 0.55rem",
                borderBottom: "1px solid #1a1a1c",
                display: "flex",
                flexDirection: "column",
                gap: "0.35rem",
                zIndex: 1,
                maxHeight: "7rem",
                overflowY: "auto",
              }}
            >
              {uploadQueue.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0.45rem",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.78rem",
                      color: "#e2e8f0",
                      flex: "1 1 8rem",
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={item.fileName}
                  >
                    {item.fileName}
                  </span>
                  {item.status === "uploading" ? (
                    <div
                      style={{
                        flex: "1 1 140px",
                        maxWidth: "200px",
                        height: "0.28rem",
                        borderRadius: "999px",
                        background: "rgba(51, 65, 85, 0.9)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width:
                            item.progress == null
                              ? "35%"
                              : `${Math.round(Math.min(1, Math.max(0, item.progress)) * 100)}%`,
                          height: "100%",
                          borderRadius: "999px",
                          background: "var(--workspace-accent-cyan)",
                          transition: "width 0.12s ease-out",
                        }}
                      />
                    </div>
                  ) : null}
                  {item.status === "done" ? (
                    <span style={{ fontSize: "0.74rem", color: "var(--center-brand-jade)", flexShrink: 0 }}>Uploaded</span>
                  ) : null}
                  {item.status === "error" ? (
                    <span
                      style={{ fontSize: "0.74rem", color: "var(--center-brand-rose)", flex: "1 1 12rem", minWidth: 0 }}
                      title={item.errorMessage}
                    >
                      {item.errorMessage}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <div
            style={{
              flexShrink: 0,
              padding: "0.35rem 0.55rem",
              borderBottom: "1px solid #1a1a1c",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.45rem",
              zIndex: 1,
            }}
          >
            <input
              type="search"
              placeholder="Filter"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              aria-label="Filter by name"
              style={{ ...inputStyle, flex: "1 1 10rem", maxWidth: "18rem" }}
            />
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
                fontSize: "0.76rem",
                color: "#94a3b8",
                margin: 0,
              }}
            >
              Sort
              <CenterSelect
                value={sortKey}
                onChange={(value) => setSortKey(value as SortKey)}
                ariaLabel="Sort files"
                options={[
                  { value: "name", label: "Name" },
                  { value: "size", label: "Size" },
                  { value: "kind", label: "Kind" },
                  { value: "dateModified", label: "Date Modified" },
                ]}
                size="sm"
                style={{ minWidth: "8rem", flex: "0 1 auto" }}
              />
            </div>
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
              style={{ fontSize: "0.76rem", flexShrink: 0 }}
              title="Sort direction"
            >
              {sortDir === "asc" ? "Ascending" : "Descending"}
            </WorkspaceButton>
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0.55rem 0.65rem 0.75rem", zIndex: 1 }}>
            <FileBrowserIconGrid
              iconScale={iconScale}
              style={{ minHeight: "100%" }}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setSelectedKeys(new Set());
                  selectionAnchorIndexRef.current = null;
                }
              }}
              onContextMenu={(e) => {
                if (e.target === e.currentTarget) {
                  openNewFolderMenu(e, currentFolder);
                }
              }}
            >
              {gridRows.map((row, index) => {
                const labelSize = `${0.78 * Math.max(0.85, iconScale)}rem`;
                const metaSize = `${0.68 * Math.max(0.85, iconScale)}rem`;
                const folderIconPx = Math.round(36 * iconScale);
                if (row.kind === "up") {
                  const selected = selectedKeys.has(row.key);
                  return (
                    <IconGridCell
                      variant="fileBrowser"
                      selected={selected}
                      key={row.key}
                      onMouseDown={(e) => handleItemMouseDown(index, row.key, e)}
                      onDoubleClick={() => handleRowDoubleClick(row)}
                    >
                      <FiFolder size={folderIconPx} style={{ color: "#64748b" }} aria-hidden />
                      <span style={{ fontSize: labelSize, lineHeight: 1.25 }}>Up</span>
                    </IconGridCell>
                  );
                }
                if (row.kind === "folder") {
                  const selected = selectedKeys.has(row.key);
                  return (
                  <IconGridCell
                    variant="fileBrowser"
                    selected={selected}
                    key={row.key}
                    draggable
                    {...workspaceEntitySourceProps({ entityType: "center.folder", entityId: row.path })}
                    onDragStart={(e) => handleFolderRowDragStart(e, row.path)}
                      onMouseDown={(e) => handleItemMouseDown(index, row.key, e)}
                      onDoubleClick={() => handleRowDoubleClick(row)}
                      onContextMenu={(e) => openNewFolderMenu(e, row.path)}
                    >
                      <FiFolder size={folderIconPx} style={{ color: "var(--workspace-accent-cyan)" }} aria-hidden />
                      <span
                        style={{
                          fontSize: labelSize,
                          lineHeight: 1.25,
                          wordBreak: "break-word",
                          maxWidth: "100%",
                        }}
                      >
                        {folderLabel(row.path)}
                      </span>
                    </IconGridCell>
                  );
                }
                const file = row.file;
                const path = splitFilePath(file.fileName);
                const selected = selectedKeys.has(row.key);
                return (
                  <IconGridCell
                    variant="fileBrowser"
                    selected={selected}
                    key={row.key}
                    draggable
                    title={fileHoverTitle(file)}
                    {...workspaceEntitySourceProps({ entityType: "center.file", entityId: file.id })}
                    onDragStart={(e) => handleFileDragStart(file, e)}
                    onMouseDown={(e) => handleItemMouseDown(index, row.key, e)}
                    onDoubleClick={() => handleRowDoubleClick(row)}
                  >
                    <WorkspaceFileTileVisual
                      fileId={file.id}
                      contractSessionId={contractSessionId}
                      contentType={file.contentType}
                      fileName={file.fileName}
                      size={file.size}
                      iconScale={iconScale}
                      isAuthReady={isAuthReady}
                      isAuthenticated={isAuthenticated}
                    />
                    <span
                      style={{
                        fontSize: labelSize,
                        lineHeight: 1.25,
                        wordBreak: "break-word",
                        maxWidth: "100%",
                      }}
                      title={path.base || file.fileName}
                    >
                      {path.base || file.fileName}
                    </span>
                    <span style={{ fontSize: metaSize, color: "#64748b", marginTop: "-0.1rem" }}>
                      {formatBytes(file.size)}
                    </span>
                  </IconGridCell>
                );
              })}

              {filterQuery.trim() !== "" &&
              gridRows.length === 0 &&
              (childFolders.length > 0 || rawFilesInFolder.length > 0) ? (
                <p style={{ ...muted, margin: "0.5rem 0 0", textAlign: "center", gridColumn: "1 / -1" }}>
                  No matches for filter.
                </p>
              ) : null}
              {filterQuery.trim() === "" &&
              childFolders.length === 0 &&
              rawFilesInFolder.length === 0 &&
              currentFolder === ROOT_FOLDER ? (
                <p
                  style={{
                    ...muted,
                    margin: "0.5rem 0 0",
                    textAlign: "center",
                    gridColumn: "1 / -1",
                  }}
                >
                  No files yet — drop here or use Upload.
                </p>
              ) : null}
              {filterQuery.trim() === "" &&
              childFolders.length === 0 &&
              rawFilesInFolder.length === 0 &&
              currentFolder !== ROOT_FOLDER ? (
                <p style={{ ...muted, margin: "0.5rem 0 0", textAlign: "center", gridColumn: "1 / -1" }}>
                  Empty folder — drop to upload.
                </p>
              ) : null}
            </FileBrowserIconGrid>
          </div>
        </div>
      </div>

      {contextMenu != null ? (
        <div
          role="menu"
          style={{
            position: "fixed",
            left: contextMenu.x,
            top: contextMenu.y,
            zIndex: 10000,
            minWidth: "10rem",
            padding: "0.25rem 0",
            background: "#1a1a1c",
            border: "1px solid #252528",
            borderRadius: "0.35rem",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <WorkspaceButton
            type="button"
            role="menuitem"
            appearance="fileBrowserContextMenuItem"
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#252528";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
            onClick={() => {
              newFolderModal.open({
                [FILE_BROWSER_FOLDER_PARENT_PARAM]: contextMenu.parentForNewFolder,
              });
              setContextMenu(null);
              setNewFolderNameInput("");
            }}
          >
            New folder
          </WorkspaceButton>
        </div>
      ) : null}
    </div>
  );
}
