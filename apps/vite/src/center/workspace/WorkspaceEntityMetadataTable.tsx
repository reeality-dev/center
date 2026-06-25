import { type CSSProperties } from "react";
import { useActionQuery } from "@center/center";
import {
  CENTER_IMAGE_GENERATION_ENTITY_METADATA_KEY,
  normalizeCenterEntityMetadataEntries,
  type EntityMetadataEntry,
  type EntityMetadataValue,
} from "@center/center/workspace/workspaceEntityMetadata";
import {
  WORKSPACE_ENTITY_MODAL_ID,
  WORKSPACE_ENTITY_MODAL_ID_PARAM,
  WORKSPACE_ENTITY_MODAL_TYPE_PARAM,
  useOptionalOpenWorkspaceEntityModal,
} from "./WorkspaceEntityModal.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import { useCenterSession } from "./CenterSessionContext.js";

type WorkspaceEntityMetadataTableProps = {
  metadata: unknown;
  compact?: boolean;
  limit?: number;
};

function formatBytes(value: number): string {
  if (!Number.isFinite(value)) {
    return "";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  let scaled = Math.max(0, value);
  let unitIndex = 0;
  while (scaled >= 1024 && unitIndex < units.length - 1) {
    scaled /= 1024;
    unitIndex += 1;
  }
  const precision = unitIndex === 0 || scaled >= 10 ? 0 : 1;
  return `${scaled.toFixed(precision)} ${units[unitIndex] ?? "B"}`;
}

function formatDateTime(value: string): string {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(time));
}

