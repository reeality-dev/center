import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from "react";

import {
  buildWorkspaceFilePath,
  replaceWorkspaceFilesFolderSearch,
} from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceFile } from "./WorkspaceFile.js";
import {
  WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM,
  WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
  WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  useWorkspaceFileLightboxRenderer,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { isPreviewableMedia } from "./WorkspaceFileTileVisual.js";
import { useModal } from "./WorkspaceModalState.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUploadWithProgress,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";

type WorkspaceFileListEntry = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded: boolean;
  author: string;
  updatedAt?: string;
};

type WorkspaceFilesPayload = {
  files: WorkspaceFileListEntry[];
};

type UploadQueueItem = {
  id: string;
  fileName: string;
  progress: number | null;
  status: "uploading" | "done" | "error";
  errorMessage?: string;
};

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

function normalizeUploadPath(pathname: string, fallbackFileName: string): string {
  const candidate = pathname.trim() || fallbackFileName.trim();
  return candidate.replace(/\\/g, "/").replace(/^\/+/, "");
}

const a11yVisuallyHidden: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
  border: 0,
};

function buildDocumentAttachmentsFolderPath(documentId: string): string {
  return `${documentId}/attachments`;
}

export function WorkspaceDocumentAttachmentsSection({
  documentId,
  readOnly,
  navigate,
  search,
  children,
}: {
  documentId: string;
  readOnly: boolean;
  navigate: (pathname: string, search?: string) => void;
  search: string;
  children: ReactNode;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const lightboxModal = useModal(WORKSPACE_FILE_LIGHTBOX_MODAL_ID, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const attachmentFolder = buildDocumentAttachmentsFolderPath(documentId);

  const filesQuery = useActionQuery<"center.workspace.files.list", undefined, WorkspaceFilesPayload>(
    "center.workspace.files.list",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated && documentId.trim() !== "",
    },
  );

  const attachmentFiles = useMemo(() => {
    const all = Array.isArray(filesQuery.data?.files) ? filesQuery.data.files : [];
    const filtered = all.filter((file) => {
      const { dir } = splitFilePath(file.fileName);
      return dir === attachmentFolder;
    });
    filtered.sort((a, b) => splitFilePath(a.fileName).base.localeCompare(splitFilePath(b.fileName).base));
    return filtered;
  }, [filesQuery.data?.files, attachmentFolder]);
  const lightboxAttachmentFiles = useMemo(
    () => attachmentFiles.filter((file) => isPreviewableMedia(file)),
    [attachmentFiles],
  );
  const lightboxFileId = lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "";
  const lightboxAttachment = lightboxModal.isOpen
    ? lightboxAttachmentFiles.find((file) => file.id === lightboxFileId) ?? null
    : null;
  const lightboxAttachmentIndex = lightboxAttachment == null
    ? -1
    : lightboxAttachmentFiles.findIndex((file) => file.id === lightboxAttachment.id);
  const handleLightboxNavigate = useCallback(
    (file: WorkspaceFileLightboxFile) => {
      lightboxModal.replace({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
    },
    [lightboxModal.replace],
  );
  useWorkspaceFileLightboxRenderer({
    modalId: WORKSPACE_FILE_LIGHTBOX_MODAL_ID,
    modal: lightboxModal,
    file: lightboxAttachment,
    files: lightboxAttachmentFiles,
    fileIndex: lightboxAttachmentIndex,
    onNavigateFile: handleLightboxNavigate,
    navigate,
    currentFolder: attachmentFolder,
  });

  const processUploads = useCallback(
    async (files: File[]) => {
      if (readOnly || files.length === 0 || documentId.trim() === "") {
        return;
      }
      for (const file of files) {
        const segment =
          file.name.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? file.name;
        const fileName = normalizeUploadPath(`${attachmentFolder}/${segment}`, file.name);
        if (!fileName) {
          continue;
        }
        const id = crypto.randomUUID();
        setUploadQueue((q) => [
          ...q,
          { id, fileName: splitFilePath(fileName).base, progress: null, status: "uploading" },
        ]);
        try {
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
          await filesQuery.refetch();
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
    },
    [attachmentFolder, documentId, filesQuery, readOnly],
  );

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    if (!event.dataTransfer.types.includes("Files")) {
      return;
    }
    setDragActive(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    if (!event.dataTransfer.types.includes("Files")) {
      return;
    }
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    const next = event.relatedTarget as Node | null;
    if (dropZoneRef.current != null && next != null && dropZoneRef.current.contains(next)) {
      return;
    }
    setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (readOnly) {
      return;
    }
    event.preventDefault();
    setDragActive(false);
    const list = event.dataTransfer.files;
    if (list != null && list.length > 0) {
      void processUploads(Array.from(list));
    }
  }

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

  const showBottomBar =
    attachmentFiles.length > 0 || uploadQueue.length > 0 || filesQuery.isError;

  if (!isAuthReady) {
    return (
      <div style={{ position: "relative", width: "100%" }}>
        {children}
      </div>
    );
  }
  if (!isAuthenticated) {
    return (
      <div style={{ position: "relative", width: "100%" }}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={dropZoneRef}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        position: "relative",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0,
      }}
    >
      {!readOnly ? <div style={dropOverlayStyle} aria-hidden /> : null}
      {children}
      {!readOnly ? (
        <input
          type="file"
          multiple
          aria-label="Add files to this document"
          style={a11yVisuallyHidden}
          onChange={(e) => {
            const list = e.currentTarget.files;
            if (list != null && list.length > 0) {
              void processUploads(Array.from(list));
            }
            e.currentTarget.value = "";
          }}
        />
      ) : null}
      {showBottomBar ? (
        <div
          className="center-workspace-documents-attachments"
        >
          {filesQuery.isError ? (
            <WorkspaceErrorToast actionName="workspace.documents.attachments" message={filesQuery.error.message} />
          ) : null}

          {uploadQueue.length > 0 ? (
            <div style={{ display: "grid", gap: "0.35rem", marginBottom: attachmentFiles.length > 0 ? "0.55rem" : 0 }}>
              {uploadQueue.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "0.45rem",
                    fontSize: "0.78rem",
                    color: "#e2e8f0",
                  }}
                >
                  <span style={{ flex: "1 1 8rem", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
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
                    <WorkspaceErrorToast actionName="workspace.documents.attachments" message={item.errorMessage} />
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {attachmentFiles.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: "0.5rem",
                alignItems: "center",
                alignContent: "flex-start",
              }}
            >
              {attachmentFiles.map((file) => (
                <WorkspaceFile
                  key={file.id}
                  fileId={file.id}
                  fileName={file.fileName}
                  contentType={file.contentType}
                  size={file.size}
                  isAuthReady={isAuthReady}
                  isAuthenticated={isAuthenticated}
                  onOpen={() => {
                    navigate(
                      buildWorkspaceFilePath(file.id),
                      replaceWorkspaceFilesFolderSearch(search, attachmentFolder),
                    );
                  }}
                  onOpenLightbox={() => {
                    lightboxModal.open({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
                  }}
                  style={{ maxWidth: "15rem" }}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
