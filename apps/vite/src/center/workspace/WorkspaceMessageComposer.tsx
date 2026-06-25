import { runAction } from "@center/center/action-client";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  createPlainTextProseMirrorStarterKitExtension,
  createProseMirrorMarkdownHighlightExtension,
  plainTextToProseMirrorHtml,
  useProseMirrorEditor,
} from "@center/prosemirror";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useId,
  type DragEvent,
  type FormEvent,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { FiSettings, FiX } from "react-icons/fi";

import {
  DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  WORKSPACE_AGENT_COMPOSER_MODELS,
} from "./WorkspaceAgentModels.js";
import "./WorkspaceAgentChatPanel.css";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import {
  WORKSPACE_ENTITY_DRAG_MIME,
  getActiveWorkspaceEntityDragData,
  readWorkspaceEntityDragData,
  type WorkspaceEntityDragData,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import {
  WorkspaceEntityReferenceMark,
  WorkspaceEntityReferenceMenu,
  insertWorkspaceEntityReferenceInEditor,
  readWorkspaceEntityMentionMatch,
  useWorkspaceEntityReferenceHighlight,
  useWorkspaceEntityReferenceMenuState,
  useWorkspaceEntityReferenceStyles,
  type WorkspaceEntityMentionMatch,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityReferences.js";
import {
  getWorkspaceEditorCursorOverlayPosition,
  type WorkspaceEditorOverlayPosition,
} from "./WorkspaceEditorOverlays.js";
import { useWorkspaceActiveModalId } from "./WorkspaceModalState.js";
import { WorkspaceTabButtonGroup } from "./WorkspaceTabButtonGroup.js";
import { CenterSelect } from "./WorkspaceUiPrimitives.js";
import { useCenterSession } from "./CenterSessionContext.js";
import {
  dataTransferHasDraggedWorkspaceAssetData,
  dataTransferHasDraggedWorkspaceFileIds,
  parseDraggedWorkspaceAssetDataFromDataTransfer,
  parseDraggedWorkspaceFileIdsFromDataTransfer,
} from "./workspaceFileDragData.js";
import {
  completeWorkspaceSlashCommandInEditor,
  completedWorkspaceSlashCommandMatchKey,
  filterWorkspaceSlashCommands,
  readWorkspaceSlashCommandMatchFromState,
  useDismissWorkspaceSlashCommandMenu,
  useWorkspaceSlashCommandHighlight,
  useWorkspaceSlashCommands,
  workspaceSlashCommandMatchKey,
  WorkspaceSlashCommandMenu,
  type WorkspaceSlashCommandEntry,
  type WorkspaceSlashCommandMatch,
} from "./WorkspaceSlashCommands.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { clearWorkspaceEditorUndoScopes, useWorkspaceEditorUndoScope } from "./WorkspaceUndoContext.js";

export type WorkspaceComposerFileAttachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded: boolean;
  author: string;
  updatedAt?: string;
  kind?: "file";
};

export type WorkspaceComposerSlashCommandAttachment = {
  id: string;
  kind: "slash-command";
  command: WorkspaceSlashCommandEntry;
  content: string;
  addedAt: string;
};

export type WorkspaceComposerEntityTransform = {
  includeText: boolean;
  includeFiles: boolean;
  fileLimit: number;
  mode: "auto" | "text" | "files" | "reference";
};

type WorkspaceComposerEntityCard = {
  rendererId?: string;
  title?: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

export type WorkspaceComposerEntityAttachment = {
  id: string;
  kind: "entity";
  entity: WorkspaceEntityReference;
  addedAt: string;
  transform?: WorkspaceComposerEntityTransform;
  card?: WorkspaceComposerEntityCard;
};

export type WorkspaceComposerAttachment =
  | WorkspaceComposerFileAttachment
  | WorkspaceComposerSlashCommandAttachment
  | WorkspaceComposerEntityAttachment;

export type WorkspaceComposerUploadQueueItem = {
  id: string;
  fileName: string;
  progress: number | null;
  status: "uploading" | "done" | "error";
  errorMessage?: string;
};

export type WorkspaceComposerContextUsage = {
  usedTokens?: number | null | undefined;
  totalTokens?: number | null | undefined;
  percent?: number | null | undefined;
};

type WorkspaceMessageComposerProps = {
  value: string;
  model?: string;
  contextUsage?: WorkspaceComposerContextUsage | null;
  attachments?: WorkspaceComposerAttachment[];
  uploadQueue?: WorkspaceComposerUploadQueueItem[];
  mode?: "assistant" | "human";
  placeholder?: string;
  isStreaming?: boolean;
  isSubmitting?: boolean;
  isUploadingAttachments?: boolean;
  errorText?: string | null;
  settingsLabel?: string;
  composerFocusKey?: string | null;
  focusInsideModal?: boolean;
  clearOnSubmit?: boolean;
  submitAriaLabel?: string;
  enableEntityMentions?: boolean;
  enableSlashCommands?: boolean;
  onChange: (value: string) => void;
  onModelChange?: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop?: () => void;
  onCycleModel?: () => void;
  onOpenSettings?: () => void;
  onAddAttachment?: (attachment: WorkspaceComposerAttachment) => void;
  onUpdateAttachment?: (attachment: WorkspaceComposerAttachment) => void;
  onRemoveAttachment?: (attachmentId: string) => void;
  onAttachmentFiles?: (files: File[]) => void;
  onAttachmentFileIds?: (fileIds: string[]) => void;
  onEntityReferenceSelect?: (entity: WorkspaceEntityReference) => void;
};

type WorkspaceMessageComposerKeyDownEvent = {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  defaultPrevented: boolean;
  preventDefault: () => void;
};

function readWorkspaceComposerSubmitValue(
  editorText: string | undefined,
  value: string,
  visibleEditorText?: string,
): string {
  if (editorText != null && editorText.trim() !== "") {
    return editorText;
  }
  if (visibleEditorText != null && visibleEditorText.trim() !== "") {
    return visibleEditorText;
  }
  return value;
}

type WorkspaceMessageComposerEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: WorkspaceEditorOverlayPosition;
};

type WorkspaceMessageComposerSlashCommandState = {
  match: WorkspaceSlashCommandMatch;
  position: WorkspaceEditorOverlayPosition;
};

function fileBaseName(fileName: string): string {
  const normalized = fileName.trim().replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
}

export function formatWorkspaceComposerAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${Math.max(0, Math.round(bytes || 0))} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatWorkspaceComposerTokenCount(value: number): string {
  return Math.max(0, Math.trunc(value)).toLocaleString();
}

function workspaceComposerContextWindowForModel(model: string): number | null {
  return WORKSPACE_AGENT_COMPOSER_MODELS.find((option) => option.value === model)?.contextWindowTokens ?? null;
}

function normalizeWorkspaceComposerContextUsage(
  model: string,
  usage: WorkspaceComposerContextUsage | null | undefined,
): { usedTokens: number; totalTokens: number; percent: number } | null {
  const total =
    typeof usage?.totalTokens === "number" && Number.isFinite(usage.totalTokens) && usage.totalTokens > 0
      ? Math.trunc(usage.totalTokens)
      : workspaceComposerContextWindowForModel(model);
  if (!total || total <= 0) {
    return null;
  }
  const used =
    typeof usage?.usedTokens === "number" && Number.isFinite(usage.usedTokens)
      ? Math.max(0, Math.trunc(usage.usedTokens))
      : 0;
  const percent =
    typeof usage?.percent === "number" && Number.isFinite(usage.percent)
      ? Math.max(0, Math.min(100, usage.percent))
      : Math.max(0, Math.min(100, (used / total) * 100));
  return { usedTokens: used, totalTokens: total, percent };
}

function WorkspaceComposerContextUsageCircle({
  model,
  usage,
}: {
  model: string;
  usage?: WorkspaceComposerContextUsage | null;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const normalized = normalizeWorkspaceComposerContextUsage(model, usage);
  if (!normalized) {
    return null;
  }
  const displayPercent = Math.round(normalized.percent);
  const usedTokenText = formatWorkspaceComposerTokenCount(normalized.usedTokens);
  const totalTokenText = formatWorkspaceComposerTokenCount(normalized.totalTokens);
  const tooltip = `${usedTokenText} / ${totalTokenText} tokens used (${displayPercent}%)`;
  const progress = Math.max(0, Math.min(100, normalized.percent));
  const trackColor = "rgba(148, 163, 184, 0.22)";
  const fillColor =
    progress >= 65
      ? "var(--center-brand-gold-bright)"
      : "var(--workspace-accent-cyan)";
  const radius = 7.25;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress / 100);
  return (
    <span
      aria-label={tooltip}
      tabIndex={0}
      onMouseEnter={() => setPopoverOpen(true)}
      onMouseLeave={() => setPopoverOpen(false)}
      onFocus={() => setPopoverOpen(true)}
      onBlur={() => setPopoverOpen(false)}
      style={{
        display: "inline-grid",
        width: "1.35rem",
        height: "1.35rem",
        flexShrink: 0,
        placeItems: "center",
        position: "relative",
        outline: "none",
      }}
    >
      <svg width="19" height="19" viewBox="0 0 19 19" aria-hidden="true">
        <circle
          cx="9.5"
          cy="9.5"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth="2"
        />
        <circle
          cx="9.5"
          cy="9.5"
          r={radius}
          fill="none"
          stroke={fillColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeOffset}
          transform="rotate(-90 9.5 9.5)"
        />
      </svg>
      {popoverOpen ? (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            right: 0,
            bottom: "calc(100% + 0.42rem)",
            zIndex: 50,
            display: "grid",
            gap: "0.12rem",
            minWidth: "9.5rem",
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.42rem",
            background: "var(--workspace-panel)",
            boxShadow: "0 14px 34px -24px rgba(0, 0, 0, 0.7)",
            color: "var(--workspace-text)",
            padding: "0.42rem 0.5rem",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              color: "var(--workspace-text)",
              fontSize: "0.68rem",
              fontWeight: 800,
              lineHeight: 1.2,
            }}
          >
            {displayPercent}% used
          </span>
          <span
            style={{
              color: "var(--workspace-text-muted)",
              fontSize: "0.62rem",
              fontWeight: 650,
              lineHeight: 1.3,
              whiteSpace: "nowrap",
            }}
          >
            {usedTokenText} / {totalTokenText} tokens
          </span>
        </span>
      ) : null}
    </span>
  );
}

