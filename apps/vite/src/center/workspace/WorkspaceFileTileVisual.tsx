import { useActionQuery } from "@center/center";
import {
  FiArchive,
  FiCode,
  FiFile,
  FiFileText,
  FiFilm,
  FiImage,
  FiMusic,
} from "react-icons/fi";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { CanvasNodeVideoPlayer } from "./CanvasNodeVideoPlayer";
import { resolveWorkspaceHttpUrl } from "./workspaceHttpUrl.js";

type WorkspaceFileTileVisualFrame = "default" | "bare";
type WorkspaceFileTileVisualFit = "cover" | "contain";
export type WorkspaceFileTileVisualPreviewVariant = "full" | "small" | "medium" | "large";
export type WorkspaceFileTileVisualVideoMode = "preview" | "player";

function fileTileBoxStyle(iconScale: number, frame: WorkspaceFileTileVisualFrame): CSSProperties {
  if (frame === "bare") {
    return {
      width: "100%",
      height: "100%",
      minWidth: 0,
      minHeight: 0,
      borderRadius: "inherit",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
      overflow: "hidden",
      background: "transparent",
    };
  }

  const rem = 3 * iconScale;
  return {
    width: `${rem}rem`,
    height: `${rem}rem`,
    borderRadius: "0.58rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
    background: "rgba(15, 23, 42, 0.5)",
  };
}

const FILE_ICON_COLOR = "#94a3b8";

/** Matches server `MAX_MEDIA_PREVIEW_SIGNED_URL_BYTES` — in-browser thumbnail + lightbox for images/videos. */
const MAX_PREVIEW_MEDIA_BYTES = 20 * 1024 * 1024;

export function isPreviewableMedia(file: { contentType: string; size: number }): boolean {
  const ct = file.contentType.trim().toLowerCase();
  if (file.size > MAX_PREVIEW_MEDIA_BYTES) {
    return false;
  }
  return ct.startsWith("image/") || ct.startsWith("video/");
}

function fileGlyphIconProps(pixelSize: number) {
  return {
    size: pixelSize,
    style: { color: FILE_ICON_COLOR },
    "aria-hidden": true as const,
  };
}

