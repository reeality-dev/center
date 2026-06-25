import { useCallback, useId, useMemo, type CSSProperties } from "react";

import {
  buildWorkspaceEntitySelectionDescriptor,
  useOptionalSelection,
  type SelectionDescriptor,
} from "../visual-lab/selection.js";
import {
  selectionDataAttributes,
  VISUAL_LAB_SELECTABLE_CLASS_NAME,
} from "../visual-lab/selection-ui.js";
import {
  WORKSPACE_FILES_ROOT_FOLDER,
  WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM,
  WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  useWorkspaceFileLightboxRenderer,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { isPreviewableMedia, WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { useModal } from "./WorkspaceModalState.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";

export type GeneratedImageEntry = {
  fileId: string;
  contentType?: string;
  fileName?: string;
  size?: number;
  width?: number;
  height?: number;
  entityMetadata?: unknown;
};

export type GeneratedImageArtifact = {
  type: "generatedImages" | "generatedVideos";
  prompt: string;
  model: string;
  images: GeneratedImageEntry[];
  referenceFileIds?: string[];
  description?: string;
};

function pickDisplayName(image: GeneratedImageEntry, index: number): string {
  const fromServer = image.fileName?.trim();
  if (fromServer) {
    return fromServer;
  }
  return `Generated image ${index + 1}`;
}

function pickContentType(image: GeneratedImageEntry): string {
  const ct = image.contentType?.trim();
  if (ct) {
    return ct;
  }
  const name = image.fileName?.toLowerCase() ?? "";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".webm")) return "video/webm";
  if (name.endsWith(".mov")) return "video/quicktime";
  if (name.endsWith(".mp4")) return "video/mp4";
  return "image/png";
}

function imageMetaSubline(image: GeneratedImageEntry): string | null {
  const w = image.width;
  const h = image.height;
  if (typeof w === "number" && typeof h === "number" && w > 0 && h > 0) {
    return `${w}×${h}`;
  }
  return null;
}

export function normalizeGeneratedImagesArtifact(artifact: unknown): GeneratedImageArtifact | null {
  if (!artifact || typeof artifact !== "object") {
    return null;
  }
  const raw = artifact as {
    type?: unknown;
    prompt?: unknown;
    model?: unknown;
    images?: unknown;
    videos?: unknown;
    referenceFileIds?: unknown;
    description?: unknown;
  };
  if (raw.type !== "generatedImages" && raw.type !== "generatedVideos") {
    return null;
  }
  const mediaItems = raw.type === "generatedVideos" ? raw.videos : raw.images;
  if (!Array.isArray(mediaItems)) {
    return null;
  }
  const images = mediaItems.flatMap((image) => {
    if (!image || typeof image !== "object") {
      return [];
    }
    const rawImage = image as {
      fileId?: unknown;
      contentType?: unknown;
      fileName?: unknown;
      size?: unknown;
      width?: unknown;
      height?: unknown;
      entityMetadata?: unknown;
    };
    const fileId = typeof rawImage.fileId === "string" ? rawImage.fileId.trim() : "";
    if (!fileId) {
      return [];
    }
    return [
      {
        fileId,
        ...(typeof rawImage.contentType === "string" ? { contentType: rawImage.contentType } : {}),
        ...(typeof rawImage.fileName === "string" ? { fileName: rawImage.fileName } : {}),
        ...(typeof rawImage.size === "number" ? { size: rawImage.size } : {}),
        ...(typeof rawImage.width === "number" ? { width: rawImage.width } : {}),
        ...(typeof rawImage.height === "number" ? { height: rawImage.height } : {}),
        ...(rawImage.entityMetadata ? { entityMetadata: rawImage.entityMetadata } : {}),
      } satisfies GeneratedImageEntry,
    ];
  });
  if (images.length === 0) {
    return null;
  }
  return {
    type: raw.type,
    prompt: typeof raw.prompt === "string" ? raw.prompt : "",
    model: typeof raw.model === "string" ? raw.model : "FAL",
    images,
    ...(Array.isArray(raw.referenceFileIds)
      ? {
          referenceFileIds: raw.referenceFileIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim())
            .filter(Boolean),
        }
      : {}),
    ...(typeof raw.description === "string" ? { description: raw.description } : {}),
  };
}

