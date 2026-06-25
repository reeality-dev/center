import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties } from "react";

import { WorkspaceFileTileVisual, isPreviewableMedia } from "./WorkspaceFileTileVisual.js";

const LIGHTBOX_SINGLE_CLICK_MS = 280;

const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-[rgba(34,211,238,0.35)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--workspace-bg-wash)]";

/** Matches `WorkspaceButton` / workspace tool actions; shared with `WorkspaceEntity`. */
export const WORKSPACE_ENTITY_FOCUS_RING_CLASS = FOCUS_RING;

function cn(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

/** Base chip for file rows, document links, and other built-in workspace entities. */
export function workspaceEntityBaseStyle(): CSSProperties {
  return {
    display: "inline-flex",
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: "0.52rem",
    maxWidth: "100%",
    padding: "0.34rem 0.78rem 0.34rem 0.42rem",
    borderRadius: "0.7rem",
    border: "1px solid color-mix(in srgb, var(--workspace-border-strong, #252528) 82%, rgba(255, 255, 255, 0.1))",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--workspace-panel-quiet, rgba(18, 18, 20, 0.88)) 78%, rgba(255, 255, 255, 0.05)), color-mix(in srgb, var(--workspace-panel-soft, rgba(15, 15, 17, 0.95)) 85%, rgba(0, 0, 0, 0.18)))",
    backdropFilter: "saturate(1.06) blur(10px)",
    WebkitBackdropFilter: "saturate(1.06) blur(10px)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 1px 2px rgba(0, 0, 0, 0.28)",
    cursor: "pointer",
    font: "inherit",
    color: "var(--workspace-text-soft, #e2e8f0)",
    textAlign: "left",
    boxSizing: "border-box",
    minWidth: 0,
  };
}

/** Horizontal “chip” layout for a file name + size + thumb (document attachments, etc.). */
export function workspaceFileAttachmentChipStyle(): CSSProperties {
  return workspaceEntityBaseStyle();
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileDisplayBase(fileName: string): string {
  const normalized = fileName.trim();
  if (!normalized.includes("/")) return normalized;
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length === 0) return normalized;
  return parts[parts.length - 1] ?? normalized;
}

export type WorkspaceFileProps = {
  fileId: string;
  fileName: string;
  contentType: string;
  size: number;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  onOpen: () => void;
  /**
   * When set and the file is previewable media (image/video under size cap): single-click opens the lightbox
   * (debounced so double-click can still navigate via `onOpen`). Non-media files single-click `onOpen` directly.
   */
  onOpenLightbox?: () => void;
  /** Thumbnail from a non-workspace URL (e.g. generated image). When set, signed URL is not used for the tile. */
  directPreviewUrl?: string | null;
  /** Replaces the default byte-size line (model id, dimensions, etc.). */
  metaSubline?: string | null;
  iconScale?: number;
  labelSize?: string;
  metaSize?: string;
  contractSessionId?: string | null;
  /** Overrides `workspaceEntityBaseStyle` padding (e.g. generated-image chips). */
  chipPadding?: string;
  /** Horizontal gap between thumbnail and text block; defaults to `workspaceEntityBaseStyle` (`0.52rem`). */
  chipContentGap?: string;
  /** Caps chip width; use with `width: fit-content` for content-sized rows. */
  chipMaxWidth?: string;
  /** Hide filename and metadata for thumbnail-only collection presentations. */
  showDetails?: boolean;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children">;

/**
 * File row: thumbnail + file name + size in a compact horizontal strip.
 * Plain `<button>` (not `WorkspaceButton`); double-click or Enter/Space opens.
 */
export function WorkspaceFile({
  fileId,
  fileName,
  contentType,
  size,
  isAuthReady,
  isAuthenticated,
  onOpen,
  onOpenLightbox,
  directPreviewUrl,
  metaSubline,
  iconScale = 0.72,
  labelSize = "0.72rem",
  metaSize = "0.68rem",
  contractSessionId,
  chipPadding,
  chipContentGap,
  chipMaxWidth,
  showDetails = true,
  className,
  style,
  onClick,
  onDoubleClick,
  onKeyDown,
  "aria-label": ariaLabel,
  ...rest
}: WorkspaceFileProps) {
  const base = fileDisplayBase(fileName);
  const title = base || fileName;
  const lightboxClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewable = isPreviewableMedia({ contentType, size });

  useEffect(() => {
    return () => {
      if (lightboxClickTimerRef.current != null) {
        clearTimeout(lightboxClickTimerRef.current);
      }
    };
  }, []);

  return (
    <button
      type="button"
      className={cn(FOCUS_RING, className)}
      style={{
        ...workspaceEntityBaseStyle(),
        ...(chipPadding ? { padding: chipPadding } : null),
        ...(chipContentGap !== undefined ? { gap: chipContentGap } : null),
        ...(chipMaxWidth
          ? { maxWidth: chipMaxWidth, width: "fit-content" as const }
          : null),
        ...style,
      }}
      aria-label={ariaLabel ?? `Open file ${title}`}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || onOpenLightbox == null) {
          return;
        }
        if (previewable) {
          if (lightboxClickTimerRef.current != null) {
            clearTimeout(lightboxClickTimerRef.current);
          }
          lightboxClickTimerRef.current = setTimeout(() => {
            lightboxClickTimerRef.current = null;
            onOpenLightbox();
          }, LIGHTBOX_SINGLE_CLICK_MS);
        } else {
          onOpen();
        }
      }}
      onDoubleClick={(e) => {
        if (lightboxClickTimerRef.current != null) {
          clearTimeout(lightboxClickTimerRef.current);
          lightboxClickTimerRef.current = null;
        }
        onDoubleClick?.(e);
        if (!e.defaultPrevented) {
          onOpen();
        }
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) {
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <span style={{ flexShrink: 0, display: "inline-flex" }}>
        <WorkspaceFileTileVisual
          fileId={fileId}
          contractSessionId={contractSessionId}
          contentType={contentType}
          fileName={fileName}
          size={size}
          iconScale={iconScale}
          isAuthReady={isAuthReady}
          isAuthenticated={isAuthenticated}
          directPreviewUrl={directPreviewUrl}
        />
      </span>
      {showDetails ? (
        <span
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.1rem",
            minWidth: 0,
            flex: "0 1 auto",
          }}
        >
          <span
            style={{
              fontSize: labelSize,
              lineHeight: 1.25,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: "11.5rem",
            }}
            title={title}
          >
            {title}
          </span>
          <span
            style={{
              fontSize: metaSize,
              color: "var(--workspace-text-muted, #64748b)",
              whiteSpace: "nowrap",
            }}
          >
            {metaSubline != null && String(metaSubline).trim() !== "" ? metaSubline : formatBytes(size)}
          </span>
        </span>
      ) : null}
    </button>
  );
}