function pickFileTypeGlyph(contentType: string, fileName: string, iconPixelSize: number): ReactNode {
  const ct = contentType.trim().toLowerCase();
  const ext = fileName.includes(".") ? (fileName.split(".").pop()?.toLowerCase() ?? "") : "";

  const g = fileGlyphIconProps(iconPixelSize);
  if (ct.startsWith("image/")) {
    return <FiImage {...g} />;
  }
  if (ct.startsWith("video/")) {
    return <FiFilm {...g} />;
  }
  if (ct.startsWith("audio/")) {
    return <FiMusic {...g} />;
  }
  if (
    ct.startsWith("text/") ||
    ct === "application/json" ||
    ct === "application/xml" ||
    ct === "application/markdown"
  ) {
    return <FiFileText {...g} />;
  }
  if (
    ct === "application/javascript" ||
    ct.includes("javascript") ||
    ct.includes("typescript") ||
    ct === "application/wasm"
  ) {
    return <FiCode {...g} />;
  }
  if (ct === "application/pdf") {
    return <FiFileText {...g} />;
  }
  if (
    ct === "application/zip" ||
    ct === "application/x-zip-compressed" ||
    ct === "application/x-tar" ||
    ct === "application/gzip" ||
    ct === "application/x-7z-compressed" ||
    ct === "application/x-rar-compressed"
  ) {
    return <FiArchive {...g} />;
  }
  if (ct === "application/octet-stream" || ct === "") {
    if (["md", "mdx", "txt", "log", "env"].includes(ext)) {
      return <FiFileText {...g} />;
    }
    if (["json", "yaml", "yml", "toml"].includes(ext)) {
      return <FiFileText {...g} />;
    }
    if (
      ["js", "mjs", "cjs", "ts", "tsx", "jsx", "css", "html", "scss", "vue", "svelte", "rs", "py", "go"].includes(
        ext,
      )
    ) {
      return <FiCode {...g} />;
    }
    if (["zip", "tar", "gz", "rar", "7z"].includes(ext)) {
      return <FiArchive {...g} />;
    }
    if (["png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "bmp", "avif"].includes(ext)) {
      return <FiImage {...g} />;
    }
    if (["mp4", "webm", "mov", "mkv"].includes(ext)) {
      return <FiFilm {...g} />;
    }
    if (["mp3", "wav", "ogg", "flac", "m4a"].includes(ext)) {
      return <FiMusic {...g} />;
    }
  }
  return <FiFile {...g} />;
}

export function WorkspaceFileTileVisual({
  fileId,
  contractSessionId,
  contentType,
  fileName,
  size,
  iconScale,
  isAuthReady,
  isAuthenticated,
  directPreviewUrl,
  frame = "default",
  mediaFit = "cover",
  previewVariant = "full",
  videoMode = "preview",
}: {
  fileId: string;
  contractSessionId?: string | null;
  contentType: string;
  fileName: string;
  size: number;
  iconScale: number;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  /** When set, show this URL in the tile instead of a workspace signed URL (e.g. external / generated). */
  directPreviewUrl?: string | null;
  frame?: WorkspaceFileTileVisualFrame;
  mediaFit?: WorkspaceFileTileVisualFit;
  previewVariant?: WorkspaceFileTileVisualPreviewVariant;
  videoMode?: WorkspaceFileTileVisualVideoMode;
}) {
  const safeContentType = typeof contentType === "string" ? contentType : "";
  const safeFileName = typeof fileName === "string" ? fileName : "";
  const safeSize = typeof size === "number" && Number.isFinite(size) ? size : 0;
  const ct = safeContentType.trim().toLowerCase();
  const isImage = ct.startsWith("image/");
  const isVideo = ct.startsWith("video/");
  const canFetchThumb = isPreviewableMedia({ contentType: safeContentType, size: safeSize }) && (isImage || isVideo);
  const [mediaFailed, setMediaFailed] = useState(false);
  const iconPx = Math.max(18, Math.round(36 * iconScale));
  const boxStyle = fileTileBoxStyle(iconScale, frame);
  const trimmedDirect = resolveWorkspaceHttpUrl(directPreviewUrl);
  const useDirect = trimmedDirect.length > 0;
  const signedPreviewVariant = isImage ? previewVariant : "full";
  const showVideoPlayer = isVideo && videoMode === "player";

  useEffect(() => {
    setMediaFailed(false);
  }, [fileId, trimmedDirect, signedPreviewVariant]);

  const signedUrlQuery = useActionQuery<
    "center.workspace.files.previewSignedUrl",
    { fileId: string; contractSessionId?: string; variant?: WorkspaceFileTileVisualPreviewVariant },
    { url: string }
  >(
    "center.workspace.files.previewSignedUrl",
    {
      fileId,
      contractSessionId: contractSessionId ?? undefined,
      variant: signedPreviewVariant === "full" ? undefined : signedPreviewVariant,
    },
    {
      enabled:
        isAuthReady && isAuthenticated && canFetchThumb && fileId.trim() !== "" && !useDirect,
      staleTime: 4 * 60 * 1000,
      retry: false,
    },
  );

  if (!canFetchThumb) {
    return <div style={boxStyle}>{pickFileTypeGlyph(safeContentType, safeFileName, iconPx)}</div>;
  }

  if (useDirect) {
    if (mediaFailed) {
      return <div style={boxStyle}>{pickFileTypeGlyph(safeContentType, safeFileName, iconPx)}</div>;
    }
    if (isVideo) {
      if (showVideoPlayer) {
        return (
          <div style={boxStyle}>
            <CanvasNodeVideoPlayer
              src={trimmedDirect}
              objectFit={mediaFit}
              onError={() => setMediaFailed(true)}
            />
          </div>
        );
      }
      return (
        <div style={boxStyle}>
          <video
            src={trimmedDirect}
            muted
            playsInline
            preload="metadata"
            aria-hidden
            draggable={false}
            onError={() => setMediaFailed(true)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: mediaFit,
              objectPosition: "center center",
              display: "block",
            }}
          />
        </div>
      );
    }
    return (
      <div style={boxStyle}>
        <img
          src={trimmedDirect}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          onError={() => setMediaFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: mediaFit,
            objectPosition: "center center",
            display: "block",
          }}
        />
      </div>
    );
  }

  if (signedUrlQuery.isLoading) {
    return (
      <div style={boxStyle}>
        {isImage ? (
          <FiImage size={iconPx} style={{ color: "#475569" }} aria-hidden />
        ) : (
          <FiFilm size={iconPx} style={{ color: "#475569" }} aria-hidden />
        )}
      </div>
    );
  }

  const url = resolveWorkspaceHttpUrl(signedUrlQuery.data?.url);

  if (signedUrlQuery.isError || mediaFailed || url === "") {
    return <div style={boxStyle}>{pickFileTypeGlyph(safeContentType, safeFileName, iconPx)}</div>;
  }

  if (isVideo) {
    if (showVideoPlayer) {
      return (
        <div style={boxStyle}>
          <CanvasNodeVideoPlayer src={url} objectFit={mediaFit} onError={() => setMediaFailed(true)} />
        </div>
      );
    }
    return (
      <div style={boxStyle}>
        <video
          src={url}
          muted
          playsInline
          preload="metadata"
          aria-hidden
          draggable={false}
          onError={() => setMediaFailed(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: mediaFit,
            objectPosition: "center center",
            display: "block",
          }}
        />
      </div>
    );
  }

  return (
    <div style={boxStyle}>
      <img
        src={url}
        alt=""
        draggable={false}
        loading="lazy"
        decoding="async"
        onError={() => setMediaFailed(true)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: mediaFit,
          objectPosition: "center center",
          display: "block",
        }}
      />
    </div>
  );
}