function formatMetadataValue(value: EntityMetadataValue, entry: EntityMetadataEntry): string {
  if (value == null) {
    return "";
  }
  if (entry.valueKind === "bytes" && typeof value === "number") {
    return formatBytes(value);
  }
  if (entry.valueKind === "datetime" && typeof value === "string") {
    return formatDateTime(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item == null ? "" : String(item))).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function metadataProvenance(entry: EntityMetadataEntry): string {
  const parts = [entry.model, entry.generatedAt ? formatDateTime(entry.generatedAt) : undefined].filter(
    (part): part is string => Boolean(part),
  );
  return parts.join(" / ");
}

const tableStyle: CSSProperties = {
  display: "grid",
  gap: "0.28rem",
  minWidth: 0,
};

type ImageGenerationMetadata = {
  model: string;
  provider: string;
  prompt: string;
  generatedAt?: string;
  imageSize: string;
  quality: string;
  referenceFileIds: string[];
};

type RenderedReferenceCard = {
  entity?: { entityType?: string; entityId?: string };
  title?: string;
  subtitle?: string;
  data?: Record<string, unknown>;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readImageGenerationMetadata(entry: EntityMetadataEntry): ImageGenerationMetadata | null {
  if (!entry.value || typeof entry.value !== "object" || Array.isArray(entry.value)) {
    return null;
  }
  const value = entry.value as Record<string, unknown>;
  const parameters =
    value.parameters && typeof value.parameters === "object" && !Array.isArray(value.parameters)
      ? (value.parameters as Record<string, unknown>)
      : {};
  const referenceFileIds = Array.isArray(value.referenceFileIds)
    ? value.referenceFileIds
        .map((id) => readString(id))
        .filter(Boolean)
    : [];
  const metadata = {
    model: readString(value.model) || entry.model?.trim() || "",
    provider: readString(value.provider),
    prompt: readString(value.prompt),
    generatedAt: readString(value.generatedAt) || entry.generatedAt,
    imageSize: readString(parameters.image_size),
    quality: readString(parameters.quality),
    referenceFileIds,
  };
  if (
    !metadata.model &&
    !metadata.provider &&
    !metadata.prompt &&
    !metadata.imageSize &&
    !metadata.quality &&
    metadata.referenceFileIds.length === 0
  ) {
    return null;
  }
  return metadata;
}

function firstThumbnailFile(card: RenderedReferenceCard): { id: string; fileName: string; contentType: string; size: number } | null {
  const data = card.data ?? {};
  const thumbnailFiles = Array.isArray(data.thumbnailFiles) ? data.thumbnailFiles : [];
  const first = thumbnailFiles[0];
  if (first && typeof first === "object") {
    const record = first as Record<string, unknown>;
    const id = readString(record.id);
    const fileName = readString(record.fileName);
    const contentType = readString(record.contentType) || readString(data.contentType);
    const size = typeof record.size === "number" && Number.isFinite(record.size) ? record.size : 0;
    if (id && fileName) {
      return { id, fileName, contentType, size };
    }
  }
  const entityId = readString(card.entity?.entityId);
  const fileName = readString(data.fileName) || readString(card.title) || entityId;
  const contentType = readString(data.contentType) || readString(card.subtitle) || "image/png";
  const size = typeof data.size === "number" && Number.isFinite(data.size) ? data.size : 0;
  return entityId && fileName ? { id: entityId, fileName, contentType, size } : null;
}

function openEntityModalUrl(entityType: string, entityId: string) {
  if (typeof window === "undefined") {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("modal", WORKSPACE_ENTITY_MODAL_ID);
  url.searchParams.set(WORKSPACE_ENTITY_MODAL_TYPE_PARAM, entityType);
  url.searchParams.set(WORKSPACE_ENTITY_MODAL_ID_PARAM, entityId);
  window.history.pushState({}, "", `${url.pathname}${url.search}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function WorkspaceImageReferenceCards({ referenceFileIds }: { referenceFileIds: string[] }) {
  const session = useCenterSession();
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const uniqueReferenceFileIds = [...new Set(referenceFileIds.map((id) => id.trim()).filter(Boolean))];
  const cardsQuery = useActionQuery<
    "center.workspace.entityReferences.renderCards",
    { entities: { entityType: string; entityId: string }[] },
    { cards?: RenderedReferenceCard[] }
  >(
    "center.workspace.entityReferences.renderCards",
    {
      entities: uniqueReferenceFileIds.map((entityId) => ({ entityType: "center.file", entityId })),
    },
    {
      enabled: uniqueReferenceFileIds.length > 0,
      staleTime: 4 * 60 * 1000,
    },
  );
  if (uniqueReferenceFileIds.length === 0) {
    return null;
  }
  const cards = Array.isArray(cardsQuery.data?.cards) ? cardsQuery.data.cards : [];
  return (
    <div style={{ display: "grid", gap: "0.42rem", minWidth: 0 }}>
      <div style={{ color: "var(--workspace-text-soft)", fontSize: "0.68rem", fontWeight: 760 }}>
        Reference images
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(7.5rem, 1fr))",
          gap: "0.42rem",
          minWidth: 0,
        }}
      >
        {uniqueReferenceFileIds.map((fileId) => {
          const card = cards.find((item) => readString(item.entity?.entityId) === fileId);
          const file = card ? firstThumbnailFile(card) : null;
          const title = readString(card?.title) || file?.fileName || fileId;
          const contentType = file?.contentType || "image/png";
          const size = file?.size ?? 0;
          return (
            <button
              key={fileId}
              type="button"
              onClick={() => {
                if (openEntityModal?.({ entityType: "center.file", entityId: fileId })) {
                  return;
                }
                openEntityModalUrl("center.file", fileId);
              }}
              style={{
                display: "grid",
                gap: "0.28rem",
                minWidth: 0,
                padding: "0.36rem",
                border: "1px solid rgba(148, 163, 184, 0.22)",
                borderRadius: "0.55rem",
                background: "rgba(15, 23, 42, 0.48)",
                color: "var(--workspace-text)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <span
                style={{
                  display: "block",
                  width: "100%",
                  aspectRatio: "1.35 / 1",
                  overflow: "hidden",
                  borderRadius: "0.42rem",
                  background: "rgba(2, 6, 23, 0.5)",
                }}
              >
                <WorkspaceFileTileVisual
                  fileId={fileId}
                  fileName={file?.fileName ?? title}
                  contentType={contentType}
                  size={size}
                  iconScale={1}
                  isAuthReady={session.isAuthReady}
                  isAuthenticated={session.isAuthenticated}
                  frame="bare"
                  mediaFit="cover"
                  previewVariant="medium"
                />
              </span>
              <span
                title={title}
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: "rgba(226, 232, 240, 0.88)",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                }}
              >
                {title}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WorkspaceImageGenerationMetadataSummary({ entry }: { entry: EntityMetadataEntry }) {
  const metadata = readImageGenerationMetadata(entry);
  if (!metadata) {
    return null;
  }
  const chips = [
    metadata.model ? { label: "Model", value: metadata.model } : null,
    metadata.imageSize ? { label: "Image size", value: metadata.imageSize } : null,
    metadata.quality ? { label: "Quality", value: metadata.quality } : null,
    metadata.provider ? { label: "Provider", value: metadata.provider } : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));
  return (
    <div style={{ display: "grid", gap: "0.55rem", minWidth: 0 }}>
      {chips.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.36rem" }}>
          {chips.map((chip) => (
            <span
              key={chip.label}
              title={`${chip.label}: ${chip.value}`}
              style={{
                display: "inline-flex",
                maxWidth: "100%",
                gap: "0.28rem",
                alignItems: "center",
                border: "1px solid rgba(148, 163, 184, 0.22)",
                borderRadius: "999px",
                padding: "0.18rem 0.44rem",
                background: "rgba(15, 23, 42, 0.46)",
                fontSize: "0.68rem",
                lineHeight: 1.25,
              }}
            >
              <span style={{ color: "var(--workspace-text-muted)", fontWeight: 760 }}>{chip.label}</span>
              <span style={{ color: "rgba(226, 232, 240, 0.92)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {chip.value}
              </span>
            </span>
          ))}
        </div>
      ) : null}
      <WorkspaceImageReferenceCards referenceFileIds={metadata.referenceFileIds} />
      {metadata.prompt ? (
        <p
          style={{
            margin: 0,
            color: "rgba(203, 213, 225, 0.88)",
            fontSize: "0.72rem",
            lineHeight: 1.45,
            maxHeight: "5.6rem",
            overflow: "auto",
          }}
        >
          {metadata.prompt}
        </p>
      ) : null}
      {metadata.generatedAt ? (
        <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.62rem" }}>
          Generated {formatDateTime(metadata.generatedAt)}
        </span>
      ) : null}
    </div>
  );
}

export function WorkspaceEntityMetadataTable({
  metadata,
  compact = false,
  limit = compact ? 2 : 6,
}: WorkspaceEntityMetadataTableProps) {
  const entries = normalizeCenterEntityMetadataEntries(metadata)
    .filter((entry) => !entry.hidden)
    .slice(0, limit);
  if (entries.length === 0) {
    return null;
  }
  return (
    <dl style={tableStyle}>
      {entries.map((entry) => {
        const value = formatMetadataValue(entry.value, entry);
        const provenance = metadataProvenance(entry);
        if (!value) {
          return null;
        }
        return (
          <div
            key={entry.key}
            style={{
              display: "grid",
              gridTemplateColumns: compact ? "5.8rem minmax(0, 1fr)" : "7.2rem minmax(0, 1fr)",
              gap: compact ? "0.42rem" : "0.62rem",
              minWidth: 0,
              alignItems: "start",
              padding: compact ? "0.18rem 0" : "0.28rem 0",
              borderTop: "1px solid rgba(148, 163, 184, 0.13)",
            }}
          >
            <dt
              title={entry.label}
              style={{
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                color: "var(--workspace-text-soft)",
                fontSize: compact ? "0.62rem" : "0.68rem",
                fontWeight: 760,
                lineHeight: 1.35,
              }}
            >
              {entry.label}
            </dt>
            <dd
              style={{
                minWidth: 0,
                margin: 0,
                color: "rgba(226, 232, 240, 0.84)",
                fontSize: compact ? "0.66rem" : "0.72rem",
                lineHeight: 1.45,
                overflowWrap: "anywhere",
              }}
            >
              {entry.key === CENTER_IMAGE_GENERATION_ENTITY_METADATA_KEY && !compact ? (
                <WorkspaceImageGenerationMetadataSummary entry={entry} />
              ) : (
                <span
                  title={value}
                  style={
                    entry.valueKind === "long-text"
                      ? {
                          display: "-webkit-box",
                          WebkitBoxOrient: "vertical",
                          WebkitLineClamp: compact ? 2 : 3,
                          overflow: "hidden",
                        }
                      : undefined
                  }
                >
                  {value}
                </span>
              )}
              {provenance && !compact ? (
                <span
                  style={{
                    display: "block",
                    marginTop: "0.14rem",
                    color: "var(--workspace-text-muted)",
                    fontSize: "0.62rem",
                    lineHeight: 1.3,
                  }}
                >
                  {provenance}
                </span>
              ) : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