export function isWorkspaceComposerSlashCommandAttachment(
  attachment: WorkspaceComposerAttachment,
): attachment is WorkspaceComposerSlashCommandAttachment {
  return attachment.kind === "slash-command";
}

export function isWorkspaceComposerEntityAttachment(
  attachment: WorkspaceComposerAttachment,
): attachment is WorkspaceComposerEntityAttachment {
  return attachment.kind === "entity";
}

export function isWorkspaceComposerFileAttachment(
  attachment: WorkspaceComposerAttachment,
): attachment is WorkspaceComposerFileAttachment {
  return !isWorkspaceComposerSlashCommandAttachment(attachment) && !isWorkspaceComposerEntityAttachment(attachment);
}

function workspaceComposerAttachmentIdForEntity(entity: WorkspaceEntityReference): string {
  return `entity:${entity.entityType}:${entity.entityId}`;
}

function workspaceComposerEntityKindForType(entityType: string): WorkspaceEntityReference["kind"] {
  if (entityType === "center.file") {
    return "file";
  }
  if (entityType === "center.asset") {
    return "asset";
  }
  if (entityType === "center.chat") {
    return "chat";
  }
  if (entityType === "center.document") {
    return "document";
  }
  if (entityType === "center.canvas") {
    return "canvas";
  }
  if (entityType === "center.query") {
    return "query";
  }
  if (entityType === "center.query-result") {
    return "query-result";
  }
  if (entityType === "center.widget") {
    return "widget";
  }
  return "workspace";
}

function workspaceComposerEntityReferenceFromDrag(
  drag: WorkspaceEntityDragData,
): WorkspaceEntityReference {
  const label = drag.label?.trim() || drag.text?.trim() || drag.entity.entityId;
  return {
    id: `${drag.entity.entityType}:${drag.entity.entityId}`,
    entityType: drag.entity.entityType,
    entityId: drag.entity.entityId,
    kind: workspaceComposerEntityKindForType(drag.entity.entityType),
    handle: `${drag.entity.entityType}:${drag.entity.entityId}`,
    title: label,
    path: drag.path,
    text: drag.text,
    metadata: {
      ...(drag.entity.revisionId ? { revisionId: drag.entity.revisionId } : {}),
      ...(drag.source ? { dragSource: drag.source } : {}),
    },
  };
}

export function defaultWorkspaceComposerEntityTransform(
  entity: WorkspaceEntityReference,
): WorkspaceComposerEntityTransform {
  if (entity.entityType === "center.asset" || entity.kind === "asset") {
    return { includeText: false, includeFiles: true, fileLimit: 8, mode: "files" };
  }
  if (entity.entityType === "center.file" || entity.kind === "file") {
    return { includeText: false, includeFiles: true, fileLimit: 1, mode: "files" };
  }
  return { includeText: true, includeFiles: false, fileLimit: 0, mode: "text" };
}

export type WorkspaceComposerEntityPreviewFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
};

const WORKSPACE_COMPOSER_ENTITY_TRANSFORM_TABS = [
  { id: "files", label: "Images" },
  { id: "text", label: "Text" },
  { id: "reference", label: "Images + text" },
] satisfies Array<{ id: WorkspaceComposerEntityTransform["mode"]; label: string }>;

function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean)
    : [];
}

function readWorkspaceComposerEntityPreviewFiles(value: unknown): WorkspaceComposerEntityPreviewFile[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry): WorkspaceComposerEntityPreviewFile[] => {
    const record = readRecord(entry);
    if (!record) {
      return [];
    }
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const fileName = typeof record.fileName === "string" ? record.fileName : "";
    const contentType = typeof record.contentType === "string" ? record.contentType : "";
    const size = typeof record.size === "number" && Number.isFinite(record.size) ? record.size : 0;
    return id && fileName ? [{ id, fileName, contentType, size }] : [];
  });
}

function currentWorkspaceComposerEntityTransformMode(
  transform: WorkspaceComposerEntityTransform,
): "reference" | "text" | "files" {
  if (transform.includeText && !transform.includeFiles) {
    return "text";
  }
  if (!transform.includeText && transform.includeFiles) {
    return "files";
  }
  return "reference";
}