const shellStyle: CSSProperties = {
  display: "grid",
  gap: "0.7rem",
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.5rem",
  background: "var(--workspace-panel-quiet)",
  padding: "0.7rem",
  boxSizing: "border-box",
};

function generatedImageSelection(
  artifact: GeneratedImageArtifact,
  image: GeneratedImageEntry,
  index: number,
): SelectionDescriptor {
  const label = pickDisplayName(image, index);
  const meta = [
    artifact.model,
    "Workspace file",
    artifact.referenceFileIds?.length
      ? `${artifact.referenceFileIds.length} reference${artifact.referenceFileIds.length === 1 ? "" : "s"}`
      : null,
  ].filter(Boolean).join(" · ");
  return buildWorkspaceEntitySelectionDescriptor({
    entity: { entityType: "center.file", entityId: image.fileId },
    label,
    context: pickContentType(image).toLowerCase().startsWith("video/")
      ? "Generated workspace video"
      : "Generated workspace image",
    summary: [
      meta,
      artifact.prompt ? `Prompt: ${artifact.prompt}` : null,
      artifact.referenceFileIds?.length ? `References: ${artifact.referenceFileIds.join(", ")}` : null,
    ].filter(Boolean).join("\n"),
    meta: {
      fileName: label,
      contentType: pickContentType(image),
      size: image.size ?? 0,
      ...(image.entityMetadata ? { entityMetadata: image.entityMetadata } : {}),
    },
  });
}

export function GeneratedImagesArtifactView({ artifact }: { artifact: GeneratedImageArtifact }) {
  const selection = useOptionalSelection();
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const lightboxModalInstanceId = useId();
  const lightboxModalId = useMemo(
    () => `workspace.generated-images.file-lightbox.${lightboxModalInstanceId.replace(/:/g, "")}`,
    [lightboxModalInstanceId],
  );
  const lightboxModal = useModal(lightboxModalId, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const referenceLabel = artifact.referenceFileIds?.length
    ? `${artifact.referenceFileIds.length} reference${artifact.referenceFileIds.length === 1 ? "" : "s"}`
    : "No attached references";
  const lightboxFiles = useMemo(
    () =>
      artifact.images.map((image, index): WorkspaceFileLightboxFile => {
        const fileName = pickDisplayName(image, index);
        return {
          id: image.fileId,
          fileName,
          contentType: pickContentType(image),
          size: image.size ?? 0,
          ...(image.entityMetadata ? { entityMetadata: image.entityMetadata } : {}),
        };
      }),
    [artifact.images],
  );
  const lightboxFileId = lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "";
  const lightboxIndex = lightboxModal.isOpen
    ? lightboxFiles.findIndex((file) => file.id === lightboxFileId)
    : -1;
  const lightboxFile = lightboxIndex >= 0 ? lightboxFiles[lightboxIndex] ?? null : null;
  const openLightboxFile = useCallback((file: WorkspaceFileLightboxFile) => {
    lightboxModal.replace({
      [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id.trim(),
    });
  }, [lightboxModal.replace]);
  useWorkspaceFileLightboxRenderer({
    modalId: lightboxModalId,
    modal: lightboxModal,
    file: lightboxFile,
    files: lightboxFiles,
    fileIndex: lightboxIndex,
    onNavigateFile: openLightboxFile,
    navigate: () => {},
    currentFolder: WORKSPACE_FILES_ROOT_FOLDER,
  });

  return (
    <div style={shellStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.75rem",
          color: "var(--workspace-text-soft)",
          fontSize: "0.78rem",
          minWidth: 0,
        }}
      >
        <strong>
          {artifact.images.length} generated {artifact.type === "generatedVideos" ? "video" : "image"}{artifact.images.length === 1 ? "" : "s"}
        </strong>
        <span style={{ color: "var(--workspace-text-muted)", textAlign: "right" }} title={`${artifact.model} · ${referenceLabel}`}>
          {artifact.model} · {referenceLabel}
        </span>
      </div>
      <div
        style={{
          display: "grid",
          gap: "0.65rem",
          gridTemplateColumns: "repeat(auto-fit, minmax(13rem, 1fr))",
        }}
      >
        {artifact.images.map((image, index) => {
          const fileName = pickDisplayName(image, index);
          const contentType = pickContentType(image);
          const subline = imageMetaSubline(image) ?? "Workspace file";
          const sizeForMedia = image.size ?? 1024;
          const canLightbox = isPreviewableMedia({ contentType, size: sizeForMedia });
          const imageSelection = generatedImageSelection(artifact, image, index);
          const isSelected = selection?.isSelected(imageSelection.key) ?? false;
          return (
            <button
              key={`${image.fileId}:${index}`}
              type="button"
              className={VISUAL_LAB_SELECTABLE_CLASS_NAME}
              data-selected={isSelected}
              {...selectionDataAttributes(imageSelection)}
              onClick={(event) => {
                const intent = workspaceSelectionModifierIntent(event);
                if (selection && (selection.isSelectionMode || intent.isAdditiveClick)) {
                  event.preventDefault();
                  event.stopPropagation();
                  selection.toggleSelection(imageSelection);
                  return;
                }
                if (canLightbox) {
                  const nextFile = lightboxFiles[index];
                  if (nextFile != null) {
                    openLightboxFile(nextFile);
                  }
                  return;
                }
              }}
              style={{
                display: "grid",
                gap: "0.45rem",
                minWidth: 0,
                padding: "0.4rem",
                border: isSelected ? "1px solid rgba(34, 211, 238, 0.76)" : "1px solid var(--workspace-border)",
                borderRadius: "0.45rem",
                background: "var(--workspace-surface-elevated)",
                color: "var(--workspace-text)",
                textAlign: "left",
                cursor: "pointer",
                boxShadow: isSelected ? "0 0 0 1px rgba(34, 211, 238, 0.18)" : undefined,
              }}
            >
              <span
                style={{
                  display: "block",
                  width: "100%",
                  aspectRatio: "16 / 10",
                  overflow: "hidden",
                  borderRadius: "0.35rem",
                  background: "var(--workspace-panel)",
                }}
              >
                <WorkspaceFileTileVisual
                  fileId={image.fileId}
                  fileName={fileName}
                  contentType={contentType}
                  size={image.size ?? 0}
                  iconScale={1}
                  isAuthReady={isAuthReady}
                  isAuthenticated={isAuthenticated}
                />
              </span>
              <span style={{ display: "grid", gap: "0.12rem", minWidth: 0 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.78rem", fontWeight: 700 }}>
                  {fileName}
                </span>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.68rem" }}>
                  {subline} · {artifact.model}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {artifact.prompt ? (
        <details>
          <summary style={{ color: "var(--workspace-text-muted)", cursor: "pointer", fontSize: "0.72rem", fontWeight: 700 }}>
            Prompt and metadata
          </summary>
          <p
            style={{
              margin: "0.45rem 0 0",
              color: "var(--workspace-text-muted)",
              fontSize: "0.72rem",
              maxHeight: "8rem",
              overflow: "auto",
              lineHeight: 1.45,
            }}
          >
            {artifact.prompt}
            {artifact.referenceFileIds?.length ? `\n\nReferences: ${artifact.referenceFileIds.join(", ")}` : ""}
          </p>
        </details>
      ) : null}
      {artifact.description ? (
        <p
          style={{
            margin: 0,
            color: "var(--workspace-text-muted)",
            fontSize: "0.7rem",
            lineHeight: 1.45,
            maxHeight: "6rem",
            overflow: "auto",
          }}
        >
          {artifact.description}
        </p>
      ) : null}
    </div>
  );
}