function workspaceComposerEntityModePatch(
  attachment: WorkspaceComposerEntityAttachment,
  mode: "reference" | "text" | "files",
): WorkspaceComposerEntityTransform {
  const current = attachment.transform ?? defaultWorkspaceComposerEntityTransform(attachment.entity);
  const defaults = defaultWorkspaceComposerEntityTransform(attachment.entity);
  if (mode === "text") {
    return { ...current, mode, includeText: true, includeFiles: false, fileLimit: 0 };
  }
  if (mode === "files") {
    return { ...current, mode, includeText: false, includeFiles: true, fileLimit: Math.max(1, defaults.fileLimit || 8) };
  }
  return { ...current, mode, includeText: true, includeFiles: true, fileLimit: Math.max(1, defaults.fileLimit || 8) };
}

export function workspaceComposerEntityAttachmentFiles(
  attachment: WorkspaceComposerEntityAttachment,
  transform: WorkspaceComposerEntityTransform,
): WorkspaceComposerEntityPreviewFile[] {
  if (!transform.includeFiles || transform.fileLimit <= 0) {
    return [];
  }
  const data = attachment.card?.data ?? {};
  const thumbnailFiles = readWorkspaceComposerEntityPreviewFiles(data.thumbnailFiles);
  const thumbnailById = new Map(thumbnailFiles.map((file) => [file.id, file]));
  const entityType = attachment.entity.entityType;
  const limit = Math.max(0, Math.min(24, transform.fileLimit));

  if (entityType === "center.asset" || attachment.entity.kind === "asset") {
    const referenceImageFileIds = readStringArray(data.referenceImageFileIds);
    const imageFileIds = readStringArray(data.imageFileIds);
    const selectedIds = (referenceImageFileIds.length > 0 ? referenceImageFileIds : imageFileIds.slice(0, 4)).slice(0, limit);
    return selectedIds.map((id) => thumbnailById.get(id) ?? { id, fileName: id, contentType: "image/*", size: 0 });
  }

  if (entityType === "center.file" || attachment.entity.kind === "file") {
    const dataFileName = typeof data.fileName === "string" ? data.fileName : attachment.card?.title ?? attachment.entity.title ?? attachment.entity.entityId;
    const dataContentType = typeof data.contentType === "string" ? data.contentType : attachment.card?.subtitle ?? "";
    const dataSize = typeof data.size === "number" && Number.isFinite(data.size) ? data.size : 0;
    return [
      thumbnailFiles[0] ?? {
        id: attachment.entity.entityId,
        fileName: dataFileName,
        contentType: dataContentType,
        size: dataSize,
      },
    ].slice(0, limit);
  }

  return thumbnailFiles.slice(0, limit);
}

function workspaceComposerEntityAttachmentPromptText(
  attachment: WorkspaceComposerEntityAttachment,
  transform: WorkspaceComposerEntityTransform,
  files: WorkspaceComposerEntityPreviewFile[],
): string {
  if (!transform.includeText) {
    return "";
  }
  const data = attachment.card?.data ?? {};
  const entityType = attachment.entity.entityType;
  if (entityType === "center.asset" || attachment.entity.kind === "asset") {
    const name = attachment.card?.title?.trim() || attachment.entity.title?.trim() || attachment.entity.entityId;
    const kind = typeof data.kind === "string" && data.kind.trim() ? data.kind.trim() : attachment.entity.kind || "asset";
    const description =
      typeof data.description === "string"
        ? data.description.trim()
        : attachment.card?.body?.trim() || attachment.entity.text?.trim() || "";
    const lines = [
      `- Asset ${name} (${kind}, id: ${attachment.entity.entityId})`,
      description ? `  Description: ${description}` : "",
      transform.includeFiles && files.length > 0
        ? `  Reference image file ids: ${files.map((file) => file.id).join(", ")}`
        : "",
    ].filter((line) => line.trim() !== "");
    return ["Attached workspace entities:", lines.join("\n")].join("\n");
  }
  return [
    "Attached workspace entities:",
    `- ${entityType}:${attachment.entity.entityId}${attachment.entity.metadata?.revisionId ? ` revision ${attachment.entity.metadata.revisionId}` : ""}`,
  ].join("\n");
}

function readWorkspaceComposerEntityCard(value: unknown): WorkspaceComposerEntityCard | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  return {
    rendererId: typeof record.rendererId === "string" ? record.rendererId : undefined,
    title: typeof record.title === "string" ? record.title : undefined,
    subtitle: typeof record.subtitle === "string" ? record.subtitle : undefined,
    body: typeof record.body === "string" ? record.body : undefined,
    status: typeof record.status === "string" ? record.status : undefined,
    path: typeof record.path === "string" ? record.path : undefined,
    data: record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : undefined,
  };
}

function readWorkspaceComposerEditorText(editor: {
  getText: (options?: { blockSeparator?: string }) => string;
  view?: { dom?: HTMLElement | null } | null;
}): string {
  try {
    return editor.getText({ blockSeparator: "\n" });
  } catch (error) {
    if (
      error instanceof TypeError &&
      /reading 'nodes'|reading "nodes"/.test(error.message)
    ) {
      try {
        return editor.view?.dom?.textContent ?? "";
      } catch {
        return "";
      }
    }
    throw error;
  }
}

function workspaceComposerPlainTextToHtml(value: string): string {
  return plainTextToProseMirrorHtml(value.replace(/\r\n?/g, "\n"));
}

function SendGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8.5 13.5 2 11 14 7.7 9.5 2 8.5Z" fill="currentColor" />
      <path d="M7.7 9.5 13.5 2 6.1 8.6" stroke="rgba(3,19,25,0.55)" strokeWidth="1" />
    </svg>
  );
}

function StopGlyph() {
  return (
    <span
      aria-hidden="true"
      style={{
        width: "0.58rem",
        height: "0.58rem",
        borderRadius: "0.14rem",
        background: "currentColor",
      }}
    />
  );
}

export function WorkspaceMessageComposer({
  value,
  model = DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  contextUsage = null,
  attachments = [],
  uploadQueue = [],
  mode = "assistant",
  placeholder = "Message this agent...",
  isStreaming = false,
  isSubmitting = false,
  isUploadingAttachments = false,
  errorText = null,
  onChange,
  onModelChange = () => {},
  onSubmit,
  onStop = () => {},
  onCycleModel = () => {},
  onOpenSettings = () => {},
  settingsLabel = "Agent settings",
  onAddAttachment = () => {},
  onUpdateAttachment = () => {},
  onRemoveAttachment = () => {},
  onAttachmentFiles = () => {},
  onAttachmentFileIds = () => {},
  composerFocusKey,
  focusInsideModal = false,
  clearOnSubmit = true,
  submitAriaLabel,
  enableEntityMentions = true,
  enableSlashCommands = true,
  onEntityReferenceSelect = () => {},
}: WorkspaceMessageComposerProps) {
  const session = useCenterSession();
  const workspaceActiveModalId = useWorkspaceActiveModalId();
  const showAssistantControls = mode === "assistant";
  const showAttachmentControls = mode === "assistant";
  const showAttachmentTray = attachments.length > 0 || uploadQueue.length > 0;
  const {
    commands: slashCommands,
    loaded: slashCommandsLoaded,
  } = useWorkspaceSlashCommands(enableSlashCommands);
  const [selectedSlashCommandIndex, setSelectedSlashCommandIndex] = useState(0);
  const [isInjectingSlashCommand, setIsInjectingSlashCommand] = useState(false);
  const [dismissedSlashCommandKey, setDismissedSlashCommandKey] = useState<string | null>(null);
  const [slashCommandState, setSlashCommandState] =
    useState<WorkspaceMessageComposerSlashCommandState | null>(null);
  const [entityMentionState, setEntityMentionState] =
    useState<WorkspaceMessageComposerEntityMentionState | null>(null);
  const [visibleEntityReferences, setVisibleEntityReferences] = useState<WorkspaceEntityReference[]>([]);
  const [inspectedAttachmentId, setInspectedAttachmentId] = useState<string | null>(null);
  const [composerDropLabel, setComposerDropLabel] = useState<string | null>(null);
  const [editorResetEpoch, setEditorResetEpoch] = useState(0);
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const composerDragDepthRef = useRef(0);
  const modelSelectAnchorRef = useRef<HTMLDivElement>(null);
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(
    entityMentionState?.match.query ?? null,
  );
  const canSubmit =
    (value.trim() !== "" || attachments.length > 0) &&
    !isSubmitting &&
    !isStreaming &&
    !isUploadingAttachments;
  const currentSlashCommandKey = slashCommandState
    ? workspaceSlashCommandMatchKey(slashCommandState.match)
    : null;
  const slashCommandHighlight = useWorkspaceSlashCommandHighlight(slashCommands);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  useWorkspaceEntityReferenceStyles();
  const visibleSlashCommands = useMemo(() => {
    return filterWorkspaceSlashCommands(slashCommands, slashCommandState?.match ?? null, 8);
  }, [slashCommandState?.match, slashCommands]);
  const showSlashMenu =
    slashCommandState != null &&
    slashCommandsLoaded &&
    !isStreaming &&
    !isSubmitting &&
    visibleSlashCommands.length > 0;
  const slashMenuPortalPosition = useMemo(() => {
    if (!focusInsideModal || !showSlashMenu || !slashCommandState || typeof document === "undefined") {
      return null;
    }
    const frame = editorFrameRef.current;
    if (!frame) {
      return null;
    }
    const rect = frame.getBoundingClientRect();
    return {
      left: rect.left + slashCommandState.position.left,
      top: rect.top + slashCommandState.position.top,
    };
  }, [focusInsideModal, showSlashMenu, slashCommandState]);
  const inspectedEntityAttachment = useMemo(
    () =>
      attachments.find(
        (attachment): attachment is WorkspaceComposerEntityAttachment =>
          attachment.id === inspectedAttachmentId && isWorkspaceComposerEntityAttachment(attachment),
      ) ?? null,
    [attachments, inspectedAttachmentId],
  );
  const dismissSlashMenu = useCallback(() => {
    if (slashCommandState) {
      setDismissedSlashCommandKey(workspaceSlashCommandMatchKey(slashCommandState.match));
    }
    setSlashCommandState(null);
  }, [slashCommandState]);
  useDismissWorkspaceSlashCommandMenu({
    open: showSlashMenu,
    menuRef: slashMenuRef,
    onDismiss: dismissSlashMenu,
  });

  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor(
    {
      extensions: [
        createPlainTextProseMirrorStarterKitExtension(),
        markdownHighlight,
        WorkspaceEntityReferenceMark,
        entityReferenceHighlight.extension,
        slashCommandHighlight.extension,
      ],
      content: workspaceComposerPlainTextToHtml(value),
      editable: true,
      editorProps: {
        attributes: {
          class: "center-workspace-chat-composer-prosemirror ProseMirror",
          "aria-label": placeholder,
        },
      },
      onUpdate: ({ editor: currentEditor }) => {
        onChange(readWorkspaceComposerEditorText(currentEditor));
      },
    },
    [editorResetEpoch],
  );
  const readEditorDom = useCallback((): HTMLElement | null => {
    if (!editor) {
      return null;
    }
    try {
      return editor.view.dom;
    } catch {
      return null;
    }
  }, [editor]);
  const undoScopeId = useId();
  useWorkspaceEditorUndoScope({
    id: `workspace.message-composer.${undoScopeId}`,
    label: "message",
    editor,
    readOnly: false,
    priority: 140,
  });

  useEffect(() => {
    slashCommandHighlight.refresh(editor);
  }, [editor, slashCommandHighlight, slashCommands]);

  const refreshAutocompleteMenus = useCallback(() => {
    if (!editor || !editorFrameRef.current) {
      setSlashCommandState(null);
      setEntityMentionState(null);
      return;
    }

    if (enableEntityMentions) {
      const entityMatch = readWorkspaceEntityMentionMatch(editor);
      const entityPosition = entityMatch
        ? getWorkspaceEditorCursorOverlayPosition(editor, editorFrameRef.current, entityMenuRef.current)
        : null;
      setEntityMentionState(
        entityMatch && entityPosition ? { match: entityMatch, position: entityPosition } : null,
      );
    } else {
      setEntityMentionState(null);
    }

    if (!enableSlashCommands) {
      setSlashCommandState(null);
      return;
    }

    const slashMatch = readWorkspaceSlashCommandMatchFromState(editor.state);
    if (!slashMatch) {
      setDismissedSlashCommandKey(null);
      setSlashCommandState(null);
      return;
    }
    const slashMatchKey = workspaceSlashCommandMatchKey(slashMatch);
    if (slashMatchKey === dismissedSlashCommandKey) {
      setSlashCommandState(null);
      return;
    }
    if (filterWorkspaceSlashCommands(slashCommands, slashMatch, 8).length === 0) {
      setSlashCommandState(null);
      return;
    }
    const slashPosition = getWorkspaceEditorCursorOverlayPosition(
      editor,
      editorFrameRef.current,
      slashMenuRef.current,
    );
    setSlashCommandState(
      slashPosition ? { match: slashMatch, position: slashPosition } : null,
    );
  }, [
    dismissedSlashCommandKey,
    editor,
    enableEntityMentions,
    enableSlashCommands,
    slashCommands,
  ]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const refresh = () => refreshAutocompleteMenus();
    editor.on("update", refresh);
    editor.on("selectionUpdate", refresh);
    editor.on("focus", refresh);
    editor.on("blur", refresh);
    window.addEventListener("resize", refresh);
    refresh();
    return () => {
      editor.off("update", refresh);
      editor.off("selectionUpdate", refresh);
      editor.off("focus", refresh);
      editor.off("blur", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [editor, refreshAutocompleteMenus]);

  useEffect(() => {
    if (!entityMentionState && !showSlashMenu) {
      return;
    }
    const frame = requestAnimationFrame(refreshAutocompleteMenus);
    return () => cancelAnimationFrame(frame);
  }, [
    entityMentionState?.match.query,
    refreshAutocompleteMenus,
    showSlashMenu,
    visibleEntityReferences.length,
    visibleSlashCommands.length,
  ]);

  const addEntityAttachment = useCallback(
    (entity: WorkspaceEntityReference) => {
      const attachmentId = workspaceComposerAttachmentIdForEntity(entity);
      onAddAttachment({
        id: attachmentId,
        kind: "entity",
        entity,
        transform: defaultWorkspaceComposerEntityTransform(entity),
        addedAt: new Date().toISOString(),
      });
      setInspectedAttachmentId(attachmentId);
      void (async () => {
        try {
          const response = (await runAction({
            action: "center.workspace.entityReferences.renderCards",
            opts: {
              entities: [{ entityType: entity.entityType, entityId: entity.entityId }],
            },
          })) as { cards?: unknown[] };
          const card = readWorkspaceComposerEntityCard(response.cards?.[0]);
          if (!card) {
            return;
          }
          onUpdateAttachment({
            id: attachmentId,
            kind: "entity",
            entity,
            transform: defaultWorkspaceComposerEntityTransform(entity),
            card,
            addedAt: new Date().toISOString(),
          });
        } catch {
          // Keep the lightweight mention attachment if rich card rendering is unavailable.
        }
      })();
      onEntityReferenceSelect(entity);
    },
    [onAddAttachment, onEntityReferenceSelect, onUpdateAttachment],
  );

  const selectEntityReference = useCallback(
    (entity: WorkspaceEntityReference) => {
      if (!editor || !entityMentionState) {
        return;
      }
      insertWorkspaceEntityReferenceInEditor({
        editor,
        match: entityMentionState.match,
        entity,
      });
      addEntityAttachment(entity);
      setEntityMentionState(null);
    },
    [addEntityAttachment, editor, entityMentionState],
  );

  const handleEditorKeyDownCapture = (event: WorkspaceMessageComposerKeyDownEvent) => {
    if (event.defaultPrevented) {
      return;
    }
    const isModelCycleShortcut =
      (event.metaKey || event.ctrlKey) &&
      (event.code === "Slash" || event.key === "/" || event.key === "?");
    if (showAssistantControls && isModelCycleShortcut) {
      event.preventDefault();
      onCycleModel();
      return;
    }
    if (isStreaming && event.ctrlKey && event.key.toLowerCase() === "c") {
      event.preventDefault();
      onStop();
      return;
    }
    if (entityMentionState) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) =>
          visibleEntityReferences.length > 0
            ? (index + 1) % visibleEntityReferences.length
            : index + 1,
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) =>
          visibleEntityReferences.length > 0
            ? (index - 1 + visibleEntityReferences.length) % visibleEntityReferences.length
            : Math.max(0, index - 1),
        );
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setEntityMentionState(null);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        const selected =
          visibleEntityReferences[entityMentionMenu.selectedIndex] ?? visibleEntityReferences[0];
        if (selected) {
          event.preventDefault();
          selectEntityReference(selected);
          return;
        }
      }
    }
    if (showSlashMenu) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedSlashCommandIndex((index) => (index + 1) % visibleSlashCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedSlashCommandIndex(
          (index) => (index - 1 + visibleSlashCommands.length) % visibleSlashCommands.length,
        );
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        if (currentSlashCommandKey) {
          setDismissedSlashCommandKey(currentSlashCommandKey);
        }
        setSlashCommandState(null);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        const command = visibleSlashCommands[selectedSlashCommandIndex] ?? visibleSlashCommands[0];
        if (command) {
          void injectSlashCommand(command);
        }
        return;
      }
    }
    const currentEditorText = readWorkspaceComposerSubmitValue(
      editor?.getText({ blockSeparator: "\n" }),
      value,
      readEditorDom()?.innerText,
    );
    const canSubmitCurrent =
      (currentEditorText.trim() !== "" || attachments.length > 0) &&
      !isSubmitting &&
      !isStreaming &&
      !isUploadingAttachments;
    if (event.key === "Enter" && !event.shiftKey && ((event.metaKey || event.ctrlKey) || canSubmitCurrent)) {
      event.preventDefault();
      submitComposer();
    }
  };

  useEffect(() => {
    let disposed = false;
    let frame: number | null = null;
    let removeListener: (() => void) | null = null;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      handleEditorKeyDownCapture(event);
    };
    const attach = () => {
      if (disposed || removeListener != null) {
        return;
      }
      const dom = readEditorDom();
      if (!dom) {
        frame = window.requestAnimationFrame(attach);
        return;
      }
      dom.addEventListener("keydown", onKeyDown, true);
      removeListener = () => dom.removeEventListener("keydown", onKeyDown, true);
    };
    attach();
    return () => {
      disposed = true;
      if (frame != null) {
        window.cancelAnimationFrame(frame);
      }
      removeListener?.();
    };
  }, [handleEditorKeyDownCapture, readEditorDom]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(true);
  }, [editor]);

  useEffect(() => {
    if (composerFocusKey === undefined || composerFocusKey === null || composerFocusKey === "") {
      return;
    }
    if (!editor || (!focusInsideModal && workspaceActiveModalId != null)) {
      return;
    }
    if (!editor.isEditable) {
      return;
    }
    if (!focusInsideModal && typeof document !== "undefined" && document.querySelector("dialog[open]")) {
      return;
    }
    const applyFocus = () => {
      const root = readEditorDom();
      if (!root?.isConnected) {
        return;
      }
      const active = document.activeElement;
      if (active && (active === root || root.contains(active))) {
        return;
      }
      if (active instanceof HTMLElement) {
        const tag = active.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
          return;
        }
        if (active.isContentEditable && !root.contains(active)) {
          return;
        }
      }
      editor.chain().focus().run();
    };
    let innerFrame: number | null = null;
    const frame = requestAnimationFrame(() => {
      if (!focusInsideModal) {
        queueMicrotask(applyFocus);
        return;
      }
      innerFrame = requestAnimationFrame(() => {
        queueMicrotask(applyFocus);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (innerFrame != null) {
        cancelAnimationFrame(innerFrame);
      }
    };
  }, [composerFocusKey, editor, focusInsideModal, readEditorDom, workspaceActiveModalId]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorText = readWorkspaceComposerEditorText(editor);
    if (editorText === value) {
      return;
    }
    editor.commands.setContent(workspaceComposerPlainTextToHtml(value), { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    setSelectedSlashCommandIndex(0);
  }, [slashCommandState?.match.query]);

  useEffect(() => {
    setDismissedSlashCommandKey((current) =>
      current != null && currentSlashCommandKey !== current ? null : current,
    );
  }, [currentSlashCommandKey]);

  async function injectSlashCommand(command: WorkspaceSlashCommandEntry) {
    const match = slashCommandState?.match;
    if (!editor || !match || isInjectingSlashCommand) {
      return;
    }
    setIsInjectingSlashCommand(true);
    try {
      const response = (await runAction({
        action: "center.workspace.slashCommands.get",
        opts: { id: command.id },
      })) as { command?: WorkspaceSlashCommandEntry; content?: string };
      const resolvedCommand = response.command ?? command;
      const content = typeof response.content === "string" ? response.content : "";
      const completed = completeWorkspaceSlashCommandInEditor({
        editor,
        match,
        command: resolvedCommand,
      });
      if (!completed) {
        return;
      }
      onAddAttachment({
        id: `slash-command:${resolvedCommand.id}`,
        kind: "slash-command",
        command: resolvedCommand,
        content,
        addedAt: new Date().toISOString(),
      });
      setDismissedSlashCommandKey(
        completedWorkspaceSlashCommandMatchKey({
          from: completed.from,
          command: resolvedCommand,
        }),
      );
      setSlashCommandState(null);
      requestAnimationFrame(() => {
        editor?.commands.focus();
      });
    } catch (error) {
      console.error("Unable to add slash command context.", error);
    } finally {
      setIsInjectingSlashCommand(false);
    }
  }

  function submitComposer() {
    const submittedValue = readWorkspaceComposerSubmitValue(
      editor?.getText({ blockSeparator: "\n" }),
      value,
      readEditorDom()?.innerText,
    );
    const hasSubmitValue = submittedValue.trim() !== "" || attachments.length > 0;
    if (!hasSubmitValue || isSubmitting || isStreaming || isUploadingAttachments) {
      return;
    }
    if (submittedValue !== value) {
      onChange(submittedValue);
    }
    if (clearOnSubmit) {
      editor?.commands.setContent("<p></p>", { emitUpdate: false });
      onChange("");
      clearWorkspaceEditorUndoScopes();
      setEditorResetEpoch((current) => current + 1);
    }
    onSubmit(submittedValue);
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isStreaming) {
      onStop();
      return;
    }
    submitComposer();
  };
  const canAttachByDrop = !isSubmitting && !isStreaming;
  const canAttachFilesByDrop = showAttachmentControls && canAttachByDrop;
  const canAttachEntitiesByDrop = enableEntityMentions && canAttachByDrop;
  const dropHasComposerAttachment = (dataTransfer: DataTransfer): boolean =>
    (canAttachFilesByDrop &&
      (dataTransfer.types.includes("Files") || dataTransferHasDraggedWorkspaceFileIds(dataTransfer))) ||
    (canAttachEntitiesByDrop &&
      (dataTransferHasDraggedWorkspaceAssetData(dataTransfer) ||
        dataTransfer.types.includes(WORKSPACE_ENTITY_DRAG_MIME) ||
        getActiveWorkspaceEntityDragData() != null));
  const composerDropTargetLabel = (dataTransfer: DataTransfer): string | null => {
    if (
      canAttachEntitiesByDrop &&
      (dataTransferHasDraggedWorkspaceAssetData(dataTransfer) ||
        dataTransfer.types.includes(WORKSPACE_ENTITY_DRAG_MIME) ||
        getActiveWorkspaceEntityDragData() != null)
    ) {
      return "Drop here to attach entity";
    }
    if (
      canAttachFilesByDrop &&
      (dataTransfer.types.includes("Files") || dataTransferHasDraggedWorkspaceFileIds(dataTransfer))
    ) {
      return "Drop here to attach file";
    }
    return null;
  };
  const attachDroppedComposerData = (event: DragEvent<HTMLFormElement>): boolean => {
    const asset = canAttachEntitiesByDrop
      ? parseDraggedWorkspaceAssetDataFromDataTransfer(event.dataTransfer)
      : null;
    if (asset) {
      addEntityAttachment({
        id: `center.asset:${asset.assetId}`,
        entityType: "center.asset",
        entityId: asset.assetId,
        kind: "asset",
        handle: `center.asset:${asset.assetId}`,
        title: asset.name,
        subtitle: asset.kind,
        text: asset.description,
        metadata: {
          kind: asset.kind,
          imageFileIds: asset.imageFileIds,
          referenceImageFileIds: asset.referenceImageFileIds ?? [],
        },
      });
      return true;
    }

    const draggedEntity = canAttachEntitiesByDrop
      ? readWorkspaceEntityDragData(event.dataTransfer) ?? getActiveWorkspaceEntityDragData()
      : null;
    if (draggedEntity) {
      addEntityAttachment(workspaceComposerEntityReferenceFromDrag(draggedEntity));
      return true;
    }

    const fileIds = canAttachFilesByDrop
      ? parseDraggedWorkspaceFileIdsFromDataTransfer(event.dataTransfer)
      : [];
    if (fileIds.length > 0) {
      onAttachmentFileIds(fileIds);
      return true;
    }

    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
      onAttachmentFiles(files);
      return true;
    }
    return false;
  };
  const resetComposerDropTarget = () => {
    composerDragDepthRef.current = 0;
    setComposerDropLabel(null);
  };
  const handleComposerDragEnterCapture = (event: DragEvent<HTMLFormElement>) => {
    const label = composerDropTargetLabel(event.dataTransfer);
    if (!label) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    composerDragDepthRef.current += 1;
    event.dataTransfer.dropEffect = "copy";
    setComposerDropLabel(label);
  };
  const handleComposerDragOverCapture = (event: DragEvent<HTMLFormElement>) => {
    const label = composerDropTargetLabel(event.dataTransfer);
    if (!label) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    setComposerDropLabel(label);
  };
  const handleComposerDragLeaveCapture = (event: DragEvent<HTMLFormElement>) => {
    if (!composerDropLabel) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    composerDragDepthRef.current = Math.max(0, composerDragDepthRef.current - 1);
    if (composerDragDepthRef.current === 0) {
      setComposerDropLabel(null);
    }
  };
  const handleComposerDropCapture = (event: DragEvent<HTMLFormElement>) => {
    if (!dropHasComposerAttachment(event.dataTransfer)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    resetComposerDropTarget();
    attachDroppedComposerData(event);
  };
  const inspectedEntityTransform =
    inspectedEntityAttachment?.transform ??
    (inspectedEntityAttachment
      ? defaultWorkspaceComposerEntityTransform(inspectedEntityAttachment.entity)
      : null);
  const inspectedEntityFiles =
    inspectedEntityAttachment && inspectedEntityTransform
      ? workspaceComposerEntityAttachmentFiles(inspectedEntityAttachment, inspectedEntityTransform)
      : [];
  const inspectedEntityPromptText =
    inspectedEntityAttachment && inspectedEntityTransform
      ? workspaceComposerEntityAttachmentPromptText(
          inspectedEntityAttachment,
          inspectedEntityTransform,
          inspectedEntityFiles,
        )
      : "";
  const inspectedEntityTransformMode = inspectedEntityTransform
    ? currentWorkspaceComposerEntityTransformMode(inspectedEntityTransform)
    : "reference";
  const attachmentFrameStyle = {
    position: "relative",
    flex: "0 0 calc((100% - 1.65rem) / 4)",
    minWidth: "min(100%, 9.5rem)",
    height: "9.2rem",
    borderRadius: "0.65rem",
  } satisfies CSSProperties;

  return (
    <>
      {showAttachmentTray ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.55rem",
            alignItems: "stretch",
            overflowX: "visible",
            padding: "0 0 0.55rem",
            minWidth: 0,
          }}
          aria-label="Message attachments"
        >
          {attachments.map((attachment) => {
            const isSlash = isWorkspaceComposerSlashCommandAttachment(attachment);
            const isEntity = isWorkspaceComposerEntityAttachment(attachment);
            const entityCard = isEntity ? attachment.card : undefined;
            const label = isSlash
              ? `/${attachment.command.command}`
              : isEntity
                ? entityCard?.title || attachment.entity.title || `@${attachment.entity.handle}`
                : fileBaseName(attachment.fileName);
            const subtitle = isSlash
              ? `${attachment.command.kind} · ${attachment.command.label || attachment.command.path}`
              : isEntity
                ? entityCard?.subtitle || `@${attachment.entity.handle}`
                : `${attachment.author} · ${formatWorkspaceComposerAttachmentSize(attachment.size)}`;
            const status = isEntity
              ? undefined
              : isSlash
                ? attachment.command.kind
                : formatWorkspaceComposerAttachmentSize(attachment.size);
            const fileAttachmentData =
              !isSlash && !isEntity
                ? {
                    fileName: attachment.fileName,
                    contentType: attachment.contentType,
                    size: attachment.size,
                    author: attachment.author,
                    ...(attachment.updatedAt ? { updatedAt: attachment.updatedAt } : {}),
                    ...(attachment.contentType.toLowerCase().startsWith("image/")
                      ? {
                          thumbnailFiles: [
                            {
                              id: attachment.id,
                              fileName: attachment.fileName,
                              contentType: attachment.contentType,
                              size: attachment.size,
                            },
                          ],
                        }
                      : {}),
                  }
                : undefined;
            const selected = attachment.id === inspectedAttachmentId;
            return (
              <div
                key={attachment.id}
                onClick={() =>
                  setInspectedAttachmentId((current) =>
                    isEntity ? (current === attachment.id ? null : attachment.id) : current,
                  )
                }
                role={isEntity ? "button" : undefined}
                tabIndex={isEntity ? 0 : undefined}
                onKeyDown={(event) => {
                  if (!isEntity || (event.key !== "Enter" && event.key !== " ")) {
                    return;
                  }
                  event.preventDefault();
                  setInspectedAttachmentId((current) => (current === attachment.id ? null : attachment.id));
                }}
                aria-pressed={isEntity ? selected : undefined}
                aria-label={isEntity ? `Inspect transform for ${label}` : undefined}
                style={{
                  ...attachmentFrameStyle,
                  cursor: isEntity ? "pointer" : "default",
                }}
              >
                <WorkspaceEntityCardWidget
                  entity={
                    isEntity
                      ? {
                          entityType: attachment.entity.entityType,
                          entityId: attachment.entity.entityId,
                        }
                      : isSlash
                        ? undefined
                        : { entityType: "center.file", entityId: attachment.id }
                  }
                  rendererId={
                    isSlash
                      ? `center.workspace.${attachment.command.kind}.attachment`
                      : isEntity
                        ? entityCard?.rendererId ?? "center.workspace.entity.attachment"
                        : "center.workspace.file.attachment"
                  }
                  title={label}
                  subtitle={subtitle}
                  body={isEntity ? entityCard?.body ?? attachment.entity.subtitle ?? attachment.entity.text ?? attachment.entity.path ?? "" : undefined}
                  status={status}
                  path={isEntity ? entityCard?.path ?? attachment.entity.path : undefined}
                  data={
                    isSlash
                      ? { path: attachment.command.path, contentLength: attachment.content.length }
                      : isEntity
                        ? entityCard?.data ?? {
                          kind: attachment.entity.kind,
                          handle: attachment.entity.handle,
                          ...(attachment.entity.metadata ? { entityMetadata: attachment.entity.metadata } : {}),
                        }
                        : fileAttachmentData
                  }
                  interactive={false}
                  actionDecorations={[
                    {
                      id: "remove",
                      ariaLabel: `Remove ${label}`,
                      title: "Remove attachment",
                      icon: <FiX size={13} aria-hidden />,
                      onClick: () => {
                        if (inspectedAttachmentId === attachment.id) {
                          setInspectedAttachmentId(null);
                        }
                        onRemoveAttachment(attachment.id);
                      },
                    },
                  ]}
                />
              </div>
            );
          })}
          {uploadQueue.map((item) => (
            <div
              key={item.id}
              style={{
                display: "grid",
                flex: "0 0 min(14rem, 68vw)",
                gap: "0.2rem",
                borderRadius: "0.5rem",
                border: "1px solid var(--workspace-border)",
                background: "var(--workspace-panel-quiet)",
                padding: "0.55rem 0.65rem",
              }}
            >
              <strong
                style={{
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: item.status === "error" ? "var(--workspace-accent-red)" : "var(--workspace-text)",
                  fontSize: "0.74rem",
                }}
              >
                {item.fileName}
              </strong>
              <span
                style={{
                  color:
                    item.status === "error"
                      ? "var(--workspace-accent-red)"
                      : "var(--workspace-text-muted)",
                  fontSize: "0.66rem",
                }}
              >
                {item.status === "uploading"
                  ? "Uploading..."
                  : item.status === "done"
                    ? "Uploaded"
                    : item.errorMessage ?? "Upload failed."}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {inspectedEntityAttachment ? (
        <div
          style={{
            display: "grid",
            gap: "0.65rem",
            marginBottom: "0.55rem",
            border: "1px solid rgba(34, 211, 238, 0.34)",
            borderRadius: "0.55rem",
            background: "color-mix(in oklab, var(--workspace-panel) 88%, black)",
            padding: "0.62rem 0.7rem 0.72rem",
          }}
        >
          <WorkspaceTabButtonGroup
            items={WORKSPACE_COMPOSER_ENTITY_TRANSFORM_TABS}
            value={inspectedEntityTransformMode}
            onChange={(modeOption) => {
              if (modeOption !== "reference" && modeOption !== "text" && modeOption !== "files") {
                return;
              }
              onUpdateAttachment({
                ...inspectedEntityAttachment,
                transform: workspaceComposerEntityModePatch(inspectedEntityAttachment, modeOption),
              });
            }}
            ariaLabel="Attachment content"
            size="compact"
            align="start"
            fullWidth={false}
            idPrefix={`composer-attachment-${inspectedEntityAttachment.id}`}
          />
          <div
            style={{
              display: "grid",
              gap: "0.6rem",
              maxHeight: "17rem",
              minHeight: 0,
              overflow: "auto",
              paddingRight: "0.1rem",
            }}
          >
            {inspectedEntityFiles.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(4.25rem, 1fr))",
                  gap: "0.42rem",
                  minWidth: 0,
                }}
              >
                {inspectedEntityFiles.map((file) => (
                  <div
                    key={file.id}
                    title={file.fileName}
                    style={{
                      display: "grid",
                      gap: "0.28rem",
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        aspectRatio: "1",
                        minWidth: 0,
                        overflow: "hidden",
                        border: "1px solid rgba(148, 163, 184, 0.2)",
                        borderRadius: "0.52rem",
                        background: "rgba(15, 23, 42, 0.44)",
                      }}
                    >
                      <WorkspaceFileTileVisual
                        fileId={file.id}
                        fileName={file.fileName}
                        contentType={file.contentType}
                        size={file.size}
                        iconScale={1}
                        isAuthReady={session.isAuthReady}
                        isAuthenticated={session.isAuthenticated}
                        frame="bare"
                      />
                    </div>
                    <span
                      style={{
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: "var(--workspace-text-muted)",
                        fontSize: "0.6rem",
                      }}
                    >
                      {fileBaseName(file.fileName)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
            {inspectedEntityPromptText ? (
              <pre
                style={{
                  margin: 0,
                  maxHeight: "8.5rem",
                  overflow: "auto",
                  border: "1px solid rgba(148, 163, 184, 0.18)",
                  borderRadius: "0.5rem",
                  background: "rgba(2, 6, 23, 0.42)",
                  color: "rgba(226, 232, 240, 0.9)",
                  fontFamily: "var(--workspace-mono-font, ui-monospace, SFMono-Regular, Menlo, monospace)",
                  fontSize: "0.68rem",
                  lineHeight: 1.45,
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  padding: "0.58rem 0.65rem",
                }}
              >
                {inspectedEntityPromptText}
              </pre>
            ) : null}
            {!inspectedEntityPromptText && inspectedEntityFiles.length === 0 ? (
              <div
                style={{
                  border: "1px solid rgba(148, 163, 184, 0.16)",
                  borderRadius: "0.5rem",
                  background: "rgba(15, 23, 42, 0.32)",
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.68rem",
                  padding: "0.58rem 0.65rem",
                }}
              >
                Reference only
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      <form
      onSubmit={handleSubmit}
      onDragEnterCapture={handleComposerDragEnterCapture}
      onDragOverCapture={handleComposerDragOverCapture}
      onDragLeaveCapture={handleComposerDragLeaveCapture}
      onDropCapture={handleComposerDropCapture}
      onDragEndCapture={() => resetComposerDropTarget()}
      onDragOver={(event) => {
        if (!canAttachByDrop || !dropHasComposerAttachment(event.dataTransfer)) {
          return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        if (!canAttachByDrop) {
          return;
        }
        if (!dropHasComposerAttachment(event.dataTransfer)) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        attachDroppedComposerData(event);
      }}
      style={{
        display: "flex",
        width: "100%",
        flexDirection: "column",
        position: "relative",
        overflow: "visible",
        border: "1px solid var(--workspace-border)",
        borderRadius: "0.65rem",
        background: "var(--workspace-panel)",
        boxShadow: "0 16px 40px -28px rgba(0, 0, 0, 0.55)",
      }}
    >
      <div
        ref={editorFrameRef}
        onKeyDownCapture={handleEditorKeyDownCapture}
        style={{
          position: "relative",
          borderRadius: "calc(0.65rem - 1px) calc(0.65rem - 1px) 0 0",
          background: "var(--workspace-panel)",
          backgroundClip: "padding-box",
          overflow: "visible",
        }}
      >
        {value.trim() === "" ? (
          <span
            style={{
              position: "absolute",
              left: "1rem",
              top: "0.95rem",
              pointerEvents: "none",
              color: "var(--workspace-text-muted)",
              fontSize: "0.92rem",
              lineHeight: 1.55,
            }}
          >
            {placeholder}
          </span>
        ) : null}
        <ProseMirrorMarkdownTokenStyles />
        <ProseMirrorEditorContent editor={editor} />
        <WorkspaceEntityReferenceMenu
          query={entityMentionState?.match.query ?? ""}
          open={entityMentionState != null}
          selectedIndex={entityMentionMenu.selectedIndex}
          anchor={entityMentionState?.position ?? null}
          menuRef={entityMenuRef}
          onEntitiesChange={setVisibleEntityReferences}
          onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
          onSelect={selectEntityReference}
        />
        {showSlashMenu && slashCommandState && !slashMenuPortalPosition ? (
          <WorkspaceSlashCommandMenu
            position={slashCommandState.position}
            commands={visibleSlashCommands}
            selectedIndex={selectedSlashCommandIndex}
            menuRef={slashMenuRef}
            footerText="Enter adds command context"
            onHover={setSelectedSlashCommandIndex}
            onSelect={(command) => {
              void injectSlashCommand(command);
            }}
          />
        ) : null}
        {showSlashMenu && slashCommandState && slashMenuPortalPosition
          ? createPortal(
              <WorkspaceSlashCommandMenu
                position={slashMenuPortalPosition}
                commands={visibleSlashCommands}
                selectedIndex={selectedSlashCommandIndex}
                menuRef={slashMenuRef}
                footerText="Enter adds command context"
                fixed
                onHover={setSelectedSlashCommandIndex}
                onSelect={(command) => {
                  void injectSlashCommand(command);
                }}
              />,
              document.body,
            )
          : null}
      </div>
      {composerDropLabel ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: "0.38rem",
            zIndex: 20,
            display: "grid",
            placeItems: "center",
            pointerEvents: "none",
            border: "1px dashed rgba(34, 211, 238, 0.72)",
            borderRadius: "0.55rem",
            background: "rgba(8, 145, 178, 0.16)",
            color: "var(--workspace-text)",
            fontSize: "0.8rem",
            fontWeight: 750,
            letterSpacing: 0,
            boxShadow: "inset 0 0 0 1px rgba(34, 211, 238, 0.18)",
            WebkitBackdropFilter: "blur(2px)",
            backdropFilter: "blur(2px)",
          }}
        >
          {composerDropLabel}
        </div>
      ) : null}
      <div
        style={{
          borderRadius: "0 0 calc(0.65rem - 1px) calc(0.65rem - 1px)",
          background: "var(--workspace-panel)",
          backgroundClip: "padding-box",
          padding: "0.5rem 0.65rem 0.6rem",
        }}
      >
        <div
          style={{
            display: "flex",
            minHeight: "2.3rem",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "0.8rem",
          }}
        >
          <div
            style={{
              display: "flex",
              minWidth: 0,
              flex: "1 1 0%",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            {showAssistantControls ? (
              <>
                <div
                  ref={modelSelectAnchorRef}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    borderRadius: "0.45rem",
                    border: "1px solid var(--workspace-border-soft)",
                    background: "var(--workspace-panel-soft)",
                    padding: "0.22rem 0.62rem",
                    color: "var(--workspace-text-soft)",
                    fontSize: "0.73rem",
                    fontWeight: 560,
                  }}
                >
                  <CenterSelect
                    value={model}
                    onChange={onModelChange}
                    disabled={isSubmitting || isStreaming}
                    ariaLabel="Model"
                    options={WORKSPACE_AGENT_COMPOSER_MODELS}
                    size="sm"
                    appearance="inline"
                    menuAnchorRef={modelSelectAnchorRef}
                  />
                </div>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label={`Open ${settingsLabel.toLowerCase()}`}
                  title={settingsLabel}
                  style={{
                    display: "inline-flex",
                    width: "2rem",
                    height: "2rem",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    border: 0,
                    borderRadius: "999px",
                    background: "transparent",
                    color: "var(--workspace-text-muted)",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <FiSettings size={14} />
                </button>
                <WorkspaceComposerContextUsageCircle model={model} usage={contextUsage} />
              </>
            ) : null}
          </div>
          <button
            type="button"
            onClick={isStreaming ? onStop : submitComposer}
            disabled={!isStreaming && !canSubmit}
            aria-label={isStreaming ? "Stop" : submitAriaLabel ?? "Send"}
            style={{
              display: "inline-flex",
              width: "2.35rem",
              height: "2.35rem",
              flexShrink: 0,
              alignItems: "center",
              justifyContent: "center",
              border: 0,
              borderRadius: "999px",
              background: "transparent",
              color: isStreaming || canSubmit ? "var(--workspace-text-soft)" : "var(--workspace-text-subtle)",
              padding: 0,
              opacity: isStreaming || canSubmit ? 1 : 0.45,
              cursor: isStreaming || canSubmit ? "pointer" : "not-allowed",
            }}
          >
            {isStreaming ? <StopGlyph /> : <SendGlyph />}
          </button>
        </div>
        {errorText ? (
          <WorkspaceErrorToast actionName="workspace.messageComposer" message={errorText} />
        ) : null}
      </div>
    </form>
    </>
  );
}
