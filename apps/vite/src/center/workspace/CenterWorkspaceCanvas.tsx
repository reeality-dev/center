import { useActionQuery } from "@center/center";
import {
  normalizeCenterQueryViewData,
  type CenterQueryViewData,
} from "@center/center/workspace/workspaceQueryViewData";
import {
  CENTER_IMAGE_THUMBNAILS_ENTITY_METADATA_KEY,
  normalizeCenterEntityMetadataEntries,
} from "@center/center/workspace/workspaceEntityMetadata";
import {
  attachClientStream,
  warmSharedActionStreamWs,
  type ClientStream,
} from "@center/core-hub/streams/client.browser";
import { runAction } from "@center/center/action-client";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  createPlainTextProseMirrorStarterKitExtension,
  createProseMirrorMarkdownHighlightExtension,
  useProseMirrorEditor,
} from "@center/prosemirror";
import {
  applyNodeChanges,
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  NodeResizer,
  NodeToolbar,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useStore,
  useUpdateNodeInternals,
  type ColorMode,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
  type OnConnect,
  type OnNodesChange,
  type ReactFlowInstance,
  type Viewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import {
  FiClock,
  FiFile,
  FiImage,
  FiMaximize2,
  FiMessageCircle,
  FiPlus,
  FiRefreshCw,
  FiSettings,
} from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { resolvePhase1ActionEndpointUrl } from "../../phase1WebEnv.js";
import { WorkspaceContextMenu } from "./WorkspaceContextMenu.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { resolveWorkspaceHttpUrl } from "./workspaceHttpUrl.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUploadWithProgress,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import {
  AgentChatPanel,
  type AgentChatToolCall,
  type AgentChatMessage,
} from "./WorkspaceAgentChatPanel.js";
import { DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL } from "./WorkspaceAgentModels.js";
import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import {
  ContentContextItem,
  WorkspaceColumnHeader,
  WorkspaceColumnView,
  WorkspaceListEmptyState,
  WorkspaceListDetailLoadingState,
  WorkspaceListItem,
  WorkspaceListRow,
  WorkspaceListView,
} from "./WorkspaceUiPrimitives.js";
import {
  buildWorkspaceAssetsPath,
  buildWorkspaceCanvasPath,
  buildWorkspaceChatsPath,
  buildWorkspaceFilePath,
} from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import {
  WorkspaceAssetImageFilterPanel,
  type WorkspaceAssetImageFilterPlacement,
  type WorkspaceQueriesPayload,
  type WorkspaceQueryResult,
} from "./WorkspaceAssetImageFilters.js";
import { useOptionalOpenWorkspaceEntityModal } from "./WorkspaceEntityModal.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import {
  WORKSPACE_FILES_ROOT_FOLDER,
  WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM,
  WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  useWorkspaceFileLightboxRenderer,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { useModal } from "./WorkspaceModalState.js";
import {
  defaultWorkspaceComposerEntityTransform,
  WorkspaceMessageComposer,
  type WorkspaceComposerAttachment,
  type WorkspaceComposerFileAttachment,
} from "./WorkspaceMessageComposer.js";
import { normalizeWorkspaceEntityType } from "./workspaceEntityRegistry.js";
import {
  useOptionalSelection,
  type SelectionDescriptor,
  type SelectionOrigin,
} from "../visual-lab/selection.js";
import {
  nodeSelectionDescriptor,
  useCanvasSelectionSync,
} from "./canvasSelectionSync.js";
import {
  selectionDataAttributes,
  VISUAL_LAB_SELECTABLE_CLASS_NAME,
} from "../visual-lab/selection-ui.js";
import {
  WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
  WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VALUE,
} from "./workspaceInsets.js";
import {
  WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
  buildWorkspaceAssetImageFilterEntityId,
} from "./workspaceAssetImageFilterEntities.js";
import {
  WORKSPACE_UI_PLACEMENTS,
  WorkspaceDefaultUiControls,
  WorkspaceUiProvider,
} from "./WorkspaceUiContext.js";
import { useStableCallback } from "./useStableCallback.js";
import { useOptionalWorkspaceAssistantContext } from "./WorkspaceAssistantContext.js";
import {
  parseDraggedWorkspaceAssetData,
  parseDraggedWorkspaceFileIds,
} from "./workspaceFileDragData.js";
import {
  clearWorkspaceEntityDragData,
  getActiveWorkspaceEntityDragData,
  readWorkspaceEntityDragData,
  writeWorkspaceEntityDragData,
  type WorkspaceEntityDragData,
  type WorkspaceEntityReference as WorkspaceBoundaryEntityReference,
} from "./WorkspaceEntityBoundary.js";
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
import { getWorkspaceEditorCursorOverlayPosition } from "./WorkspaceEditorOverlays.js";
import {
  AgentSettingsPanel,
  type AgentSettingsPanelProps,
  type WorkspaceAgentSession,
} from "./CenterWorkspaceAgents.js";
import {
  useOpenWorkspaceEntityRoleView,
  useWorkspaceEntityRoleViewAvailable,
  useWorkspaceEntityRoleViewRenderer,
  type WorkspaceEntityRoleViewRenderContext,
} from "./WorkspaceEntityRoleViews.js";
import { WorkspaceQueryViewDataRenderer } from "./WorkspaceQueryViewDataRenderer.js";
import {
  useWorkspaceEditorUndoScope,
  useWorkspaceUndoScope,
} from "./WorkspaceUndoContext.js";

type CenterWorkspaceCanvasProps = {
  canvasId?: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
};

type WorkspaceCanvasNodeData = {
  label?: string;
  fileId?: string;
  fileName?: string;
  contentType?: string;
  size?: number;
  imageWidth?: number;
  imageHeight?: number;
  localPreviewUrl?: string;
  uploadStatus?: "uploading" | "error";
  uploadProgress?: number | null;
  uploadError?: string | null;
  assetId?: string;
  assetKind?: WorkspaceAssetKind;
  assetName?: string;
  assetDescription?: string;
  imageFileIds?: string[];
  referenceImageFileIds?: string[];
  referenceFileIds?: string[];
  note?: string;
  sessionId?: string;
  chatStatus?: "idle" | "running" | "complete" | "error";
  messageCount?: number;
  model?: string | null;
  lastMessage?: string;
  chatPreviewMessages?: Array<{
    role?: string;
    text: string;
  }>;
  lastError?: string | null;
  prompt?: string;
  promptSourceNodeId?: string;
  promptSourceLabel?: string;
  promptMode?: "new-shot" | "continue";
  promptSelectedReferenceFileIds?: string[];
  promptEntityAttachments?: WorkspaceComposerAttachment[];
  promptIsSubmitting?: boolean;
  promptError?: string | null;
  updatedAt?: string;
  generatedImageCount?: number;
  generatedImages?: GeneratedCanvasImage[];
  chatOutputCards?: CanvasChatOutputCard[];
  streamingOutputArtifacts?: unknown[];
  assistantSid?: string;
  assistantWsPath?: string;
  generatedImageFileName?: string;
  generatedImagePrompt?: string;
  generatedImageModel?: string;
  sourceChatSessionId?: string;
  entityType?: string;
  entityId?: string;
  entityKind?: string;
  entityHandle?: string;
  entityTitle?: string;
  entitySubtitle?: string;
  entityPath?: string;
  entityText?: string;
  entityMetadata?: Record<string, unknown>;
  inlineAgentSessionId?: string;
  inlineAgentCanvasId?: string;
  inlineAgentFlowPosition?: { x: number; y: number };
  inlineAgentSourceNodeId?: string | null;
};

type WorkspaceCanvasNode = Node<WorkspaceCanvasNodeData>;
type WorkspaceCanvasEdge = Edge<Record<string, unknown>>;
type CanvasNodeLayoutSnapshot = {
  id: string;
  position: { x: number; y: number };
  style?: CSSProperties;
};
type CanvasNodeLayoutHistoryChange = {
  id: string;
  before: CanvasNodeLayoutSnapshot;
  after: CanvasNodeLayoutSnapshot;
};

type CanvasNodeAction = {
  id: string;
  label: string;
  title?: string;
  icon: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
};

type CanvasNodeContextMenuState = {
  nodeId: string;
  x: number;
  y: number;
};

type CanvasNodeActionContextValue = {
  getActions: (node: WorkspaceCanvasNode) => CanvasNodeAction[];
};

const CanvasNodeActionContext = createContext<CanvasNodeActionContextValue | null>(null);

type CanvasEntityCardContextValue = {
  assetsById: Map<string, WorkspaceAsset>;
  filesById: Map<string, WorkspaceFileListEntry>;
  queryResultById: Map<string, WorkspaceQueryResult>;
  refreshAssetImageFilters: () => Promise<void>;
};

const CanvasEntityCardContext = createContext<CanvasEntityCardContextValue>({
  assetsById: new Map(),
  filesById: new Map(),
  queryResultById: new Map(),
  refreshAssetImageFilters: async () => {},
});

type CanvasPromptNodeContextValue = {
  assetsById: Map<string, WorkspaceAsset>;
  filesById: Map<string, WorkspaceFileListEntry>;
  onPromptChange: (nodeId: string, prompt: string) => void;
  onAddAttachment: (nodeId: string, attachment: WorkspaceComposerAttachment) => void;
  onUpdateAttachment: (nodeId: string, attachment: WorkspaceComposerAttachment) => void;
  onRemoveAttachment: (nodeId: string, attachmentId: string) => void;
  onClose: (nodeId: string) => void;
  onSubmit: (nodeId: string, submittedPrompt?: string) => void;
};

const CanvasPromptNodeContext = createContext<CanvasPromptNodeContextValue | null>(null);

type CanvasInteractionContextValue = {
  isInteracting: boolean;
  isMetaPressed: boolean;
  suppressReactFlowSelectionForNestedEntity: () => void;
  beginCanvasInteraction: () => void;
  endCanvasInteraction: () => void;
  resetImageNodeAspectRatio: (nodeId: string) => void;
};

const CanvasInteractionContext = createContext<CanvasInteractionContextValue>({
  isInteracting: false,
  isMetaPressed: false,
  suppressReactFlowSelectionForNestedEntity: () => {},
  beginCanvasInteraction: () => {},
  endCanvasInteraction: () => {},
  resetImageNodeAspectRatio: () => {},
});

type CanvasConnectionContextValue = {
  incomingNodeIds: Set<string>;
  outgoingNodeIds: Set<string>;
};

const CanvasConnectionContext = createContext<CanvasConnectionContextValue>({
  incomingNodeIds: new Set(),
  outgoingNodeIds: new Set(),
});

type CanvasAssistantStreamContextValue = {
  attachAssistantStream: (sessionId: string, sid: string, wsPath?: string) => void;
  refetchAgentSessions: () => void;
  activeCanvasId: string | null;
  workspaceContext: unknown | null;
  streamStatesBySessionId: Map<string, CanvasAssistantLiveStreamState>;
};

const CanvasAssistantStreamContext = createContext<CanvasAssistantStreamContextValue | null>(null);

type CanvasEntityKind = "file" | "asset" | "note" | "chat" | "entity" | "generatedImage" | "prompt";

type GeneratedCanvasImage = {
  fileId?: string;
  fileName: string;
  contentType: string;
  size?: number;
  model?: string;
  prompt?: string;
  referenceFileIds?: string[];
};

type CanvasMediaDimensions = {
  width: number;
  height: number;
};

type CanvasChatOutputCard = {
  entity: WorkspaceBoundaryEntityReference;
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type WorkspaceAssistantStreamFrame =
  | { type: "status"; message: string }
  | { type: "text_delta"; text: string }
  | { type: "artifact"; artifact: unknown }
  | { type: "tool_call"; callId: string; name: string; input?: unknown }
  | { type: "tool_result"; callId: string; name: string; output: unknown; isError?: boolean }
  | { type: "complete"; thread: { id: string } }
  | { type: "stream_status"; status: string; message?: string }
  | { type: "error"; message: string };

type WorkspaceAssistantStreamInput =
  | { type: "abort" }
  | { type: "helper"; name: string; params?: unknown };

type CanvasAssistantLiveStreamState = {
  isStreaming: boolean;
  statusMessage: string | null;
  text: string;
  toolCalls: AgentChatToolCall[];
};

const CANVAS_NODE_DRAG_HANDLE_CLASS_NAME = "center-canvas-node-drag-handle";
const CANVAS_NODE_DRAG_HANDLE_SELECTOR = `.${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`;
const CANVAS_INLINE_AGENT_RESULT_NODE_TYPE = "inlineAgentResult";
const CANVAS_MIN_ZOOM = 0.2;
const CANVAS_MAX_ZOOM = 2;
const CANVAS_REVISION_BATCH_SIZE = 80;
const CANVAS_LAYOUT_HISTORY_LIMIT = 100;
const CANVAS_INTERACTION_MEDIA_RESTORE_DELAY_MS = 240;
const CANVAS_NODE_LINK_SEARCH_PARAM = "node";
const CANVAS_REVISION_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const CANVAS_NODE_RESIZER_HANDLE_STYLE: CSSProperties = {
  width: 8,
  height: 8,
  border: "1px solid rgba(212, 212, 216, 0.62)",
  borderRadius: "999px",
  background: "rgba(24, 24, 27, 0.78)",
  boxShadow: "0 0 0 1px rgba(24, 24, 27, 0.34)",
  zIndex: 5,
};
const CANVAS_NODE_RESIZER_LINE_STYLE: CSSProperties = {
  borderColor: "rgba(212, 212, 216, 0.34)",
  borderWidth: 1,
};

function isWorkspaceChatEntityType(entityType: string | undefined): boolean {
  if (!entityType?.trim()) {
    return false;
  }
  const normalized = normalizeWorkspaceEntityType(entityType);
  return normalized === "center.chat";
}

function canvasChatSessionId(data: WorkspaceCanvasNodeData): string {
  const explicitSessionId = data.sessionId?.trim();
  if (explicitSessionId) {
    return explicitSessionId;
  }
  if (!isWorkspaceChatEntityType(data.entityType)) {
    return "";
  }
  return data.entityId?.trim() ?? "";
}

function isCanvasChatNode(node: Pick<WorkspaceCanvasNode, "type" | "data">): boolean {
  return node.type === "chat" || Boolean(canvasChatSessionId(node.data));
}

function chatEntitySubtitle(data: WorkspaceCanvasNodeData): string {
  const parts = [
    data.chatStatus,
    typeof data.messageCount === "number" ? `${data.messageCount} messages` : null,
    typeof data.generatedImageCount === "number" && data.generatedImageCount > 0
      ? `${data.generatedImageCount} images`
      : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

type WorkspaceCanvas = {
  id: string;
  title: string;
  nodes: WorkspaceCanvasNode[];
  edges: WorkspaceCanvasEdge[];
  viewport?: Viewport;
  updatedAt: string;
  currentRevisionId?: string | null;
  currentRevisionCreatedAt?: string | null;
};

type CanvasSaveSnapshot = {
  nodes?: WorkspaceCanvasNode[];
  edges?: WorkspaceCanvasEdge[];
  viewport?: Viewport;
  title?: string;
};

type WorkspaceCanvasesPayload = {
  exists: boolean;
  canvases: WorkspaceCanvas[];
  updatedAt?: string;
};

type WorkspaceCanvasRevisionSummary = {
  id: string;
  canvasId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  isCurrent: boolean;
};

type WorkspaceCanvasRevisionsPayload = {
  canvasId: string;
  revisions: WorkspaceCanvasRevisionSummary[];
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

type WorkspaceAssetKind = "character" | "environment" | "object";

type WorkspaceAsset = {
  id: string;
  kind: WorkspaceAssetKind;
  name: string;
  description: string;
  imageFileIds: string[];
  referenceImageFileIds?: string[];
  imageFilterPlacements?: WorkspaceAssetImageFilterPlacement[];
  createdAt: string;
  updatedAt: string;
};

type WorkspaceAssetsPayload = {
  exists: boolean;
  assets: WorkspaceAsset[];
  updatedAt?: string;
};

type WorkspaceChatsPayload = {
  exists?: boolean;
  chats?: WorkspaceAgentSession[];
};

type WorkspaceAgentSessionGetPayload = {
  session?: WorkspaceAgentSession;
};

type CanvasInlineAgentResult = {
  sessionId: string;
  title: string;
  canvasId: string;
  flowPosition: { x: number; y: number };
  sourceNodeId?: string | null;
  status: WorkspaceAgentSession["status"];
  model?: string | null;
  assistantSid?: string | null;
  assistantWsPath?: string | null;
  session?: WorkspaceAgentSession | null;
  error?: string | null;
  dismissed?: boolean;
  updatedAt: string;
};

type CanvasInlineAgentStartedEventDetail = {
  sessionId?: unknown;
  title?: unknown;
  status?: unknown;
  model?: unknown;
  assistantSid?: unknown;
  assistantWsPath?: unknown;
  inlineCanvasResult?: {
    canvasId?: unknown;
    flowPosition?: unknown;
    sourceNodeId?: unknown;
    label?: unknown;
  };
};

function isCanvasInlineAgentResultNode(node: WorkspaceCanvasNode): boolean {
  return node.id.startsWith("inline-agent-result:") || Boolean(node.data.inlineAgentSessionId?.trim());
}

function canvasInlineAgentResultNodeId(sessionId: string): string {
  return `inline-agent-result:${sessionId}`;
}

type WorkspaceAssistantSendResponse = {
  thread?: {
    id?: string;
    title?: string;
    status?: WorkspaceCanvasNodeData["chatStatus"];
    model?: string | null;
  };
  sid?: string;
  wsPath?: string;
};

type WorkspaceAssistantEntityAttachment = {
  entityType: string;
  entityId: string;
  revisionId?: string;
  attachmentTransform?: {
    includeText?: boolean;
    includeFiles?: boolean;
    fileLimit?: number;
    mode?: "auto" | "text" | "files" | "reference";
  };
};

function formatFileSize(size: number | undefined): string {
  if (typeof size !== "number" || !Number.isFinite(size)) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRevisionTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return CANVAS_REVISION_TIME_FORMATTER.format(date);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function fileBaseName(fileName: string): string {
  const parts = fileName.split(/[\\/]/);
  return parts.at(-1) || fileName;
}

function collectGeneratedImagesFromArtifacts(artifacts: unknown[] | undefined): GeneratedCanvasImage[] {
  if (!Array.isArray(artifacts)) return [];
  const images: GeneratedCanvasImage[] = [];
  for (const artifact of artifacts) {
    const record = asRecord(artifact);
    if (record?.type !== "generatedImages" && record?.type !== "generatedVideos") {
      continue;
    }
    const mediaItems = record.type === "generatedVideos" ? record.videos : record.images;
    if (!Array.isArray(mediaItems)) {
      continue;
    }
    const model = typeof record.model === "string" ? record.model : undefined;
    const prompt = typeof record.prompt === "string" ? record.prompt : undefined;
    const referenceFileIds = Array.isArray(record.referenceFileIds)
      ? record.referenceFileIds.filter((id): id is string => typeof id === "string" && id.trim() !== "").map((id) => id.trim())
      : undefined;
    for (const image of mediaItems) {
      const imageRecord = asRecord(image);
      const fileId = typeof imageRecord?.fileId === "string" ? imageRecord.fileId.trim() : "";
      if (!fileId) continue;
      const fileName = typeof imageRecord?.fileName === "string" && imageRecord.fileName.trim()
        ? imageRecord.fileName.trim()
        : record.type === "generatedVideos" ? `generated-${images.length + 1}.mp4` : `generated-${images.length + 1}.png`;
      const contentType = typeof imageRecord?.contentType === "string" && imageRecord.contentType.trim()
        ? imageRecord.contentType.trim()
        : record.type === "generatedVideos" ? "video/mp4" : "image/png";
      images.push({
        fileId,
        fileName,
        contentType,
        ...(typeof imageRecord?.size === "number" ? { size: imageRecord.size } : {}),
        model,
        prompt,
        referenceFileIds,
      });
    }
  }
  return images;
}

function collectGeneratedImagesInSession(session: WorkspaceAgentSession): GeneratedCanvasImage[] {
  const output = asRecord(session.output);
  const fromOutput = Array.isArray(output?.artifacts)
    ? collectGeneratedImagesFromArtifacts(output.artifacts)
    : [];
  if (fromOutput.length > 0) {
    return fromOutput;
  }
  return session.messages
    .filter((message) => message.role === "assistant")
    .flatMap((message) => collectGeneratedImagesFromArtifacts(message.artifacts));
}

function normalizeCanvasChatOutputCard(value: unknown): CanvasChatOutputCard | null {
  const record = asRecord(value);
  const entity = asRecord(record?.entity);
  const entityType = typeof entity?.entityType === "string" ? normalizeWorkspaceEntityType(entity.entityType) : "";
  const entityId = typeof entity?.entityId === "string" ? entity.entityId.trim() : "";
  if (!entityType || !entityId || typeof record?.rendererId !== "string" || typeof record?.title !== "string") {
    return null;
  }
  const data = asRecord(record.data);
  return {
    entity: {
      entityType,
      entityId,
      revisionId: typeof entity?.revisionId === "string" && entity.revisionId.trim()
        ? entity.revisionId.trim()
        : undefined,
    },
    rendererId: record.rendererId,
    title: record.title,
    subtitle: typeof record.subtitle === "string" ? record.subtitle : undefined,
    body: typeof record.body === "string" ? record.body : undefined,
    status: typeof record.status === "string" ? record.status : undefined,
    path: typeof record.path === "string" ? record.path : undefined,
    data: data ?? undefined,
  };
}

function generatedImageOutputCard(image: GeneratedCanvasImage, index: number): CanvasChatOutputCard | null {
  const fileId = image.fileId?.trim();
  if (!fileId) {
    return null;
  }
  const fileName = image.fileName?.trim() || `Generated image ${index + 1}`;
  const contentType = image.contentType?.trim() || (fileName.toLowerCase().endsWith(".mp4") ? "video/mp4" : "image/png");
  const size = typeof image.size === "number" && Number.isFinite(image.size) ? image.size : 0;
  return {
    entity: { entityType: "center.file", entityId: fileId },
    rendererId: contentType.toLowerCase().startsWith("video/")
      ? "center.workspace.file.generated-video"
      : "center.workspace.file.generated-image",
    title: fileBaseName(fileName),
    subtitle: contentType,
    body: image.prompt,
    path: buildWorkspaceFilePath(fileId),
    data: {
      fileName,
      contentType,
      size,
      thumbnailFiles: [{ id: fileId, fileName, contentType, size }],
      ...(image.model ? { model: image.model } : {}),
      ...(image.referenceFileIds?.length ? { referenceFileIds: image.referenceFileIds } : {}),
    },
  };
}

function collectCanvasChatOutputCardsFromArtifacts(artifacts: unknown[] | undefined): CanvasChatOutputCard[] {
  if (!Array.isArray(artifacts)) return [];
  const cards: CanvasChatOutputCard[] = [];
  for (const artifact of artifacts) {
    const record = asRecord(artifact);
    if (record?.type === "entityCards" && Array.isArray(record.cards)) {
      for (const card of record.cards) {
        const normalized = normalizeCanvasChatOutputCard(card);
        if (normalized) {
          cards.push(normalized);
        }
      }
      continue;
    }
    if (record?.type === "generatedImages" || record?.type === "generatedVideos") {
      const generated = collectGeneratedImagesFromArtifacts([artifact]);
      for (const [index, image] of generated.entries()) {
        const card = generatedImageOutputCard(image, index);
        if (card) {
          cards.push(card);
        }
      }
    }
  }
  return cards;
}

function canvasGeneratedImagesArtifactFromToolResult(output: unknown): unknown | null {
  try {
    const record = asRecord(typeof output === "string" ? JSON.parse(output) : output);
    const images = Array.isArray(record?.images) ? record.images : [];
    const videos = Array.isArray(record?.videos) ? record.videos : [];
    if (!record || (images.length === 0 && videos.length === 0)) {
      return null;
    }
    if (videos.length > 0) {
      return {
        type: "generatedVideos",
        prompt: typeof record.prompt === "string" ? record.prompt : "",
        model: typeof record.model === "string" ? record.model : "generated",
        videos,
      };
    }
    return {
      type: "generatedImages",
      prompt: typeof record.prompt === "string" ? record.prompt : "",
      model: typeof record.model === "string" ? record.model : "generated",
      images,
    };
  } catch {
    return null;
  }
}

function collectCanvasChatOutputCardsInSession(session: WorkspaceAgentSession): CanvasChatOutputCard[] {
  const output = asRecord(session.output);
  return [
    ...collectCanvasChatOutputCardsFromArtifacts(Array.isArray(output?.artifacts) ? output.artifacts : undefined),
    ...session.messages
      .filter((message) => message.role === "assistant")
      .flatMap((message) => collectCanvasChatOutputCardsFromArtifacts(message.artifacts)),
  ];
}

function collectQueryViewsFromArtifacts(artifacts: unknown[] | undefined): CenterQueryViewData[] {
  if (!artifacts?.length) {
    return [];
  }
  return artifacts.flatMap((artifact) => {
    const record = asRecord(artifact);
    if (record?.type !== "queryViewData") {
      return [];
    }
    const viewData = normalizeCenterQueryViewData(record.viewData);
    return viewData ? [viewData] : [];
  });
}

function dedupeQueryViews(views: CenterQueryViewData[]): CenterQueryViewData[] {
  const seen = new Set<string>();
  const next: CenterQueryViewData[] = [];
  for (const view of views) {
    const key = JSON.stringify(view);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(view);
  }
  return next;
}

function collectQueryViewsInAgentSession(session: WorkspaceAgentSession | null | undefined): CenterQueryViewData[] {
  if (!session) {
    return [];
  }
  const output = asRecord(session.output);
  const artifacts = [
    ...(Array.isArray(output?.artifacts) ? output.artifacts : []),
    ...session.messages
      .filter((message) => message.role === "assistant")
      .flatMap((message) => Array.isArray(message.artifacts) ? message.artifacts : []),
  ];
  return collectQueryViewsFromArtifacts(artifacts);
}

function queryViewItemCount(viewData: CenterQueryViewData | null | undefined): number {
  if (!viewData) {
    return 0;
  }
  return [
    ...(viewData.items ?? []),
    ...(viewData.sections ?? []).flatMap((section) => section.items),
  ].length;
}

function dedupeCanvasChatOutputCards(cards: CanvasChatOutputCard[]): CanvasChatOutputCard[] {
  const seen = new Set<string>();
  const next: CanvasChatOutputCard[] = [];
  for (const card of cards) {
    const key = `${card.entity.entityType}:${card.entity.entityId}:${card.entity.revisionId ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(card);
  }
  return next;
}

function dedupeGeneratedCanvasImages(images: GeneratedCanvasImage[]): GeneratedCanvasImage[] {
  const seen = new Set<string>();
  const next: GeneratedCanvasImage[] = [];
  for (const image of images) {
    const key = image.fileId?.trim() || `${image.fileName}:${image.contentType}`;
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(image);
  }
  return next;
}

function canvasChatOutputCardsForData(data: WorkspaceCanvasNodeData): CanvasChatOutputCard[] {
  return dedupeCanvasChatOutputCards([
    ...collectCanvasChatOutputCardsFromArtifacts(data.streamingOutputArtifacts),
    ...(data.chatOutputCards ?? []),
    ...(data.generatedImages ?? []).flatMap((image, index) => {
      const card = generatedImageOutputCard(image, index);
      return card ? [card] : [];
    }),
  ]);
}

function canvasChatOutputCardsQueryView(cards: CanvasChatOutputCard[]): CenterQueryViewData | null {
  const items = cards.map((card, index) => {
    const file = canvasChatOutputCardFile(card);
    return {
      id: `${card.entity.entityType}:${card.entity.entityId}:${card.entity.revisionId ?? ""}:${index}`,
      title: card.title,
      subtitle: card.subtitle,
      text: card.body,
      entity: {
        entityType: card.entity.entityType,
        entityId: card.entity.entityId,
        ...(card.entity.revisionId ? { revisionId: card.entity.revisionId } : {}),
      },
      ...(file
        ? {
            thumbnail: {
              fileId: file.id,
              contentType: file.contentType,
              fileName: file.fileName,
            },
          }
        : {}),
      data: {
        rendererId: card.rendererId,
        status: card.status,
      },
    };
  });
  if (items.length === 0) {
    return null;
  }
  return {
    format: "center.query.view-data.v1",
    view: "grid",
    title: "Connected entities",
    items,
  };
}

function appendCanvasChatOutputArtifact(
  data: WorkspaceCanvasNodeData,
  artifact: unknown,
): WorkspaceCanvasNodeData {
  const streamingOutputArtifacts = [...(data.streamingOutputArtifacts ?? []), artifact];
  const streamingGeneratedImages = collectGeneratedImagesFromArtifacts(streamingOutputArtifacts);
  const streamingOutputCards = collectCanvasChatOutputCardsFromArtifacts(streamingOutputArtifacts);
  const generatedImages = dedupeGeneratedCanvasImages([
    ...(data.generatedImages ?? []),
    ...streamingGeneratedImages,
  ]);
  return {
    ...data,
    streamingOutputArtifacts,
    generatedImages,
    generatedImageCount: generatedImages.length,
    chatOutputCards: dedupeCanvasChatOutputCards([
      ...(data.chatOutputCards ?? []),
      ...streamingOutputCards,
    ]),
  };
}

function upsertCanvasLiveToolCall(
  calls: AgentChatToolCall[],
  requestId: string,
  patch: Omit<Partial<AgentChatToolCall>, "requestId">,
): AgentChatToolCall[] {
  const existingIndex = calls.findIndex((call) => call.requestId === requestId);
  if (existingIndex === -1) {
    return [
      ...calls,
      {
        requestId,
        name: patch.name ?? "tool",
        status: patch.status ?? "running",
        input: patch.input,
        output: patch.output,
        error: patch.error,
      },
    ];
  }
  const next = [...calls];
  next[existingIndex] = {
    ...next[existingIndex],
    ...patch,
    requestId,
    name: patch.name ?? next[existingIndex].name,
    status: patch.status ?? next[existingIndex].status,
  };
  return next;
}

function liveCanvasStreamStatusLabel(status: Extract<WorkspaceAssistantStreamFrame, { type: "stream_status" }>["status"]): string {
  if (status === "stopped") return "Stopped.";
  if (status === "timed_out") return "The request timed out.";
  if (status === "stream_stopped") return "The response stream stopped.";
  if (status === "tool_round_limit") return "Tool-call limit reached.";
  if (status === "budget_exceeded") return "Budget limit reached.";
  return "The assistant stopped before finishing.";
}

function uniqueStringList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const ids: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const id = value.trim();
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids;
}

function storyboardReferenceIdsForNode(
  node: WorkspaceCanvasNode,
  assetsById: Map<string, WorkspaceAsset>,
): string[] {
  const ids: string[] = [];
  const add = (value: string | undefined) => {
    const id = value?.trim();
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  };
  const addMany = (values: unknown) => {
    for (const id of uniqueStringList(values)) {
      add(id);
    }
  };
  if (node.data.fileId?.trim() && node.data.contentType?.toLowerCase().startsWith("image/")) {
    add(node.data.fileId);
  }
  const asset = node.data.assetId ? assetsById.get(node.data.assetId) : undefined;
  const assetReferenceImages = asset?.referenceImageFileIds?.length ? asset.referenceImageFileIds : undefined;
  addMany(assetReferenceImages ?? node.data.referenceImageFileIds);
  addMany(node.data.referenceFileIds);
  if (ids.length === 0) {
    addMany(asset?.imageFileIds ?? node.data.imageFileIds);
  }
  return ids.slice(0, 8);
}

function canvasReferenceFileAttachment(file: WorkspaceFileListEntry): WorkspaceComposerFileAttachment {
  return {
    id: file.id,
    fileName: file.fileName,
    contentType: file.contentType,
    size: file.size,
    uploaded: file.uploaded,
    author: file.author,
    ...(file.updatedAt ? { updatedAt: file.updatedAt } : {}),
    kind: "file",
  };
}

function canvasReferenceFileAttachments(
  fileIds: readonly string[],
  filesById: Map<string, WorkspaceFileListEntry>,
): WorkspaceComposerFileAttachment[] {
  return fileIds.map((fileId) => {
    const file = filesById.get(fileId);
    return file
      ? canvasReferenceFileAttachment(file)
      : {
          id: fileId,
          fileName: fileId,
          contentType: "image/png",
          size: 0,
          uploaded: true,
          author: "workspace",
          kind: "file",
        };
  });
}

function chatPreviewText(text: string | undefined): string | undefined {
  const value = text?.trim();
  if (!value) {
    return undefined;
  }
  return value
    .replace(/!\[([^\]]*)]\([^)]+\)/g, (_match, altText: string) => {
      const label = altText.trim();
      return label ? `[Image: ${label}]` : "[Image]";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function canvasNodeEntityAttachment(node: WorkspaceCanvasNode): WorkspaceAssistantEntityAttachment | null {
  if (node.data.entityType?.trim() && node.data.entityId?.trim()) {
    return {
      entityType: node.data.entityType.trim(),
      entityId: node.data.entityId.trim(),
    };
  }
  if (node.data.assetId?.trim()) {
    return { entityType: "center.asset", entityId: node.data.assetId.trim() };
  }
  if (node.data.fileId?.trim()) {
    return { entityType: "center.file", entityId: node.data.fileId.trim() };
  }
  const sessionId = canvasChatSessionId(node.data);
  if (sessionId) {
    return { entityType: "center.chat", entityId: sessionId };
  }
  return null;
}

function normalizeCanvasViewport(value: Viewport | null | undefined): Viewport {
  return value &&
    Number.isFinite(value.x) &&
    Number.isFinite(value.y) &&
    Number.isFinite(value.zoom) &&
    value.zoom > 0
    ? value
    : { x: 0, y: 0, zoom: 1 };
}

function canvasLinkedNodeIdFromSearch(search: string): string {
  return new URLSearchParams(search).get(CANVAS_NODE_LINK_SEARCH_PARAM)?.trim() ?? "";
}

function buildCanvasNodeLinkPath(canvasId: string, nodeId: string, search: string): string {
  const params = new URLSearchParams(search);
  params.set(CANVAS_NODE_LINK_SEARCH_PARAM, nodeId);
  const query = params.toString();
  return `${buildWorkspaceCanvasPath(canvasId)}${query ? `?${query}` : ""}`;
}

function buildCanvasNodeAbsoluteLink(canvasId: string, nodeId: string, search: string): string {
  const path = buildCanvasNodeLinkPath(canvasId, nodeId, search);
  if (typeof window === "undefined") {
    return path;
  }
  return new URL(path, window.location.origin).toString();
}

const canvasEntityDefaults: Record<CanvasEntityKind, { width: number; height: number; minWidth: number; minHeight: number }> = {
  file: { width: 220, height: 120, minWidth: 180, minHeight: 88 },
  asset: { width: 250, height: 150, minWidth: 210, minHeight: 112 },
  note: { width: 190, height: 112, minWidth: 160, minHeight: 86 },
  chat: { width: 420, height: 440, minWidth: 320, minHeight: 320 },
  entity: { width: 240, height: 128, minWidth: 190, minHeight: 92 },
  generatedImage: { width: 220, height: 120, minWidth: 180, minHeight: 88 },
  prompt: { width: 560, height: 520, minWidth: 420, minHeight: 360 },
};

const CANVAS_MEDIA_FRAME_MAX_WIDTH = 352;
const CANVAS_MEDIA_FRAME_MAX_HEIGHT = 280;
const CANVAS_MEDIA_FRAME_MIN_WIDTH = 180;
const CANVAS_MEDIA_FRAME_MIN_HEIGHT = 120;
const CANVAS_UPLOAD_NODE_CHROME_HEIGHT = 46;

type CanvasCardDetailLevel = "micro" | "compact" | "default" | "expanded";
type CanvasLod = "low" | "medium" | "high";

const CANVAS_LOW_LOD_MAX_ZOOM = 0.22;
const CANVAS_MEDIUM_LOD_MAX_ZOOM = 1.2;

function canvasLodForZoom(zoom: number): CanvasLod {
  if (zoom < CANVAS_LOW_LOD_MAX_ZOOM) {
    return "low";
  }
  if (zoom < CANVAS_MEDIUM_LOD_MAX_ZOOM) {
    return "medium";
  }
  return "high";
}

function canvasCardDetailLevel(zoom: number): CanvasCardDetailLevel {
  const lod = canvasLodForZoom(zoom);
  if (lod === "low") {
    return "compact";
  }
  if (lod === "medium") {
    return "default";
  }
  return "expanded";
}

function normalizeCanvasZoom(zoom: number): number {
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

function canvasUiFontScaleForViewportZoom(zoom: number | undefined): number {
  if (typeof zoom !== "number" || !Number.isFinite(zoom) || zoom <= 1) {
    return 1;
  }
  return Math.max(0.5, Math.min(1, 1 / zoom));
}

function useCanvasZoom(): number {
  return useStore((state) => normalizeCanvasZoom(state.transform[2]));
}

function useCanvasLod(): CanvasLod {
  return useStore((state) => canvasLodForZoom(normalizeCanvasZoom(state.transform[2])));
}

function useCanvasCardDetailLevel(): CanvasCardDetailLevel {
  return useStore((state) => canvasCardDetailLevel(normalizeCanvasZoom(state.transform[2])));
}

function canvasChatComposerSize(
  width: number | undefined,
  height: number | undefined,
): "default" | "compact" {
  const nodeWidth = typeof width === "number" && Number.isFinite(width) ? width : canvasEntityDefaults.chat.width;
  const nodeHeight = typeof height === "number" && Number.isFinite(height) ? height : canvasEntityDefaults.chat.height;
  return nodeWidth < 460 || nodeHeight < 500 ? "compact" : "default";
}

function canvasNodeDefaultStyle(kind: CanvasEntityKind): CSSProperties {
  const defaults = canvasEntityDefaults[kind];
  return {
    width: defaults.width,
    height: defaults.height,
  };
}

function isFinitePositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function readCanvasImageMetadataDimensions(entityMetadata: unknown): CanvasMediaDimensions | null {
  const thumbnailEntry = normalizeCenterEntityMetadataEntries(entityMetadata).find(
    (entry) => entry.key === CENTER_IMAGE_THUMBNAILS_ENTITY_METADATA_KEY,
  );
  const value = thumbnailEntry?.value;
  if (!value || typeof value !== "object" || !Array.isArray((value as { variants?: unknown }).variants)) {
    return null;
  }
  const variants = (value as { variants: unknown[] }).variants
    .map((variant) => (variant && typeof variant === "object" ? variant as Record<string, unknown> : null))
    .filter((variant): variant is Record<string, unknown> => variant != null);
  const preferred = variants.find((variant) => variant.name === "full") ?? variants[0];
  const width = preferred ? preferred.width : undefined;
  const height = preferred ? preferred.height : undefined;
  if (!isFinitePositiveNumber(width) || !isFinitePositiveNumber(height)) {
    return null;
  }
  return { width, height };
}

function readCanvasMediaDimensionsFromUrl(url: string, contentType: string): Promise<CanvasMediaDimensions | null> {
  const normalizedContentType = contentType.trim().toLowerCase();
  if (normalizedContentType.startsWith("image/")) {
    return new Promise<CanvasMediaDimensions | null>((resolve) => {
      const image = new Image();
      image.onload = () => {
        resolve(
          image.naturalWidth > 0 && image.naturalHeight > 0
            ? { width: image.naturalWidth, height: image.naturalHeight }
            : null,
        );
      };
      image.onerror = () => resolve(null);
      image.src = url;
    });
  }
  if (normalizedContentType.startsWith("video/")) {
    return new Promise<CanvasMediaDimensions | null>((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.muted = true;
      video.playsInline = true;
      video.onloadedmetadata = () => {
        resolve(
          video.videoWidth > 0 && video.videoHeight > 0
            ? { width: video.videoWidth, height: video.videoHeight }
            : null,
        );
        video.removeAttribute("src");
        video.load();
      };
      video.onerror = () => {
        resolve(null);
        video.removeAttribute("src");
        video.load();
      };
      video.src = url;
    });
  }
  return Promise.resolve(null);
}

function fitCanvasMediaFrame(dimensions: CanvasMediaDimensions): { width: number; height: number } {
  const sourceWidth = Math.max(1, dimensions.width);
  const sourceHeight = Math.max(1, dimensions.height);
  let scale = Math.min(
    CANVAS_MEDIA_FRAME_MAX_WIDTH / sourceWidth,
    CANVAS_MEDIA_FRAME_MAX_HEIGHT / sourceHeight,
  );
  if (!Number.isFinite(scale) || scale <= 0) {
    scale = 1;
  }
  let width = sourceWidth * scale;
  let height = sourceHeight * scale;
  const minScale = Math.max(
    CANVAS_MEDIA_FRAME_MIN_WIDTH / width,
    CANVAS_MEDIA_FRAME_MIN_HEIGHT / height,
    1,
  );
  width *= minScale;
  height *= minScale;
  return {
    width: Math.round(width),
    height: Math.round(height),
  };
}

function canvasMediaNodeStyle(
  dimensions: CanvasMediaDimensions,
  chromeHeight = 0,
): CSSProperties {
  const frame = fitCanvasMediaFrame(dimensions);
  return {
    width: frame.width,
    height: frame.height + chromeHeight,
  };
}

function snapshotCanvasNodeLayout(node: WorkspaceCanvasNode): CanvasNodeLayoutSnapshot {
  return {
    id: node.id,
    position: { x: node.position.x, y: node.position.y },
    style: node.style ? { ...node.style } : undefined,
  };
}

function snapshotCanvasNodeLayouts(nodes: WorkspaceCanvasNode[]): Map<string, CanvasNodeLayoutSnapshot> {
  return new Map(nodes.map((node) => [node.id, snapshotCanvasNodeLayout(node)]));
}

function canvasNodeLayoutEqual(left: CanvasNodeLayoutSnapshot, right: CanvasNodeLayoutSnapshot): boolean {
  return (
    left.position.x === right.position.x &&
    left.position.y === right.position.y &&
    JSON.stringify(left.style ?? null) === JSON.stringify(right.style ?? null)
  );
}

function applyCanvasNodeLayoutSnapshot(
  node: WorkspaceCanvasNode,
  snapshot: CanvasNodeLayoutSnapshot,
): WorkspaceCanvasNode {
  return {
    ...node,
    position: { ...snapshot.position },
    style: snapshot.style ? { ...snapshot.style } : undefined,
  };
}

function applyCanvasNodeChanges(
  changes: NodeChange<WorkspaceCanvasNode>[],
  currentNodes: WorkspaceCanvasNode[],
): WorkspaceCanvasNode[] {
  const nextNodes = applyNodeChanges(changes, currentNodes);
  const resizedByNodeId = new Map<string, { width?: number; height?: number }>();
  for (const change of changes) {
    if (
      change.type !== "dimensions" ||
      !change.dimensions ||
      (!change.setAttributes && typeof change.resizing !== "boolean")
    ) {
      continue;
    }
    const current = resizedByNodeId.get(change.id) ?? {};
    const shouldMirrorWidth =
      change.setAttributes === true ||
      change.setAttributes === "width" ||
      (!change.setAttributes && typeof change.resizing === "boolean");
    const shouldMirrorHeight =
      change.setAttributes === true ||
      change.setAttributes === "height" ||
      (!change.setAttributes && typeof change.resizing === "boolean");
    if (shouldMirrorWidth) {
      current.width = change.dimensions.width;
    }
    if (shouldMirrorHeight) {
      current.height = change.dimensions.height;
    }
    resizedByNodeId.set(change.id, current);
  }
  if (resizedByNodeId.size === 0) {
    return nextNodes;
  }
  return nextNodes.map((node) => {
    const resized = resizedByNodeId.get(node.id);
    if (!resized) {
      return node;
    }
    return {
      ...node,
      style: {
        ...node.style,
        ...(typeof resized.width === "number" ? { width: resized.width } : {}),
        ...(typeof resized.height === "number" ? { height: resized.height } : {}),
      },
    };
  });
}

function canvasNodeRenderedWidth(node: WorkspaceCanvasNode): number {
  const styleWidth = node.style?.width;
  if (typeof node.width === "number" && Number.isFinite(node.width)) {
    return node.width;
  }
  if (typeof styleWidth === "number" && Number.isFinite(styleWidth)) {
    return styleWidth;
  }
  const kind = canvasEntityKindForNode(node);
  return canvasEntityDefaults[kind].width;
}

function canvasNodeRenderedHeight(node: WorkspaceCanvasNode): number {
  const styleHeight = node.style?.height;
  if (typeof node.height === "number" && Number.isFinite(node.height)) {
    return node.height;
  }
  if (typeof styleHeight === "number" && Number.isFinite(styleHeight)) {
    return styleHeight;
  }
  const kind = canvasEntityKindForNode(node);
  return canvasEntityDefaults[kind].height;
}

function canvasInlineAgentResultNodePosition(
  result: CanvasInlineAgentResult,
  nodes: WorkspaceCanvasNode[],
): { x: number; y: number } {
  const sourceNodeId = result.sourceNodeId?.trim();
  const sourceNode = sourceNodeId
    ? nodes.find((node) => node.id === sourceNodeId && !isCanvasInlineAgentResultNode(node))
    : null;
  if (sourceNode) {
    return {
      x: sourceNode.position.x + canvasNodeRenderedWidth(sourceNode) + 24,
      y: sourceNode.position.y,
    };
  }
  return {
    x: result.flowPosition.x + 34,
    y: result.flowPosition.y + 30,
  };
}

function normalizedWheelDeltaY(event: ReactWheelEvent): number {
  if (event.deltaMode === 1) {
    return event.deltaY * 16;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * 800;
  }
  return event.deltaY;
}

function normalizedWheelDeltaX(event: ReactWheelEvent): number {
  if (event.deltaMode === 1) {
    return event.deltaX * 16;
  }
  if (event.deltaMode === 2) {
    return event.deltaX * 800;
  }
  return event.deltaX;
}

function shouldLetCanvasHandleWheel(event: ReactWheelEvent): boolean {
  return event.metaKey || event.getModifierState("Meta");
}

function handleNestedCanvasWheel(event: ReactWheelEvent) {
  if (shouldLetCanvasHandleWheel(event)) {
    event.preventDefault();
    return;
  }
  const scroller = event.currentTarget;
  event.stopPropagation();
  event.preventDefault();
  scroller.scrollTop += normalizedWheelDeltaY(event);
  scroller.scrollLeft += normalizedWheelDeltaX(event);
}

function canvasEntityKindForNode(node: WorkspaceCanvasNode): CanvasEntityKind {
  if (node.type === "entity" && isCanvasChatNode(node)) {
    return "chat";
  }
  if (node.type === "asset" || node.type === "note" || node.type === "chat" || node.type === "entity" || node.type === "generatedImage" || node.type === "prompt") {
    return node.type;
  }
  return "file";
}

function migrateLegacyCanvasNodeToEntityCard(node: WorkspaceCanvasNode): WorkspaceCanvasNode {
  if (node.type === CANVAS_INLINE_AGENT_RESULT_NODE_TYPE && canvasChatSessionId(node.data)) {
    const sessionId = canvasChatSessionId(node.data);
    const title = node.data.label || node.data.entityTitle || "Agent response";
    return {
      ...node,
      type: "chat",
      data: {
        ...node.data,
        entityType: "center.chat",
        entityId: sessionId,
        entityTitle: title,
        entitySubtitle: chatEntitySubtitle(node.data) || node.data.entitySubtitle || "Chat",
        entityPath: node.data.entityPath || buildWorkspaceChatsPath(sessionId),
      },
    };
  }
  if (node.type === "file" && node.data.fileId) {
    const entityNode = makeEntityNode({
      entity: workspaceFileToEntityReference({
        id: node.data.fileId,
        fileName: node.data.fileName || node.data.label || node.data.fileId,
        contentType: node.data.contentType || "application/octet-stream",
        size: node.data.size ?? 0,
      }),
      position: node.position,
    });
    return {
      ...node,
      type: "entity",
      style: { ...entityNode.style, ...node.style },
      data: { ...node.data, ...entityNode.data },
    };
  }
  if (node.type === "asset" && node.data.assetId) {
    const kind = readAssetKind(node.data.assetKind) ?? "object";
    const imageFileIds = node.data.imageFileIds ?? node.data.referenceFileIds ?? [];
    const title = node.data.assetName || node.data.label || node.data.assetId;
    const entityNode = makeEntityNode({
      entity: {
        id: `center.asset:${node.data.assetId}`,
        entityType: "center.asset",
        entityId: node.data.assetId,
        kind: "asset",
        handle: workspaceEntityHandleFromTitle(title, node.data.assetId),
        title,
        subtitle: formatAssetKind(kind),
        path: buildWorkspaceAssetsPath(node.data.assetId),
        text: node.data.assetDescription,
        metadata: {
          kind,
          imageFileIds,
          referenceImageFileIds: node.data.referenceImageFileIds ?? node.data.referenceFileIds ?? [],
        },
      },
      position: node.position,
    });
    return {
      ...node,
      type: "entity",
      style: { ...entityNode.style, ...node.style },
      data: { ...node.data, ...entityNode.data },
    };
  }
  if (node.type === "chat" && canvasChatSessionId(node.data)) {
    const sessionId = canvasChatSessionId(node.data);
    const title = node.data.label || node.data.entityTitle || "Agent chat";
    const entityNode = makeEntityNode({
      entity: {
        id: `center.chat:${sessionId}`,
        entityType: "center.chat",
        entityId: sessionId,
        kind: "chat",
        handle: workspaceEntityHandleFromTitle(title, sessionId),
        title,
        subtitle: chatEntitySubtitle(node.data) || node.data.entitySubtitle || "Chat",
        path: node.data.entityPath || buildWorkspaceChatsPath(sessionId),
        text: node.data.lastMessage || node.data.prompt,
        updatedAt: node.data.updatedAt,
        metadata: {
          status: node.data.chatStatus,
        },
      },
      position: node.position,
    });
    return {
      ...node,
      type: "chat",
      style: { ...entityNode.style, ...node.style },
      data: { ...node.data, ...entityNode.data },
    };
  }
  if (node.type === "entity" && canvasChatSessionId(node.data)) {
    return {
      ...node,
      type: "chat",
    };
  }
  if (node.type === "prompt") {
    return {
      ...node,
      type: "note",
      data: {
        ...node.data,
        label: node.data.promptSourceLabel || node.data.label || "Canvas note",
        note: node.data.prompt || node.data.note || "",
      },
    };
  }
  return node;
}

function withCanvasNodeDefaultPresentation(node: WorkspaceCanvasNode): WorkspaceCanvasNode {
  const normalizedNode = migrateLegacyCanvasNodeToEntityCard(node);
  if (isCanvasInlineAgentResultNode(normalizedNode)) {
    return {
      ...normalizedNode,
      dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    };
  }
  if (normalizedNode.style?.width != null || normalizedNode.style?.height != null) {
    return {
      ...normalizedNode,
      dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    };
  }
  return {
    ...normalizedNode,
    dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    style: {
      ...normalizedNode.style,
      ...canvasNodeDefaultStyle(canvasEntityKindForNode(normalizedNode)),
    },
  };
}

function isCanvasPendingUploadNode(node: Pick<WorkspaceCanvasNode, "data">): boolean {
  return node.data.uploadStatus === "uploading" && !node.data.fileId;
}

function persistCanvasNode(node: WorkspaceCanvasNode): WorkspaceCanvasNode | null {
  const presentedNode = withCanvasNodeDefaultPresentation(node);
  if (isCanvasPendingUploadNode(presentedNode)) {
    return null;
  }
  const {
    localPreviewUrl: _localPreviewUrl,
    uploadStatus: _uploadStatus,
    uploadProgress: _uploadProgress,
    uploadError: _uploadError,
    ...data
  } = presentedNode.data ?? {};
  return {
    id: presentedNode.id,
    type: presentedNode.type,
    position: {
      x: presentedNode.position.x,
      y: presentedNode.position.y,
    },
    ...(presentedNode.style ? { style: { ...presentedNode.style } } : {}),
    data: data as WorkspaceCanvasNodeData,
    ...(typeof presentedNode.width === "number" && Number.isFinite(presentedNode.width)
      ? { width: presentedNode.width }
      : {}),
    ...(typeof presentedNode.height === "number" && Number.isFinite(presentedNode.height)
      ? { height: presentedNode.height }
      : {}),
  };
}

function persistCanvasNodes(nodes: readonly WorkspaceCanvasNode[]): WorkspaceCanvasNode[] {
  return nodes.flatMap((node) => {
    const persisted = persistCanvasNode(node);
    return persisted ? [persisted] : [];
  });
}

type CanvasNodeSelectionState = {
  reactFlowSelected: boolean;
  entitySelected: boolean;
  selected: boolean;
};

function canvasNodeSelectionState(reactFlowSelected: boolean, entitySelected: boolean): CanvasNodeSelectionState {
  return {
    reactFlowSelected,
    entitySelected,
    selected: reactFlowSelected || entitySelected,
  };
}

function canvasNodeSelectionBorder(selectionState: CanvasNodeSelectionState) {
  if (selectionState.reactFlowSelected) {
    return "1px solid color-mix(in srgb, var(--workspace-accent-purple) 34%, var(--workspace-border-strong) 66%)";
  }

  if (selectionState.entitySelected) {
    return "1px solid color-mix(in srgb, var(--workspace-accent-purple) 20%, var(--workspace-border-strong) 80%)";
  }

  return "1px solid rgba(82, 82, 91, 0.52)";
}

function canvasNodeSelectionShadow(selectionState: CanvasNodeSelectionState) {
  if (selectionState.reactFlowSelected) {
    return selectionState.entitySelected
      ? "0 0 0 2px var(--workspace-accent-purple-soft), inset 0 0 0 1px color-mix(in srgb, var(--workspace-accent-purple) 18%, transparent), 0 10px 22px rgba(0, 0, 0, 0.26)"
      : "0 0 0 2px var(--workspace-accent-purple-soft), 0 10px 22px rgba(0, 0, 0, 0.26)";
  }

  if (selectionState.entitySelected) {
    return "0 0 0 1px color-mix(in srgb, var(--workspace-accent-purple) 10%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--workspace-accent-purple) 12%, transparent), 0 8px 18px rgba(0, 0, 0, 0.22)";
  }

  return "0 8px 18px rgba(0, 0, 0, 0.2)";
}

function canvasNodeStyle(kind: CanvasEntityKind, selectionState: CanvasNodeSelectionState): CSSProperties {
  const defaults = canvasEntityDefaults[kind];
  return {
    position: "relative",
    minWidth: defaults.minWidth,
    minHeight: defaults.minHeight,
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "0.36rem",
    padding: "0.5rem",
    borderRadius: "0.42rem",
    border: canvasNodeSelectionBorder(selectionState),
    outline: "none",
    background: "linear-gradient(180deg, rgba(39, 39, 42, 0.96), rgba(24, 24, 27, 0.96))",
    color: "var(--workspace-text)",
    boxShadow: canvasNodeSelectionShadow(selectionState),
    cursor: "grab",
  };
}

function canvasChatNodeStyle(selectionState: CanvasNodeSelectionState): CSSProperties {
  return {
    ...canvasNodeStyle("chat", selectionState),
    gap: 0,
    padding: 0,
    border: selectionState.selected ? canvasNodeSelectionBorder(selectionState) : "1px solid rgba(148, 163, 184, 0.17)",
    background: "transparent",
    boxShadow: selectionState.selected
      ? canvasNodeSelectionShadow(selectionState)
      : "0 0 0 1px rgba(255, 255, 255, 0.023), 0 10px 22px rgba(0, 0, 0, 0.18)",
  };
}

function useCanvasNodeSelectionState(selection: SelectionDescriptor, reactFlowSelected: boolean) {
  const selectionContext = useOptionalSelection();
  return canvasNodeSelectionState(reactFlowSelected, selectionContext?.isSelected(selection.key) ?? false);
}

function CanvasEntityNodeSelectionRing({ selectionState }: { selectionState: CanvasNodeSelectionState }) {
  if (!selectionState.selected) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 1,
        pointerEvents: "none",
        borderRadius: "0.58rem",
        border: canvasNodeSelectionBorder(selectionState),
        boxShadow: canvasNodeSelectionShadow(selectionState),
      }}
    />
  );
}

function CanvasEntityActionDecorations({
  node,
  selected,
}: {
  node: WorkspaceCanvasNode;
  selected: boolean;
}) {
  const actionContext = useContext(CanvasNodeActionContext);
  const actions = actionContext?.getActions(node) ?? [];
  if (!selected || actions.length === 0) {
    return null;
  }
  return (
    <NodeToolbar isVisible position={Position.Bottom} align="start" offset={8}>
      <div
        className="nodrag nopan"
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: "0.28rem",
          padding: "0.24rem",
          border: "1px solid rgba(82, 82, 91, 0.72)",
          borderRadius: "0.48rem",
          background: "rgba(24, 24, 27, 0.96)",
          boxShadow: "0 10px 24px rgba(0, 0, 0, 0.32)",
        }}
      >
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            aria-label={action.label}
            title={action.title ?? action.label}
            disabled={action.disabled}
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (!action.disabled) {
                action.onSelect();
              }
            }}
            style={{
              display: "grid",
              width: "1.85rem",
              height: "1.85rem",
              placeItems: "center",
              border: "1px solid transparent",
              borderRadius: "0.38rem",
              background: action.disabled ? "rgba(39, 39, 42, 0.48)" : "rgba(63, 63, 70, 0.72)",
              color: action.disabled ? "var(--workspace-text-subtle)" : "var(--workspace-text)",
              cursor: action.disabled ? "not-allowed" : "pointer",
            }}
          >
            {action.icon}
          </button>
        ))}
      </div>
    </NodeToolbar>
  );
}

function CanvasConnectionHandle({
  nodeId,
  type,
  position,
}: {
  nodeId: string;
  type: "source" | "target";
  position: Position;
}) {
  const { incomingNodeIds, outgoingNodeIds } = useContext(CanvasConnectionContext);
  const isConnected = type === "target" ? incomingNodeIds.has(nodeId) : outgoingNodeIds.has(nodeId);
  if (!isConnected) {
    return null;
  }
  return <Handle type={type} position={position} />;
}

function WorkspaceCanvasFileNode({ id, data, selected }: NodeProps<WorkspaceCanvasNode>) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const {
    beginCanvasInteraction,
    endCanvasInteraction,
    isInteracting,
    isMetaPressed,
    resetImageNodeAspectRatio,
  } = useContext(CanvasInteractionContext);
  const detailLevel = useCanvasCardDetailLevel();
  const lightboxModalInstanceId = useId();
  const lightboxModalId = useMemo(
    () => `workspace.canvas.file-node.lightbox.${lightboxModalInstanceId.replace(/:/g, "")}`,
    [lightboxModalInstanceId],
  );
  const lightboxModal = useModal(lightboxModalId, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const label = data.fileName || data.label || "File";
  const localPreviewUrl = data.localPreviewUrl?.trim() ?? "";
  const isUploading = data.uploadStatus === "uploading";
  const isUploadError = data.uploadStatus === "error";
  const canShowThumbnail =
    typeof data.contentType === "string" &&
    (
      Boolean(data.fileId) ||
      localPreviewUrl !== ""
    ) &&
    (data.contentType.toLowerCase().startsWith("image/") || data.contentType.toLowerCase().startsWith("video/")) &&
    typeof data.size === "number";
  const lightboxFile = canShowThumbnail
    && data.fileId
    ? {
        id: data.fileId,
        fileName: label,
        contentType: data.contentType!,
        size: data.size!,
      }
    : null;
  const activeLightboxFileId = lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "";
  useWorkspaceFileLightboxRenderer({
    modalId: lightboxModalId,
    modal: lightboxModal,
    file: activeLightboxFileId && lightboxFile?.id === activeLightboxFileId ? lightboxFile : null,
    files: lightboxFile ? [lightboxFile] : [],
    fileIndex: lightboxFile && lightboxFile.id === activeLightboxFileId ? 0 : -1,
    onNavigateFile: (file) => {
      lightboxModal.replace({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
    },
    navigate: navigateWorkspacePath,
    currentFolder: WORKSPACE_FILES_ROOT_FOLDER,
  });
  const selection = nodeSelectionDescriptor({ id, type: "file", position: { x: 0, y: 0 }, data }, null);
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const toolbarNode: WorkspaceCanvasNode = { id, type: "file", position: { x: 0, y: 0 }, data };
  const canResetAspectRatio = canvasFileNodeDimensions(
    {
      contentType: data.contentType ?? "",
      entityMetadata: undefined,
    },
    data,
  ) != null;
  const keepAspectRatio = canResetAspectRatio && !isMetaPressed;
  const showPreviewOnly = canShowThumbnail && localPreviewUrl !== "" && (isUploading || Boolean(data.fileId));
  const fileNodeRootStyle: CSSProperties = showPreviewOnly
    ? {
        ...canvasNodeStyle("file", selectionState),
        padding: 0,
        gap: 0,
        overflow: "hidden",
        background: "transparent",
        border: selectionState.selected ? canvasNodeSelectionBorder(selectionState) : "1px solid rgba(148, 163, 184, 0.17)",
        boxShadow: selectionState.selected
          ? canvasNodeSelectionShadow(selectionState)
          : "0 0 0 1px rgba(255, 255, 255, 0.023), 0 10px 22px rgba(0, 0, 0, 0.18)",
      }
    : canvasNodeStyle("file", selectionState);
  const handleFileNodePointerDownCapture = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.currentTarget.draggable = Boolean(data.fileId) && event.altKey;
      if (!data.fileId || !event.altKey) {
        return;
      }
      event.stopPropagation();
    },
    [data.fileId],
  );
  const handleFileNodeMouseDownCapture = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      event.currentTarget.draggable = Boolean(data.fileId) && event.altKey;
      if (!data.fileId || !event.altKey) {
        return;
      }
      event.stopPropagation();
    },
    [data.fileId],
  );
  const handleFileNodePointerUpCapture = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.draggable = false;
  }, []);
  const handleFileNodeMouseUpCapture = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    event.currentTarget.draggable = false;
  }, []);
  const handleFileNodeDragStart = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!data.fileId || !event.altKey) {
        event.preventDefault();
        return;
      }
      writeWorkspaceEntityDragData(event.dataTransfer, {
        entity: { entityType: "center.file", entityId: data.fileId },
        label,
        path: buildWorkspaceFilePath(data.fileId),
        text: data.contentType,
        source: "workspace.canvas.file-node",
      });
      event.dataTransfer.effectAllowed = "copyMove";
    },
    [data.contentType, data.fileId, label],
  );
  const handleFileNodeDragEnd = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.currentTarget.draggable = false;
    clearWorkspaceEntityDragData();
  }, []);
  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} ${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      data-center-entity-type={data.fileId ? "center.file" : undefined}
      data-center-entity-id={data.fileId}
      {...selectionDataAttributes(selection)}
      draggable={Boolean(data.fileId)}
      onPointerDownCapture={handleFileNodePointerDownCapture}
      onMouseDownCapture={handleFileNodeMouseDownCapture}
      onPointerUpCapture={handleFileNodePointerUpCapture}
      onMouseUpCapture={handleFileNodeMouseUpCapture}
      onDragStart={handleFileNodeDragStart}
      onDragEnd={data.fileId ? handleFileNodeDragEnd : undefined}
      onDoubleClick={(event) => {
        if ((event.metaKey || event.getModifierState("Meta")) && canResetAspectRatio) {
          event.preventDefault();
          event.stopPropagation();
          resetImageNodeAspectRatio(id);
          return;
        }
        if (!lightboxFile) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        lightboxModal.open({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: lightboxFile.id });
      }}
      style={fileNodeRootStyle}
    >
      <CanvasEntityActionDecorations node={toolbarNode} selected={selectionState.reactFlowSelected} />
      <NodeResizer
        minWidth={canvasEntityDefaults.file.minWidth}
        minHeight={canvasEntityDefaults.file.minHeight}
        isVisible={selectionState.reactFlowSelected}
        keepAspectRatio={keepAspectRatio}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      {showPreviewOnly ? (
        <div
          className={isUploading || isUploadError ? "nodrag nopan" : undefined}
          style={{
            position: "relative",
            minWidth: 0,
            minHeight: 0,
            height: "100%",
            overflow: "hidden",
            borderRadius: "inherit",
            opacity: isUploadError ? 0.68 : isUploading ? 0.82 : 1,
            background: "rgba(2, 6, 23, 0.3)",
          }}
        >
          <WorkspaceFileTileVisual
            fileId={data.fileId || `canvas-upload:${id}`}
            fileName={label}
            contentType={data.contentType!}
            size={data.size!}
            iconScale={1.3}
            isAuthReady={isAuthReady}
            isAuthenticated={isAuthenticated}
            directPreviewUrl={localPreviewUrl || undefined}
            frame="bare"
            previewVariant={isInteracting ? "small" : "full"}
            videoMode="player"
          />
          {isUploading || isUploadError ? (
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "0.4rem",
                right: "0.4rem",
                bottom: "0.4rem",
                height: "0.22rem",
                borderRadius: "999px",
                background: isUploadError ? "rgba(127, 29, 29, 0.5)" : "rgba(15, 23, 42, 0.72)",
                overflow: "hidden",
                boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.06)",
              }}
            >
              <div
                style={{
                  width: data.uploadProgress == null ? "35%" : `${Math.round(Math.min(1, Math.max(0, data.uploadProgress)) * 100)}%`,
                  height: "100%",
                  borderRadius: "999px",
                  background: isUploadError ? "rgba(248, 113, 113, 0.92)" : "var(--workspace-accent-cyan)",
                  transition: "width 120ms ease-out",
                }}
              />
            </div>
          ) : null}
        </div>
      ) : canShowThumbnail ? (
        <div style={{ display: "grid", gridTemplateRows: "minmax(0, 1fr) auto", gap: "0.4rem", minWidth: 0, minHeight: 0, height: "100%" }}>
          <div
            className="nodrag nopan"
            style={{
              position: "relative",
              minWidth: 0,
              minHeight: 0,
              overflow: "hidden",
              borderRadius: "0.46rem",
              border: "1px solid rgba(82, 82, 91, 0.42)",
              background: "rgba(2, 6, 23, 0.38)",
            }}
          >
            <WorkspaceFileTileVisual
              fileId={data.fileId || `canvas-upload:${id}`}
              fileName={label}
              contentType={data.contentType!}
              size={data.size!}
              iconScale={1.3}
              isAuthReady={isAuthReady}
              isAuthenticated={isAuthenticated}
              directPreviewUrl={localPreviewUrl || undefined}
              frame="bare"
              previewVariant={isInteracting ? "small" : "full"}
              videoMode="player"
            />
            {isUploadError ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(127, 29, 29, 0.3)",
                }}
              />
            ) : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.42rem", minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: "1 1 auto" }}>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.78rem", fontWeight: 640 }}>
                {label}
              </div>
              {data.assetName ? (
                <div style={{ color: "var(--workspace-text-subtle)", fontSize: "0.66rem", marginTop: "0.08rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {data.assetName}
                </div>
              ) : null}
            </div>
            <div className="nodrag nopan" style={{ color: "var(--workspace-text-subtle)", fontSize: "0.66rem", cursor: "default", flex: "0 0 auto" }}>
              {isUploadError ? "Failed" : formatFileSize(data.size)}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: "0.38rem", minWidth: 0 }}>
            <FiFile size={15} aria-hidden style={{ flex: "0 0 auto", color: "var(--workspace-text-muted)" }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.78rem", fontWeight: 640 }}>
                {label}
              </div>
              {data.assetName ? (
                <div style={{ color: "var(--workspace-text-subtle)", fontSize: "0.66rem", marginTop: "0.08rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {data.assetName}
                </div>
              ) : null}
            </div>
          </div>
          {detailLevel !== "compact" && detailLevel !== "micro" ? (
            <div className="nodrag nopan" style={{ color: "var(--workspace-text-subtle)", fontSize: "0.66rem", cursor: "default" }}>
              {formatFileSize(data.size)}
            </div>
          ) : null}
        </>
      )}
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

function formatAssetKind(kind: WorkspaceAssetKind | undefined): string {
  switch (kind) {
    case "character":
      return "Character";
    case "environment":
      return "Environment";
    case "object":
      return "Asset";
    default:
      return "Asset";
  }
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function readAssetKind(value: unknown): WorkspaceAssetKind | undefined {
  return value === "character" || value === "environment" || value === "object" ? value : undefined;
}

function workspaceEntityHandleFromTitle(title: string, fallback: string): string {
  const handle = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.:/-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return handle || fallback;
}

function workspaceAssetToEntityReference(asset: WorkspaceAsset): WorkspaceEntityReference {
  return {
    id: `center.asset:${asset.id}`,
    entityType: "center.asset",
    entityId: asset.id,
    kind: "asset",
    handle: workspaceEntityHandleFromTitle(asset.name, asset.id),
    title: asset.name,
    subtitle: formatAssetKind(asset.kind),
    path: buildWorkspaceAssetsPath(asset.id),
    text: asset.description,
    updatedAt: asset.updatedAt,
    metadata: {
      kind: asset.kind,
      imageFileIds: asset.imageFileIds,
      referenceImageFileIds: asset.referenceImageFileIds ?? [],
    },
  };
}

function workspaceFileToEntityReference(
  file: Pick<WorkspaceFileListEntry, "id" | "fileName" | "contentType" | "size" | "entityMetadata">,
): WorkspaceEntityReference {
  return {
    id: `center.file:${file.id}`,
    entityType: "center.file",
    entityId: file.id,
    kind: "file",
    handle: workspaceEntityHandleFromTitle(file.fileName, file.id),
    title: file.fileName,
    subtitle: file.contentType,
    path: buildWorkspaceFilePath(file.id),
    metadata: {
      fileName: file.fileName,
      contentType: file.contentType,
      size: file.size,
      ...(file.entityMetadata ? { entityMetadata: file.entityMetadata } : {}),
    },
  };
}

function canvasFileNodeDimensions(
  file: Pick<WorkspaceFileListEntry, "contentType" | "entityMetadata"> | null | undefined,
  data: Pick<WorkspaceCanvasNodeData, "contentType" | "imageWidth" | "imageHeight" | "entityMetadata">,
): CanvasMediaDimensions | null {
  const contentType = (file?.contentType || data.contentType || "").trim().toLowerCase();
  if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
    return null;
  }
  if (isFinitePositiveNumber(data.imageWidth) && isFinitePositiveNumber(data.imageHeight)) {
    return { width: data.imageWidth, height: data.imageHeight };
  }
  const nestedEntityMetadata =
    data.entityMetadata && typeof data.entityMetadata === "object" && !Array.isArray(data.entityMetadata)
      ? (data.entityMetadata as { entityMetadata?: unknown }).entityMetadata
      : data.entityMetadata;
  return (
    readCanvasImageMetadataDimensions(file?.entityMetadata) ??
    readCanvasImageMetadataDimensions(nestedEntityMetadata)
  );
}

function canvasImageFileNodeStyle(
  file: Pick<WorkspaceFileListEntry, "contentType" | "entityMetadata"> | null | undefined,
  data: Pick<WorkspaceCanvasNodeData, "contentType" | "imageWidth" | "imageHeight" | "entityMetadata">,
  chromeHeight = 0,
): CSSProperties | null {
  const dimensions = canvasFileNodeDimensions(file, data);
  return dimensions ? canvasMediaNodeStyle(dimensions, chromeHeight) : null;
}

function canvasFileNodeChromeHeight(data: Pick<WorkspaceCanvasNodeData, "uploadStatus">): number {
  return data.uploadStatus === "uploading" ? 0 : CANVAS_UPLOAD_NODE_CHROME_HEIGHT;
}

function canvasNodeUsesDefaultSize(node: WorkspaceCanvasNode): boolean {
  const kind = canvasEntityKindForNode(node);
  const defaults = canvasEntityDefaults[kind];
  const width = typeof node.style?.width === "number" ? node.style.width : undefined;
  const height = typeof node.style?.height === "number" ? node.style.height : undefined;
  if (width == null || height == null) {
    return true;
  }
  return Math.abs(width - defaults.width) < 1 && Math.abs(height - defaults.height) < 1;
}

function canvasAssetImageSelectionOrigin(asset: WorkspaceAsset): SelectionOrigin {
  const owningLabel = asset.name.trim() || "Asset";
  return {
    screen: "Canvas",
    surface: "Asset image grid",
    owningEntityType: "center.asset",
    owningEntityId: asset.id,
    owningLabel,
    groupKey: `workspace.canvas:${asset.id}:images`,
    groupLabel: `Canvas / ${owningLabel} / Images`,
  };
}

function workspaceEntityReferenceFromDragData(
  dragData: WorkspaceEntityDragData,
  assetsById: Map<string, WorkspaceAsset>,
  filesById: Map<string, WorkspaceFileListEntry>,
): WorkspaceEntityReference {
  const entityType = normalizeWorkspaceEntityType(dragData.entity.entityType);
  const entityId = dragData.entity.entityId;
  if (entityType === "center.asset") {
    const asset = assetsById.get(entityId);
    if (asset) {
      return workspaceAssetToEntityReference(asset);
    }
  }
  if (entityType === "center.file") {
    const file = filesById.get(entityId);
    if (file) {
      return workspaceFileToEntityReference(file);
    }
  }
  const title = dragData.label || entityId;
  let kind: WorkspaceEntityReference["kind"] = "workspace";
  if (entityType === "center.file") {
    kind = "file";
  } else if (entityType === "center.asset") {
    kind = "asset";
  } else if (entityType === "center.chat") {
    kind = "chat";
  }
  return {
    id: `${entityType}:${entityId}`,
    entityType,
    entityId,
    kind,
    handle: workspaceEntityHandleFromTitle(title, entityId),
    title,
    path: dragData.path,
    text: dragData.text,
  };
}

function canvasEntityCardData(
  data: WorkspaceCanvasNodeData,
  assetsById: Map<string, WorkspaceAsset>,
  filesById: Map<string, WorkspaceFileListEntry>,
): {
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
} {
  const metadata = data.entityMetadata ?? {};
  const title = data.entityTitle || data.label || data.entityHandle || "Entity";
  const entityType = data.entityType ?? "";
  if (isWorkspaceChatEntityType(entityType) || data.sessionId) {
    const generatedImages = data.generatedImages ?? [];
    const thumbnailFiles = generatedImages
      .map((image) => {
        const fileId = image.fileId?.trim();
        if (!fileId) {
          return null;
        }
        const file = filesById.get(fileId);
        return {
          id: fileId,
          fileName: file?.fileName || image.fileName || `Generated image ${fileId.slice(0, 8)}`,
          contentType: file?.contentType || image.contentType || "image/png",
          size: file?.size ?? image.size ?? 0,
        };
      })
      .filter((file): file is { id: string; fileName: string; contentType: string; size: number } => file != null);
    const sessionId = canvasChatSessionId(data);
    const subtitle = chatEntitySubtitle(data) || data.entitySubtitle || data.entityKind || "Chat";
    return {
      rendererId: "builtin-entity-card-chat",
      title,
      subtitle,
      status: data.chatStatus,
      body: data.lastError || data.lastMessage || data.prompt || data.entityText,
      path: data.entityPath || (sessionId ? buildWorkspaceChatsPath(sessionId) : undefined),
      data: {
        ...metadata,
        thumbnailFiles,
        chatStatus: data.chatStatus,
        messageCount: data.messageCount,
        generatedImageCount: data.generatedImageCount,
        model: data.model,
        sessionId,
        lastMessage: data.lastMessage,
        chatPreviewMessages: data.chatPreviewMessages,
        lastError: data.lastError,
        prompt: data.prompt,
      },
    };
  }
  if (entityType === "center.asset" || data.assetId) {
    const assetId = data.assetId || data.entityId || "";
    const asset = assetId ? assetsById.get(assetId) : undefined;
    const imageFileIds = asset?.imageFileIds ?? data.imageFileIds ?? readStringArray(metadata.imageFileIds);
    const referenceImageFileIds = uniqueStringList(
      asset?.referenceImageFileIds ?? data.referenceImageFileIds ?? metadata.referenceImageFileIds,
    ).filter((id) => imageFileIds.includes(id));
    const thumbnailFileIds = [
      ...referenceImageFileIds,
      ...imageFileIds.filter((fileId) => !referenceImageFileIds.includes(fileId)),
    ];
    const thumbnailFiles = thumbnailFileIds
      .map((fileId) => filesById.get(fileId))
      .filter((file): file is WorkspaceFileListEntry => file != null);
    const kind = asset?.kind ?? data.assetKind ?? readAssetKind(metadata.kind);
    const selectedReferenceCount = referenceImageFileIds.length;
    const referenceSummary = selectedReferenceCount > 0
      && selectedReferenceCount <= 8
      ? ` · ${selectedReferenceCount} selected`
      : "";
    return {
      rendererId: "builtin-entity-card-asset",
      title: asset?.name || data.assetName || title,
      subtitle: `${formatAssetKind(kind)}${referenceSummary}`,
      body: asset?.description || data.assetDescription || data.entityText,
      path: data.entityPath,
      data: {
        ...metadata,
        kind,
        description: asset?.description || data.assetDescription || data.entityText,
        imageFileIds,
        referenceImageFileIds,
        thumbnailFiles,
      },
    };
  }
  if (entityType === "center.file" || data.fileId) {
    const fileId = data.fileId || data.entityId || "";
    const file = fileId ? filesById.get(fileId) : undefined;
    const fileName = file?.fileName || data.fileName || title;
    const contentType = file?.contentType || data.contentType || data.entitySubtitle || "application/octet-stream";
    const size = file?.size ?? data.size ?? 0;
    const normalizedContentType = contentType?.toLowerCase() ?? "";
    const thumbnailFiles = fileId && (normalizedContentType.startsWith("image/") || normalizedContentType.startsWith("video/"))
      ? [{
          id: fileId,
          fileName,
          contentType,
          size,
        }]
      : [];
    return {
      rendererId: "builtin-entity-card-file",
      title: fileName,
      subtitle: contentType,
      body: data.entityText,
      path: data.entityPath,
      data: {
        ...metadata,
        contentType,
        fileName,
        size,
        ...(typeof data.localPreviewUrl === "string" && data.localPreviewUrl.trim()
          ? { directPreviewUrl: data.localPreviewUrl.trim() }
          : {}),
        ...(thumbnailFiles.length > 0 ? { thumbnailFiles } : {}),
      },
    };
  }
  if (entityType === "center.document") {
    return {
      rendererId: "builtin-entity-card-document",
      title,
      subtitle: data.entitySubtitle,
      body: data.entityText,
      path: data.entityPath,
      data: metadata,
    };
  }
  return {
    rendererId: `builtin-entity-card-${data.entityKind || "workspace"}`,
    title,
    subtitle: data.entitySubtitle || data.entityKind || data.entityType || "Workspace entity",
    body: data.entityText,
    path: data.entityPath,
    data: metadata,
  };
}

function canvasAssetDataForAttachment(asset: WorkspaceAsset): WorkspaceCanvasNodeData {
  const entity = workspaceAssetToEntityReference(asset);
  return {
    label: asset.name,
    entityType: entity.entityType,
    entityId: entity.entityId,
    entityKind: entity.kind,
    entityHandle: entity.handle,
    entityTitle: entity.title,
    entitySubtitle: entity.subtitle,
    entityPath: entity.path,
    entityText: entity.text,
    entityMetadata: entity.metadata,
    assetId: asset.id,
    assetKind: asset.kind,
    assetName: asset.name,
    assetDescription: asset.description,
    imageFileIds: asset.imageFileIds,
    referenceImageFileIds: asset.referenceImageFileIds ?? [],
  };
}

function hydrateCanvasPromptAttachment(
  attachment: WorkspaceComposerAttachment,
  assetsById: Map<string, WorkspaceAsset>,
  filesById: Map<string, WorkspaceFileListEntry>,
): WorkspaceComposerAttachment {
  if (attachment.kind !== "entity" || attachment.entity.entityType !== "center.asset") {
    return attachment;
  }
  const asset = assetsById.get(attachment.entity.entityId);
  if (!asset) {
    return attachment;
  }
  const entity = workspaceAssetToEntityReference(asset);
  return {
    ...attachment,
    entity,
    transform: attachment.transform ?? defaultWorkspaceComposerEntityTransform(entity),
    card: canvasEntityCardData(canvasAssetDataForAttachment(asset), assetsById, filesById),
  };
}

function WorkspaceCanvasAssetNode({ id, data, selected }: NodeProps<WorkspaceCanvasNode>) {
  const detailLevel = useCanvasCardDetailLevel();
  const label = data.assetName || data.label || "Asset";
  const referenceCount = data.referenceFileIds?.length ?? data.imageFileIds?.length ?? 0;
  const imageCount = data.imageFileIds?.length ?? referenceCount;
  const selectedReferenceCount = referenceCount <= 8 ? referenceCount : 0;
  const referenceLabel = imageCount > selectedReferenceCount
    ? `${selectedReferenceCount}/${imageCount} selected`
    : selectedReferenceCount > 0
      ? `${selectedReferenceCount} reference${selectedReferenceCount === 1 ? "" : "s"}`
      : imageCount > 0
        ? `${imageCount} image${imageCount === 1 ? "" : "s"}`
        : "0 references";
  const { beginCanvasInteraction, endCanvasInteraction } = useContext(CanvasInteractionContext);
  const selection = nodeSelectionDescriptor({ id, type: "asset", position: { x: 0, y: 0 }, data }, null);
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const toolbarNode: WorkspaceCanvasNode = { id, type: "asset", position: { x: 0, y: 0 }, data };
  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} ${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      {...selectionDataAttributes(selection)}
      style={canvasNodeStyle("asset", selectionState)}
    >
      <CanvasEntityActionDecorations node={toolbarNode} selected={selectionState.reactFlowSelected} />
      <NodeResizer
        minWidth={canvasEntityDefaults.asset.minWidth}
        minHeight={canvasEntityDefaults.asset.minHeight}
        isVisible={selectionState.reactFlowSelected}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", minWidth: 0 }}>
        <FiImage size={15} aria-hidden style={{ flex: "0 0 auto", color: "var(--workspace-text-muted)" }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.78rem", fontWeight: 640 }}>
            {label}
          </div>
          <div style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem", marginTop: "0.15rem" }}>
            {formatAssetKind(data.assetKind)} · {referenceLabel}
          </div>
        </div>
      </div>
      {detailLevel !== "compact" && detailLevel !== "micro" ? (
        <div className="nodrag nopan" style={{ color: "var(--workspace-text-muted)", fontSize: "0.7rem", lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: detailLevel === "expanded" ? 4 : 2, WebkitBoxOrient: "vertical", cursor: "default" }}>
        {data.assetDescription || "Use this as a visual reference for canvas prompts."}
        </div>
      ) : null}
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

function CanvasEntityAssetFilterDecoration({
  asset,
  suppressCanvasSelection,
  chromeVisible,
}: {
  asset: WorkspaceAsset;
  suppressCanvasSelection: () => void;
  chromeVisible?: boolean;
}) {
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const { filesById, queryResultById, refreshAssetImageFilters } = useContext(CanvasEntityCardContext);
  const placements = asset.imageFilterPlacements ?? [];
  const [activeFilterId, setActiveFilterId] = useState<string | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [prompt, setPrompt] = useState("Group by setting");
  const [isWorking, setIsWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const filesInAssetById = useMemo(
    () =>
      new Map(
        asset.imageFileIds
          .map((fileId) => filesById.get(fileId))
          .filter((file): file is WorkspaceFileListEntry => file != null)
          .map((file) => [file.id, file] as const),
      ),
    [asset.imageFileIds, filesById],
  );
  const imageFiles = useMemo(() => [...filesInAssetById.values()], [filesInAssetById]);
  const imageSelectionOrigin = useMemo(() => canvasAssetImageSelectionOrigin(asset), [asset]);

  async function createFilter(nextPromptInput: string, placement?: WorkspaceAssetImageFilterPlacement) {
    const nextPrompt = nextPromptInput.trim();
    if (!nextPrompt || isWorking || asset.imageFileIds.length === 0) {
      return;
    }
    setIsWorking(true);
    setError(null);
    setMessage(placement ? "Updating filter..." : "Creating filter...");
    try {
      const result = (await runAction({
        action: "center.workspace.assets.imageFilters.generate",
        opts: {
          assetId: asset.id,
          prompt: nextPrompt,
          placementId: placement?.id,
          selectedImageFileIds: asset.imageFileIds,
        },
      })) as { placement?: WorkspaceAssetImageFilterPlacement | null };
      setMessage("Refreshing filter results...");
      await refreshAssetImageFilters();
      if (result.placement?.id) {
        setActiveFilterId(result.placement.id);
      }
      if (!placement) {
        setIsComposerOpen(false);
      } else {
        setPrompt(nextPrompt);
      }
      setMessage(placement ? "Filter updated." : "Filter ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMessage(null);
    } finally {
      setIsWorking(false);
    }
  }

  async function rerunFilter(placement: WorkspaceAssetImageFilterPlacement) {
    if (isWorking) {
      return;
    }
    setIsWorking(true);
    setError(null);
    setMessage("Rerunning filter...");
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.run",
        opts: {
          assetId: asset.id,
          placementId: placement.id,
          force: true,
        },
      });
      setMessage("Refreshing filter results...");
      await refreshAssetImageFilters();
      setMessage("Filter updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMessage(null);
    } finally {
      setIsWorking(false);
    }
  }

  async function deleteFilter(placement: WorkspaceAssetImageFilterPlacement) {
    if (isWorking) {
      return;
    }
    setIsWorking(true);
    setError(null);
    setMessage("Deleting filter...");
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.delete",
        opts: {
          assetId: asset.id,
          placementId: placement.id,
        },
      });
      setActiveFilterId(null);
      await refreshAssetImageFilters();
      setMessage("Filter deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMessage(null);
    } finally {
      setIsWorking(false);
    }
  }

  const openFilterEntity = useCallback(
    (placement: WorkspaceAssetImageFilterPlacement) => {
      if (!openEntityModal) {
        return;
      }
      openEntityModal({
        entityType: WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
        entityId: buildWorkspaceAssetImageFilterEntityId({
          assetId: asset.id,
          placementId: placement.id,
        }),
      });
    },
    [asset.id, openEntityModal],
  );

  return (
    <WorkspaceUiProvider
      placementPath={WORKSPACE_UI_PLACEMENTS.canvasAssetImages}
      appearance="canvas"
      thumbnailSize={{ defaultValue: 1, min: 0.75, max: 1.65, step: 0.05 }}
    >
      <WorkspaceAssetImageFilterPanel
        ariaLabel="Canvas asset image filters"
        leadingLabel={asset.name}
        placements={placements}
        queryResultById={queryResultById}
        imageFiles={imageFiles}
        activeFilterId={activeFilterId}
        onActiveFilterIdChange={setActiveFilterId}
        prompt={prompt}
        onPromptChange={setPrompt}
        isComposerOpen={isComposerOpen}
        onComposerOpenChange={setIsComposerOpen}
        isWorking={isWorking}
        message={message}
        error={error}
        onCreateOrUpdateFilter={createFilter}
        onRerunFilter={rerunFilter}
        onDeleteFilter={deleteFilter}
        onOpenFilterEntity={openEntityModal ? openFilterEntity : undefined}
        filterActionsVisible={false}
        baseTabs={[
          {
            id: "all",
            label: "All",
            active: activeFilterId == null,
            onSelect: () => setActiveFilterId(null),
          },
        ]}
        trailingControls={<WorkspaceDefaultUiControls sizeAriaLabel="Canvas asset thumbnail size" />}
        chromeVisible={chromeVisible}
        density="compact"
        stopCanvasEvents
        lightboxModalId={`workspace.canvas.asset.${asset.id}.images.lightbox`}
        style={{ flex: "1 1 auto", height: "100%", minHeight: 0 }}
        resultStyle={{
          overflowY: "auto",
          overscrollBehavior: "contain",
          paddingRight: 0,
        }}
        selectionOrigin={imageSelectionOrigin}
        onEntitySelectStart={suppressCanvasSelection}
      />
    </WorkspaceUiProvider>
  );
}

function WorkspaceCanvasNoteNode({ id, data, selected }: NodeProps<WorkspaceCanvasNode>) {
  const detailLevel = useCanvasCardDetailLevel();
  const { beginCanvasInteraction, endCanvasInteraction } = useContext(CanvasInteractionContext);
  const selection = nodeSelectionDescriptor({ id, type: "note", position: { x: 0, y: 0 }, data }, null);
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const toolbarNode: WorkspaceCanvasNode = { id, type: "note", position: { x: 0, y: 0 }, data };
  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} ${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      {...selectionDataAttributes(selection)}
      style={canvasNodeStyle("note", selectionState)}
    >
      <CanvasEntityActionDecorations node={toolbarNode} selected={selectionState.reactFlowSelected} />
      <NodeResizer
        minWidth={canvasEntityDefaults.note.minWidth}
        minHeight={canvasEntityDefaults.note.minHeight}
        isVisible={selectionState.reactFlowSelected}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      <div style={{ fontSize: "0.82rem", fontWeight: 650 }}>{data.label || "Note"}</div>
      {detailLevel !== "micro" ? (
        <div className="nodrag nopan" style={{ color: "var(--workspace-text-muted)", fontSize: "0.76rem", lineHeight: 1.4, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: detailLevel === "expanded" ? 5 : 2, WebkitBoxOrient: "vertical", cursor: "text" }}>
          {data.note || "Empty"}
        </div>
      ) : null}
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

function WorkspaceCanvasEntityNode({ id, data, selected }: NodeProps<WorkspaceCanvasNode>) {
  const detailLevel = useCanvasCardDetailLevel();
  const viewportZoom = useCanvasZoom();
  const { assetsById, filesById } = useContext(CanvasEntityCardContext);
  const {
    suppressReactFlowSelectionForNestedEntity,
    beginCanvasInteraction,
    endCanvasInteraction,
    isInteracting,
    isMetaPressed,
    resetImageNodeAspectRatio,
  } = useContext(CanvasInteractionContext);
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const lightboxModalInstanceId = useId();
  const lightboxModalId = useMemo(
    () => `workspace.canvas.entity-node.lightbox.${lightboxModalInstanceId.replace(/:/g, "")}`,
    [lightboxModalInstanceId],
  );
  const lightboxModal = useModal(lightboxModalId, {
    clearParamKeys: WORKSPACE_FILE_LIGHTBOX_PARAM_KEYS,
  });
  const card = canvasEntityCardData(data, assetsById, filesById);
  const [isNodeHovered, setIsNodeHovered] = useState(false);
  const assetId = data.assetId || (data.entityType === "center.asset" ? data.entityId : "");
  const asset = assetId ? assetsById.get(assetId) : undefined;
  const hasAssetFilterControls = asset != null && asset.imageFileIds.length > 0;
  const selection = nodeSelectionDescriptor({ id, type: "entity", position: { x: 0, y: 0 }, data }, null);
  const toolbarNode: WorkspaceCanvasNode = { id, type: "entity", position: { x: 0, y: 0 }, data };
  const nodeStyle: CSSProperties = {
    minWidth: canvasEntityDefaults.entity.minWidth,
    minHeight: canvasEntityDefaults.entity.minHeight,
    height: "100%",
    position: "relative",
    outline: "none",
    color: "var(--workspace-text)",
    cursor: "grab",
  };
  const cardWrapperStyle: CSSProperties = {
    height: "100%",
    minWidth: 0,
    minHeight: 0,
    overflow: "hidden",
  };
  const cardData = hasAssetFilterControls
    ? { ...(card.data ?? {}), thumbnailFiles: [] }
    : card.data;
  const entityFileId = (data.fileId || (data.entityType === "center.file" ? data.entityId : "") || "").trim();
  const entityFile = entityFileId ? filesById.get(entityFileId) : undefined;
  const entityFileName = entityFile?.fileName || data.fileName || data.entityTitle || data.label || entityFileId || "File";
  const entityFileContentType = entityFile?.contentType || data.contentType || data.entitySubtitle || "";
  const entityFileSize = entityFile?.size ?? data.size ?? 0;
  const entityLightboxFile: WorkspaceFileLightboxFile | null =
    entityFileId &&
    (entityFileContentType.toLowerCase().startsWith("image/") ||
      entityFileContentType.toLowerCase().startsWith("video/"))
      ? {
          id: entityFileId,
          fileName: entityFileName,
          contentType: entityFileContentType,
          size: entityFileSize,
          entityMetadata: data.entityMetadata,
        }
      : null;
  const keepAspectRatio =
    data.entityType === "center.file" &&
    canvasFileNodeDimensions(entityFile, data) != null &&
    !isMetaPressed;
  const activeLightboxFileId = lightboxModal.getParam(WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM)?.trim() ?? "";
  useWorkspaceFileLightboxRenderer({
    modalId: lightboxModalId,
    modal: lightboxModal,
    file: activeLightboxFileId && entityLightboxFile?.id === activeLightboxFileId ? entityLightboxFile : null,
    files: entityLightboxFile ? [entityLightboxFile] : [],
    fileIndex: entityLightboxFile && entityLightboxFile.id === activeLightboxFileId ? 0 : -1,
    onNavigateFile: (file) => {
      lightboxModal.replace({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: file.id });
    },
    navigate: navigateWorkspacePath,
    currentFolder: WORKSPACE_FILES_ROOT_FOLDER,
  });
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const showCanvasEntityChrome = selectionState.selected || isNodeHovered;
  const handleEntityDoubleClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if ((event.metaKey || event.getModifierState("Meta")) && data.entityType === "center.file" && canvasFileNodeDimensions(entityFile, data) != null) {
        event.preventDefault();
        event.stopPropagation();
        resetImageNodeAspectRatio(id);
        return;
      }
      if (!data.entityType || !data.entityId) {
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target?.closest(
          "button,input,textarea,select,[contenteditable='true'],.nodrag,.nopan",
        )
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (entityLightboxFile) {
        lightboxModal.open({ [WORKSPACE_FILE_LIGHTBOX_FILE_ID_PARAM]: entityLightboxFile.id });
        return;
      }
      if (!openEntityModal) {
        return;
      }
      openEntityModal({
        entityType: data.entityType,
        entityId: data.entityId,
      });
    },
    [data, entityFile, entityLightboxFile, id, lightboxModal.open, openEntityModal, resetImageNodeAspectRatio],
  );
  const handleEntityPointerDownCapture = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.altKey) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(".center-workspace-entity-card-shell")) {
      return;
    }
    event.stopPropagation();
  }, []);
  const handleEntityMouseDownCapture = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (!event.altKey) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(".center-workspace-entity-card-shell")) {
      return;
    }
    event.stopPropagation();
  }, []);
  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} ${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      {...selectionDataAttributes(selection)}
      onPointerEnter={() => setIsNodeHovered(true)}
      onPointerLeave={() => setIsNodeHovered(false)}
      onPointerDownCapture={handleEntityPointerDownCapture}
      onMouseDownCapture={handleEntityMouseDownCapture}
      onDoubleClickCapture={handleEntityDoubleClick}
      style={nodeStyle}
    >
      <CanvasEntityNodeSelectionRing selectionState={selectionState} />
      <CanvasEntityActionDecorations node={toolbarNode} selected={selectionState.reactFlowSelected} />
      <NodeResizer
        minWidth={canvasEntityDefaults.entity.minWidth}
        minHeight={canvasEntityDefaults.entity.minHeight}
        isVisible={selectionState.reactFlowSelected}
        keepAspectRatio={keepAspectRatio}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      <div style={cardWrapperStyle}>
        <WorkspaceEntityCardWidget
          entityType={data.entityType}
          entityId={data.entityId}
          rendererId={card.rendererId}
          title={card.title}
          subtitle={card.subtitle}
          status={card.status}
          body={detailLevel === "compact" || detailLevel === "micro" || hasAssetFilterControls ? undefined : card.body}
          path={card.path}
          data={cardData}
          dragRequiresAlt
          interactive={false}
          viewportZoom={viewportZoom}
          headerClassName={CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}
          onThumbnailSelectStart={suppressReactFlowSelectionForNestedEntity}
          previewVariant={isInteracting ? "small" : "full"}
          videoPlaybackMode="player"
          decorations={
            hasAssetFilterControls && asset ? (
              <CanvasEntityAssetFilterDecoration
                asset={asset}
                suppressCanvasSelection={suppressReactFlowSelectionForNestedEntity}
                chromeVisible={showCanvasEntityChrome}
              />
            ) : null
          }
        />
      </div>
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

function canvasChatOutputCardFile(card: CanvasChatOutputCard): WorkspaceFileLightboxFile | null {
  const entityType = normalizeWorkspaceEntityType(card.entity.entityType);
  if (entityType !== "center.file") {
    return null;
  }
  const data = card.data ?? {};
  const thumbnailFiles = Array.isArray(data.thumbnailFiles) ? data.thumbnailFiles : [];
  const thumbnail = thumbnailFiles
    .map(asRecord)
    .find((file) => typeof file?.id === "string" && file.id.trim() === card.entity.entityId);
  const fileName =
    (typeof thumbnail?.fileName === "string" && thumbnail.fileName.trim()) ||
    (typeof data.fileName === "string" && data.fileName.trim()) ||
    card.title ||
    "Workspace file";
  const contentType =
    (typeof thumbnail?.contentType === "string" && thumbnail.contentType.trim()) ||
    (typeof data.contentType === "string" && data.contentType.trim()) ||
    card.subtitle ||
    "application/octet-stream";
  const size =
    typeof thumbnail?.size === "number" && Number.isFinite(thumbnail.size)
      ? thumbnail.size
      : typeof data.size === "number" && Number.isFinite(data.size)
        ? data.size
        : 0;
  return {
    id: card.entity.entityId,
    fileName,
    contentType,
    size,
  };
}

function navigateWorkspacePath(pathname: string, search?: string) {
  if (typeof window === "undefined") {
    return;
  }
  window.history.pushState({}, "", `${pathname}${search ?? ""}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function CanvasEntityOutputGalleryDecoration({
  cards,
  queryViews,
}: {
  cards: CanvasChatOutputCard[];
  queryViews: CenterQueryViewData[];
}) {
  const connectedEntitiesView = useMemo(() => canvasChatOutputCardsQueryView(cards), [cards]);
  const windows = [
    ...(connectedEntitiesView ? [connectedEntitiesView] : []),
    ...queryViews.filter((view) => queryViewItemCount(view) > 0),
  ];
  if (windows.length === 0) {
    return null;
  }

  return (
    <div
      className="nodrag nopan nowheel"
      aria-label="Chat result views"
      onWheelCapture={handleNestedCanvasWheel}
      style={{
        position: "absolute",
        left: "calc(100% + 0.6rem)",
        top: 0,
        display: "grid",
        gap: "0.55rem",
        width: "14rem",
        maxHeight: "min(32rem, calc(100vh - 7rem))",
        overflow: "visible",
        overscrollBehavior: "contain",
        zIndex: 24,
      }}
    >
      {windows.map((viewData, index) => (
        <CanvasEntityQueryPreviewDecoration
          key={`${viewData.title ?? "view"}:${index}:${queryViewItemCount(viewData)}`}
          viewData={viewData}
        />
      ))}
    </div>
  );
}

function WorkspaceCanvasChatNode({ id, data, selected, width, height }: NodeProps<WorkspaceCanvasNode>) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const status = data.chatStatus ?? "idle";
  const lod = useCanvasLod();
  const viewportZoom = useCanvasZoom();
  const chatFontScale = canvasUiFontScaleForViewportZoom(viewportZoom);
  const { beginCanvasInteraction, endCanvasInteraction } = useContext(CanvasInteractionContext);
  const assistantStreamContext = useContext(CanvasAssistantStreamContext);
  const consumedAssistantSidRef = useRef<string | null>(null);
  const sessionId = canvasChatSessionId(data);
  const liveStreamState = sessionId ? assistantStreamContext?.streamStatesBySessionId.get(sessionId) ?? null : null;
  const sessionQueryOpts = useMemo(() => ({ chatId: sessionId, includeSession: true as const }), [sessionId]);
  const [followupPolling, setFollowupPolling] = useState(false);
  const queryRefetchInterval = followupPolling || status === "running" || status === "idle" ? 2500 : undefined;
  const sessionQueryOptions = useMemo(
    () => ({
      enabled: isAuthReady && isAuthenticated && Boolean(sessionId),
      refetchInterval: queryRefetchInterval,
    }),
    [isAuthReady, isAuthenticated, queryRefetchInterval, sessionId],
  );
  const sessionQuery = useActionQuery<
    "center.workspace.chats.get",
    { chatId: string; includeSession: true },
    WorkspaceAgentSessionGetPayload
  >(
    "center.workspace.chats.get",
    sessionQueryOpts,
    sessionQueryOptions,
  );
  const session = normalizeAgentSessions(sessionQuery.data?.session ? [sessionQuery.data.session] : [])[0] ?? null;
  const queryViews = useMemo(
    () => dedupeQueryViews([
      ...collectQueryViewsFromArtifacts(data.streamingOutputArtifacts),
      ...collectQueryViewsInAgentSession(session),
    ]),
    [data.streamingOutputArtifacts, session],
  );
  const [pendingUserMessage, setPendingUserMessage] = useState<AgentChatMessage | null>(null);
  const [isSubmittingMessage, setIsSubmittingMessage] = useState(false);
  const [composerModel, setComposerModel] = useState(
    () => session?.model ?? data.model ?? DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  );
  const chatMessages = useMemo(
    () => canvasChatPanelMessages(session, data),
    [data, session],
  );
  const hasLatestAssistantReply = useMemo(
    () => hasAssistantReplyAfterLatestUserMessage(chatMessages),
    [chatMessages],
  );
  const sessionToolCalls = useMemo(
    () => canvasToolCallsFromSessionEvents(session?.events),
    [session?.events],
  );
  const liveToolCalls = liveStreamState?.toolCalls ?? [];
  const displayedStreamingText = hasLatestAssistantReply ? "" : liveStreamState?.text ?? "";
  const displayedStreamingToolCalls = liveToolCalls.length > 0 ? liveToolCalls : sessionToolCalls;
  const sessionOutputCards = useMemo(
    () => (session ? collectCanvasChatOutputCardsInSession(session) : []),
    [session],
  );
  const outputCards = useMemo(
    () => dedupeCanvasChatOutputCards([
      ...canvasChatOutputCardsForData(data),
      ...sessionOutputCards,
    ]),
    [data.chatOutputCards, data.generatedImages, data.streamingOutputArtifacts, sessionOutputCards],
  );
  const selection = useMemo(
    () => nodeSelectionDescriptor({ id, type: "chat", position: { x: 0, y: 0 }, data }, null),
    [data, id],
  );
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const toolbarNode = useMemo<WorkspaceCanvasNode>(
    () => ({ id, type: "chat", position: { x: 0, y: 0 }, data }),
    [data, id],
  );
  const title = session?.title?.trim() || data.entityTitle || data.label || "Agent chat";
  const isAssistantBusy =
    isSubmittingMessage ||
    liveStreamState?.isStreaming === true ||
    (session?.status === "running" && !hasLatestAssistantReply) ||
    (!session && status === "running" && !hasLatestAssistantReply);
  const openEntityRoleView = useOpenWorkspaceEntityRoleView();
  const hasChatSettingsRoleView = useWorkspaceEntityRoleViewAvailable({
    role: "settings",
    entityType: "center.chat",
  });
  const canvasChatSettingsContext = useMemo<AgentSettingsPanelProps>(
    () => ({
      model: composerModel,
      creditLimitUsd: "",
      availableTools: session?.tools ?? [],
      enabledToolNames: (session?.tools ?? []).map((tool) => tool.name),
      isBusy: isAssistantBusy,
      onModelChange: setComposerModel,
      onCreditLimitChange: () => {},
      onToggleTool: () => {},
    }),
    [composerModel, isAssistantBusy, session?.tools],
  );
  useWorkspaceEntityRoleViewRenderer<AgentSettingsPanelProps>({
    id: `workspace.canvas.chat.settings:${id}`,
    role: "settings",
    entityTypes: ["center.chat"],
    render: (context: WorkspaceEntityRoleViewRenderContext<AgentSettingsPanelProps>) => {
      if (context.entity.entityId !== sessionId) {
        return null;
      }
      return <AgentSettingsPanel {...canvasChatSettingsContext} onBackToDetails={context.close} />;
    },
  });
  const composerSize = canvasChatComposerSize(width, height);
  const lowLodSummary = useMemo(
    () => canvasChatLowLodSummaryText({ status, messages: chatMessages, session, data }),
    [chatMessages, data, session, status],
  );
  useEffect(() => {
    const sid = data.assistantSid?.trim() ?? "";
    if (!assistantStreamContext || !sessionId || sid === "" || consumedAssistantSidRef.current === sid) {
      return;
    }
    const shouldAttach =
      liveStreamState?.isStreaming !== true &&
      (session == null || session.status === "running" || status === "running");
    if (!shouldAttach) {
      return;
    }
    consumedAssistantSidRef.current = sid;
    assistantStreamContext.attachAssistantStream(sessionId, sid, data.assistantWsPath);
  }, [
    assistantStreamContext,
    data.assistantSid,
    data.assistantWsPath,
    liveStreamState?.isStreaming,
    session?.status,
    sessionId,
    status,
  ]);
  const handleSubmit = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!sessionId || !trimmed || isSubmittingMessage) {
      return;
    }
    const pendingMessage: AgentChatMessage = {
      id: `canvas-chat-pending:${sessionId}:${Date.now()}`,
      role: "user",
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setPendingUserMessage(pendingMessage);
    setIsSubmittingMessage(true);
    void (async () => {
      try {
        await warmSharedActionStreamWs(resolvePhase1ActionEndpointUrl());
        const response = (await runAction({
          action: "center.workspace.assistant.send",
          opts: {
            threadId: sessionId,
            message: trimmed,
            model: composerModel,
            messageMetadata: {
              launchSurface: "canvas",
              canvasId: assistantStreamContext?.activeCanvasId ?? null,
              canvasNodeId: id,
            },
            workspaceContext: assistantStreamContext?.workspaceContext ?? undefined,
            sources: [
              {
                kind: "canvas.chat",
                data: {
                  canvasId: assistantStreamContext?.activeCanvasId ?? null,
                  nodeId: id,
                  sessionId,
                },
              },
            ],
            related: assistantStreamContext?.activeCanvasId
              ? [{ entityType: "center.canvas", entityId: assistantStreamContext.activeCanvasId }]
              : undefined,
          },
        })) as WorkspaceAssistantSendResponse;
        if (response.sid) {
          assistantStreamContext?.attachAssistantStream(sessionId, response.sid, response.wsPath);
        }
        setFollowupPolling(true);
        assistantStreamContext?.refetchAgentSessions();
        void sessionQuery.refetch();
        window.setTimeout(() => {
          assistantStreamContext?.refetchAgentSessions();
          void sessionQuery.refetch();
        }, 1400);
      } catch (error) {
        console.error("Unable to send canvas chat message.", error);
      } finally {
        setIsSubmittingMessage(false);
      }
    })();
  }, [assistantStreamContext, composerModel, id, isSubmittingMessage, sessionId, sessionQuery]);

  useEffect(() => {
    if (!followupPolling || !session) {
      return;
    }
    if (session.status === "running") {
      return;
    }
    setFollowupPolling(false);
    assistantStreamContext?.refetchAgentSessions();
  }, [assistantStreamContext, followupPolling, session?.status]);

  useEffect(() => {
    if (!pendingUserMessage) {
      return;
    }
    if (chatMessages.some((message) => message.role === "user" && message.text.trim() === pendingUserMessage.text.trim())) {
      setPendingUserMessage(null);
    }
  }, [chatMessages, pendingUserMessage]);

  useEffect(() => {
    setComposerModel(session?.model ?? data.model ?? DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
  }, [data.model, session?.id, session?.model]);

  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} center-canvas-chat-node`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      data-canvas-lod={lod}
      {...selectionDataAttributes(selection)}
      style={canvasChatNodeStyle(selectionState)}
    >
      <CanvasEntityActionDecorations node={toolbarNode} selected={selectionState.reactFlowSelected} />
      <NodeResizer
        minWidth={canvasEntityDefaults.chat.minWidth}
        minHeight={canvasEntityDefaults.chat.minHeight}
        isVisible={selectionState.reactFlowSelected}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      {lod === "low" ? (
        <CanvasChatLowLodSummary
          title={title}
          status={session?.status ?? status}
          summary={lowLodSummary}
          messageCount={chatMessages.length}
        />
      ) : (
        <div style={{ position: "relative", flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden", borderRadius: "inherit", display: "flex", flexDirection: "column", fontSize: `${chatFontScale}rem` }}>
          <div
            className={`${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME} center-canvas-chat-node-titlebar`}
            title="Drag chat node"
            style={{
              display: "flex",
              alignItems: "center",
              background: "var(--workspace-panel, rgba(15, 17, 19, 0.98))",
              color: "var(--workspace-text)",
              fontSize: "0.78em",
              fontWeight: 650,
              lineHeight: 1.2,
              cursor: "grab",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              WebkitBackdropFilter: "blur(10px) saturate(1.18)",
              backdropFilter: "blur(10px) saturate(1.18)",
            }}
          >
            <span style={{ minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
              {title}
            </span>
            {sessionId && hasChatSettingsRoleView && openEntityRoleView ? (
              <button
                type="button"
                className="nodrag nopan"
                aria-label="Open chat settings"
                title="Open chat settings"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  openEntityRoleView({
                    role: "settings",
                    entityType: "center.chat",
                    entityId: sessionId,
                  });
                }}
                style={{
                  display: "grid",
                  width: "1.75em",
                  height: "1.75em",
                  flexShrink: 0,
                  placeItems: "center",
                  border: 0,
                  background: "transparent",
                  color: "var(--workspace-text-muted)",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <FiSettings size="0.92em" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="nodrag nopan" style={{ position: "relative", flex: 1, minWidth: 0, minHeight: 0, overflow: "hidden" }}>
            <AgentChatPanel
              title={title}
              messages={chatMessages}
              pendingUserMessage={pendingUserMessage}
              streamingText={displayedStreamingText}
              streamingToolCalls={displayedStreamingToolCalls}
              isStreaming={isAssistantBusy && !pendingUserMessage}
              inputDisabled={!sessionId}
              inputPlaceholder="Message this chat..."
              composerSize={composerSize}
              model={composerModel}
              onModelChange={setComposerModel}
              messagesClassName="nodrag nopan nowheel"
              onMessagesWheelCapture={handleNestedCanvasWheel}
              scrollStateKey={`canvas-chat:${sessionId || id}`}
              hideHeader
              fontScale={chatFontScale}
              onSubmit={handleSubmit}
            />
          </div>
        </div>
      )}
      <CanvasEntityOutputGalleryDecoration
        cards={outputCards}
        queryViews={queryViews}
      />
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

const MemoizedWorkspaceCanvasFileNode = memo(WorkspaceCanvasFileNode);
const MemoizedWorkspaceCanvasAssetNode = memo(WorkspaceCanvasAssetNode);
const MemoizedWorkspaceCanvasNoteNode = memo(WorkspaceCanvasNoteNode);
const MemoizedWorkspaceCanvasChatNode = memo(WorkspaceCanvasChatNode);
const MemoizedWorkspaceCanvasEntityNode = memo(WorkspaceCanvasEntityNode);
const MemoizedWorkspaceCanvasPromptNode = memo(WorkspaceCanvasPromptNode);

const nodeTypes = {
  file: MemoizedWorkspaceCanvasFileNode,
  asset: MemoizedWorkspaceCanvasAssetNode,
  note: MemoizedWorkspaceCanvasNoteNode,
  chat: MemoizedWorkspaceCanvasChatNode,
  entity: MemoizedWorkspaceCanvasEntityNode,
  generatedImage: MemoizedWorkspaceCanvasFileNode,
  prompt: MemoizedWorkspaceCanvasPromptNode,
  [CANVAS_INLINE_AGENT_RESULT_NODE_TYPE]: MemoizedWorkspaceCanvasChatNode,
};

const workspaceCanvasFlowColorMode: ColorMode = "dark";
const workspaceCanvasFlowBackgroundColor = "#0b0b0d";
const workspaceCanvasFlowGridColor = "rgba(113, 113, 122, 0.14)";
const workspaceCanvasFlowGridGap = 100;

async function createCanvasLocalMediaPreview(file: File): Promise<{
  previewUrl: string | null;
  dimensions: CanvasMediaDimensions | null;
}> {
  const contentType = file.type.trim().toLowerCase();
  if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
    return { previewUrl: null, dimensions: null };
  }
  const previewUrl = URL.createObjectURL(file);
  const dimensions = await readCanvasMediaDimensionsFromUrl(previewUrl, contentType);
  return { previewUrl, dimensions };
}

function makeGeneratedImageNode(input: {
  image: GeneratedCanvasImage;
  sourceNode: WorkspaceCanvasNode;
  position: { x: number; y: number };
}): WorkspaceCanvasNode {
  const fileId = input.image.fileId?.trim();
  if (!fileId) {
    return {
      id: `generated-image:${input.sourceNode.id}:${crypto.randomUUID()}`,
      type: "generatedImage",
      dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
      position: input.position,
      style: canvasNodeDefaultStyle("generatedImage"),
      data: {
        label: input.image.fileName || "Generated image",
        fileName: input.image.fileName || "Generated image",
        contentType: input.image.contentType || "image/png",
        size: input.image.size,
        referenceFileIds: input.image.referenceFileIds ?? input.sourceNode.data.referenceFileIds ?? [],
        prompt: input.image.prompt ?? input.sourceNode.data.prompt,
        model: input.image.model ?? input.sourceNode.data.model,
        sourceChatSessionId: canvasChatSessionId(input.sourceNode.data),
      },
    };
  }
  const entityNode = makeEntityNode({
    entity: workspaceFileToEntityReference({
      id: fileId,
      fileName: input.image.fileName || "Generated image",
      contentType: input.image.contentType || "image/png",
      size: input.image.size ?? 0,
    }),
    position: input.position,
  });
  return {
    ...entityNode,
    id: `generated-image:${input.sourceNode.id}:${crypto.randomUUID()}`,
    data: {
      ...entityNode.data,
      referenceFileIds: input.image.referenceFileIds ?? input.sourceNode.data.referenceFileIds ?? [],
      prompt: input.image.prompt ?? input.sourceNode.data.prompt,
      model: input.image.model ?? input.sourceNode.data.model,
      sourceChatSessionId: canvasChatSessionId(input.sourceNode.data),
    },
  };
}

function makeChatNode(input: {
  sessionId: string;
  title: string;
  prompt: string;
  status: WorkspaceCanvasNodeData["chatStatus"];
  model?: string | null;
  position: { x: number; y: number };
  style?: CSSProperties;
}): WorkspaceCanvasNode {
  return {
    id: `chat:${input.sessionId}`,
    type: "chat",
    dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    position: input.position,
    style: input.style ?? canvasNodeDefaultStyle("chat"),
    data: {
      label: input.title.trim() || "Agent chat",
      sessionId: input.sessionId,
      chatStatus: input.status,
      messageCount: 1,
      model: input.model ?? null,
      prompt: input.prompt,
      lastMessage: input.prompt,
    },
  };
}

function makeEntityNode(input: {
  entity: WorkspaceEntityReference;
  position: { x: number; y: number };
}): WorkspaceCanvasNode {
  const metadata = input.entity.metadata ?? {};
  const imageFileIds = readStringArray(metadata.imageFileIds);
  const referenceImageFileIds = readStringArray(metadata.referenceImageFileIds);
  const assetKind = readAssetKind(metadata.kind);
  const fileName = typeof metadata.fileName === "string" ? metadata.fileName : undefined;
  const contentType = typeof metadata.contentType === "string" ? metadata.contentType : undefined;
  const size = typeof metadata.size === "number" && Number.isFinite(metadata.size) ? metadata.size : undefined;
  const isChatEntity = isWorkspaceChatEntityType(input.entity.entityType);
  const entityStyleKind: CanvasEntityKind = isChatEntity ? "chat" : "entity";
  const fileDimensions =
    input.entity.entityType === "center.file"
      ? canvasFileNodeDimensions(
          {
            contentType: contentType ?? "",
            entityMetadata: metadata.entityMetadata,
          },
          {
            contentType,
            entityMetadata: metadata as Record<string, unknown>,
          },
        )
      : null;
  const fileStyle =
    input.entity.entityType === "center.file"
      ? (fileDimensions ? canvasMediaNodeStyle(fileDimensions) : null)
      : null;
  return {
    id: `entity:${input.entity.entityType}:${input.entity.entityId}:${crypto.randomUUID()}`,
    type: isChatEntity ? "chat" : "entity",
    dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    position: input.position,
    style: fileStyle ?? canvasNodeDefaultStyle(entityStyleKind),
    data: {
      label: input.entity.title,
      entityType: input.entity.entityType,
      entityId: input.entity.entityId,
      entityKind: input.entity.kind,
      entityHandle: input.entity.handle,
      entityTitle: input.entity.title,
      entitySubtitle: input.entity.subtitle,
      entityPath: input.entity.path,
      entityText: input.entity.text,
      entityMetadata: metadata,
      ...(isChatEntity
        ? {
            sessionId: input.entity.entityId,
            chatStatus:
              metadata.status === "idle" ||
              metadata.status === "running" ||
              metadata.status === "complete" ||
              metadata.status === "error"
                ? metadata.status
                : undefined,
          }
        : {}),
      ...(input.entity.entityType === "center.asset"
        ? {
            assetId: input.entity.entityId,
            assetKind,
            assetName: input.entity.title,
            assetDescription: input.entity.text,
            imageFileIds,
            referenceImageFileIds,
            referenceFileIds: referenceImageFileIds,
          }
        : {}),
      ...(input.entity.entityType === "center.file"
        ? {
            fileId: input.entity.entityId,
            fileName: fileName ?? input.entity.title,
            contentType,
            size,
            ...(fileDimensions
              ? {
                  imageWidth: fileDimensions.width,
                  imageHeight: fileDimensions.height,
                }
              : {}),
            referenceFileIds: [input.entity.entityId],
          }
        : {}),
    },
  };
}

function makeUploadingFileNode(input: {
  id: string;
  file: File;
  position: { x: number; y: number };
  previewUrl?: string | null;
  dimensions?: CanvasMediaDimensions | null;
}): WorkspaceCanvasNode {
  const contentType = input.file.type || "application/octet-stream";
  return {
    id: input.id,
    type: "file",
    dragHandle: CANVAS_NODE_DRAG_HANDLE_SELECTOR,
    position: input.position,
    style: input.dimensions
      ? canvasMediaNodeStyle(input.dimensions)
      : canvasNodeDefaultStyle("file"),
    data: {
      label: input.file.name,
      fileName: input.file.name,
      contentType,
      size: input.file.size,
      ...(input.dimensions
        ? {
            imageWidth: input.dimensions.width,
            imageHeight: input.dimensions.height,
          }
        : {}),
      ...(input.previewUrl ? { localPreviewUrl: input.previewUrl } : {}),
      uploadStatus: "uploading",
      uploadProgress: 0,
    },
  };
}

function normalizeAgentSessions(value: unknown): WorkspaceAgentSession[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof (entry as { id?: unknown }).id !== "string" ||
      typeof (entry as { title?: unknown }).title !== "string" ||
      typeof (entry as { kind?: unknown }).kind !== "string" ||
      typeof (entry as { status?: unknown }).status !== "string" ||
      typeof (entry as { createdAt?: unknown }).createdAt !== "string" ||
      typeof (entry as { updatedAt?: unknown }).updatedAt !== "string" ||
      (
        (entry as { messages?: unknown[] }).messages !== undefined &&
        !Array.isArray((entry as { messages?: unknown[] }).messages)
      )
    ) {
      return [];
    }
    const status = (entry as { status: string }).status;
    if (status !== "idle" && status !== "running" && status !== "complete" && status !== "error") {
      return [];
    }
    const messagesRaw = Array.isArray((entry as { messages?: unknown[] }).messages)
      ? (entry as { messages: unknown[] }).messages
      : [];
    const messages: WorkspaceAgentSession["messages"] = messagesRaw.flatMap((message) => {
      if (
        !message ||
        typeof message !== "object" ||
        typeof (message as { id?: unknown }).id !== "string" ||
        typeof (message as { role?: unknown }).role !== "string" ||
        typeof (message as { text?: unknown }).text !== "string" ||
        typeof (message as { createdAt?: unknown }).createdAt !== "string"
      ) {
        return [];
      }
      const role = (message as { role: string }).role;
      if (role !== "system" && role !== "user" && role !== "assistant" && role !== "tool") {
        return [];
      }
      return [{
        id: (message as { id: string }).id,
        role,
        text: (message as { text: string }).text,
        createdAt: (message as { createdAt: string }).createdAt,
        artifacts: Array.isArray((message as { artifacts?: unknown }).artifacts)
          ? (message as { artifacts: unknown[] }).artifacts
          : undefined,
      }];
    });
    return [{
      id: (entry as { id: string }).id,
      title: (entry as { title: string }).title,
      kind: (entry as { kind: string }).kind,
      status,
      trigger:
        (entry as { trigger?: unknown }).trigger &&
        typeof (entry as { trigger?: unknown }).trigger === "object"
          ? {
              source:
                typeof ((entry as { trigger: Record<string, unknown> }).trigger.source) === "string"
                  ? ((entry as { trigger: Record<string, unknown> }).trigger.source as string)
                  : "unknown",
              label:
                typeof ((entry as { trigger: Record<string, unknown> }).trigger.label) === "string"
                  ? ((entry as { trigger: Record<string, unknown> }).trigger.label as string)
                  : undefined,
              entityType:
                typeof ((entry as { trigger: Record<string, unknown> }).trigger.entityType) === "string"
                  ? ((entry as { trigger: Record<string, unknown> }).trigger.entityType as string)
                  : undefined,
              entityId:
                typeof ((entry as { trigger: Record<string, unknown> }).trigger.entityId) === "string"
                  ? ((entry as { trigger: Record<string, unknown> }).trigger.entityId as string)
                  : undefined,
            }
          : { source: "unknown" },
      model:
        typeof (entry as { model?: unknown }).model === "string" ||
        (entry as { model?: unknown }).model == null
          ? ((entry as { model?: string | null }).model ?? null)
          : null,
      createdAt: (entry as { createdAt: string }).createdAt,
      updatedAt: (entry as { updatedAt: string }).updatedAt,
      messages,
      lastError:
        typeof (entry as { lastError?: unknown }).lastError === "string" ||
        (entry as { lastError?: unknown }).lastError == null
          ? ((entry as { lastError?: string | null }).lastError ?? null)
          : null,
        output: (entry as { output?: unknown }).output,
        lastMessagePreview:
          typeof (entry as { lastMessagePreview?: unknown }).lastMessagePreview === "string" ||
          (entry as { lastMessagePreview?: unknown }).lastMessagePreview == null
            ? ((entry as { lastMessagePreview?: string | null }).lastMessagePreview ?? null)
            : null,
        messageCount:
          typeof (entry as { messageCount?: unknown }).messageCount === "number"
            ? (entry as { messageCount: number }).messageCount
            : messages.length,
      }];
  });
}

function chatPreviewMessagesForSession(
  session: WorkspaceAgentSession,
): Array<{ role?: string; text: string }> {
  return session.messages
    .filter((message) => message.role !== "system" && message.role !== "tool" && message.text.trim() !== "")
    .slice(-4)
    .flatMap((message) => {
      const text = chatPreviewText(message.text);
      return text ? [{ role: message.role, text }] : [];
    });
}

function canvasChatPanelMessages(
  session: WorkspaceAgentSession | null,
  data: WorkspaceCanvasNodeData,
): AgentChatMessage[] {
  if (session) {
    return session.messages.flatMap((message): AgentChatMessage[] => {
      if ((message.role !== "user" && message.role !== "assistant") || message.text.trim() === "") {
        return [];
      }
      return [{
        id: message.id,
        role: message.role,
        text: message.text,
        createdAt: message.createdAt,
        artifacts: message.artifacts,
      }];
    });
  }
  const createdAt = data.updatedAt ?? new Date(0).toISOString();
  const previewMessages = data.chatPreviewMessages ?? [];
  if (previewMessages.length > 0) {
    return previewMessages.flatMap((message, index): AgentChatMessage[] => {
      const role = message.role === "assistant" ? "assistant" : "user";
      const text = message.text.trim();
      return text
        ? [{
            id: `canvas-chat-preview:${index}`,
            role,
            text,
            createdAt,
          }]
        : [];
    });
  }
  const fallback = (data.lastMessage || data.prompt || "").trim();
  return fallback
    ? [{
        id: "canvas-chat-preview:fallback",
        role: data.chatStatus === "complete" ? "assistant" : "user",
        text: fallback,
        createdAt,
      }]
    : [];
}

function hasAssistantReplyAfterLatestUserMessage(messages: AgentChatMessage[]): boolean {
  let latestUserIndex = -1;
  let latestAssistantIndex = -1;
  messages.forEach((message, index) => {
    if (message.role === "user") {
      latestUserIndex = index;
      latestAssistantIndex = -1;
      return;
    }
    if (message.role === "assistant" && latestUserIndex >= 0) {
      latestAssistantIndex = index;
    }
  });
  return latestUserIndex >= 0 && latestAssistantIndex > latestUserIndex;
}

function canvasToolCallsFromSessionEvents(
  events: WorkspaceAgentSession["events"] | undefined,
): AgentChatToolCall[] {
  if (!events?.length) {
    return [];
  }
  const calls = new Map<string, AgentChatToolCall & { createdAt?: string }>();
  for (const event of events) {
    const callId = event.callId?.trim();
    if (!callId) {
      continue;
    }
    if (event.type === "tool_call") {
      const existing = calls.get(callId);
      calls.set(callId, {
        requestId: callId,
        name: event.toolName?.trim() || existing?.name || "tool",
        status: existing?.status ?? "running",
        input: event.input,
        output: existing?.output,
        error: existing?.error,
        createdAt: existing?.createdAt || event.createdAt,
      });
      continue;
    }
    if (event.type === "tool_result") {
      const existing = calls.get(callId);
      calls.set(callId, {
        requestId: callId,
        name: event.toolName?.trim() || existing?.name || "tool",
        status: event.isError ? "error" : "completed",
        input: existing?.input,
        output: event.output,
        error: event.isError ? event.output : existing?.error,
        createdAt: existing?.createdAt || event.createdAt,
      });
    }
  }
  return Array.from(calls.values())
    .sort((left, right) => {
      const leftTime = Date.parse(left.createdAt ?? "");
      const rightTime = Date.parse(right.createdAt ?? "");
      if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
        return leftTime - rightTime;
      }
      return left.requestId.localeCompare(right.requestId);
    })
    .map(({ createdAt: _createdAt, ...call }) => call);
}

function canvasChatLowLodSummaryText(input: {
  status: WorkspaceCanvasNodeData["chatStatus"];
  messages: AgentChatMessage[];
  session: WorkspaceAgentSession | null;
  data: WorkspaceCanvasNodeData;
}): string {
  const status = input.session?.status ?? input.status ?? "idle";
  const lastMessage =
    input.messages.length > 0 ? chatPreviewText(input.messages[input.messages.length - 1]?.text) : undefined;
  if (status === "running") {
    return "Working on the latest chat turn.";
  }
  if (status === "error") {
    return input.data.lastMessage || lastMessage || "Needs attention before it can continue.";
  }
  if (lastMessage) {
    return lastMessage;
  }
  if (input.session?.lastMessagePreview) {
    return input.session.lastMessagePreview;
  }
  return "Ready for a message.";
}

function CanvasChatLowLodSummary({
  title,
  status,
  summary,
  messageCount,
}: {
  title: string;
  status: WorkspaceCanvasNodeData["chatStatus"];
  summary: string;
  messageCount: number;
}) {
  const isRunning = status === "running";
  const Icon = isRunning ? FiRefreshCw : FiMessageCircle;
  return (
    <div
      className={`${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME} center-canvas-chat-node-low-lod`}
      data-testid="canvas-chat-lod-low"
      title="Drag chat node"
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: "grid",
        placeItems: "center",
        padding: "1rem",
        textAlign: "center",
        cursor: "grab",
      }}
    >
      <div style={{ display: "grid", justifyItems: "center", gap: "0.42rem", maxWidth: "15rem" }}>
        <Icon
          size={24}
          aria-hidden
          style={{
            color: isRunning ? "var(--workspace-accent)" : "var(--workspace-text-muted)",
          }}
        />
        <div
          style={{
            fontSize: "0.86rem",
            fontWeight: 700,
            lineHeight: 1.2,
            color: "var(--workspace-text)",
            maxWidth: "100%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
        <div
          style={{
            color: "var(--workspace-text-muted)",
            fontSize: "0.72rem",
            lineHeight: 1.35,
            maxWidth: "100%",
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {status ?? "idle"} · {summary}
        </div>
        {messageCount > 0 ? (
          <div
            style={{
              color: "var(--workspace-text-soft)",
              fontSize: "0.64rem",
              lineHeight: 1,
            }}
          >
            {messageCount} message{messageCount === 1 ? "" : "s"}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function chatNodeDataForSession(session: WorkspaceAgentSession): WorkspaceCanvasNodeData {
  let latestMessage: WorkspaceAgentSession["messages"][number] | undefined;
  let visibleMessageCount = 0;
  if (session.messages.length > 0) {
    for (let index = session.messages.length - 1; index >= 0; index -= 1) {
      const message = session.messages[index];
      if (message.role === "system") {
        continue;
      }
      visibleMessageCount += 1;
      latestMessage ??= message;
    }
  } else {
    visibleMessageCount = typeof session.messageCount === "number" ? session.messageCount : 0;
  }
  const generatedImages = collectGeneratedImagesInSession(session);
  const chatOutputCards = collectCanvasChatOutputCardsInSession(session);
  const generatedImageCount =
    generatedImages.length ||
    chatOutputCards.filter((card) => {
      const contentType = canvasChatOutputCardFile(card)?.contentType.toLowerCase() ?? "";
      return contentType.startsWith("image/") || contentType.startsWith("video/");
    }).length;
  return {
    label: session.title.trim() || "Agent chat",
    sessionId: session.id,
    entityType: "center.chat",
    entityId: session.id,
    entityTitle: session.title.trim() || "Agent chat",
    entitySubtitle: chatEntitySubtitle({
      chatStatus: session.status,
      messageCount: visibleMessageCount,
      generatedImageCount,
    }),
    entityPath: buildWorkspaceChatsPath(session.id),
    chatStatus: session.status,
    messageCount: visibleMessageCount,
    model: session.model ?? null,
    lastMessage: chatPreviewText(latestMessage?.text) || session.lastMessagePreview || undefined,
    chatPreviewMessages: chatPreviewMessagesForSession(session),
    lastError: session.lastError ?? null,
    updatedAt: session.updatedAt,
    generatedImageCount,
    generatedImages,
    chatOutputCards,
  };
}

function canvasChatNodeSessionSyncKey(data: WorkspaceCanvasNodeData): string {
  return [
    data.sessionId ?? data.entityId ?? "",
    data.entityTitle ?? data.label ?? "",
    data.chatStatus ?? "",
    data.messageCount ?? "",
    data.model ?? "",
    data.lastMessage ?? "",
    data.lastError ?? "",
    data.updatedAt ?? "",
    data.generatedImageCount ?? "",
    data.generatedImages?.length ?? "",
    data.chatOutputCards?.length ?? "",
  ].join("|");
}

function canvasStateKey(input: {
  title: string;
  nodes: WorkspaceCanvasNode[];
  edges: WorkspaceCanvasEdge[];
  viewport: Viewport;
}): string {
  return JSON.stringify(input);
}

function canvasRevisionKey(input: {
  id: string;
  currentRevisionId?: string | null;
  updatedAt?: string | null;
}): string {
  return `${input.id}:${input.currentRevisionId ?? input.updatedAt ?? ""}`;
}

type CanvasFullState = {
  title: string;
  nodes: WorkspaceCanvasNode[];
  edges: WorkspaceCanvasEdge[];
  viewport: Viewport;
};

function canvasJsonEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function canvasItemMap<TItem extends { id: string }>(items: TItem[]): Map<string, TItem> {
  return new Map(items.map((item) => [item.id, item] as const));
}

function mergeCanvasCollectionById<TItem extends { id: string }>(
  baseItems: TItem[],
  localItems: TItem[],
  remoteItems: TItem[],
): TItem[] | null {
  const baseById = canvasItemMap(baseItems);
  const localById = canvasItemMap(localItems);
  const remoteById = canvasItemMap(remoteItems);
  const nextItems: TItem[] = [];
  const handled = new Set<string>();

  for (const localItem of localItems) {
    const baseItem = baseById.get(localItem.id);
    const remoteItem = remoteById.get(localItem.id);
    handled.add(localItem.id);
    const localChanged = !canvasJsonEqual(localItem, baseItem);
    const remoteChanged = !canvasJsonEqual(remoteItem, baseItem);

    if (remoteChanged && localChanged && !canvasJsonEqual(remoteItem, localItem)) {
      return null;
    }
    if (remoteChanged) {
      if (remoteItem) {
        nextItems.push(remoteItem);
      }
      continue;
    }
    nextItems.push(localItem);
  }

  for (const remoteItem of remoteItems) {
    if (handled.has(remoteItem.id)) {
      continue;
    }
    const baseItem = baseById.get(remoteItem.id);
    const localItem = localById.get(remoteItem.id);
    const localChanged = !canvasJsonEqual(localItem, baseItem);
    const remoteChanged = !canvasJsonEqual(remoteItem, baseItem);
    if (remoteChanged && localChanged && !canvasJsonEqual(remoteItem, localItem)) {
      return null;
    }
    if (remoteChanged) {
      nextItems.push(remoteItem);
    }
  }

  return nextItems;
}

function mergeCanvasScalar<TValue>(
  baseValue: TValue,
  localValue: TValue,
  remoteValue: TValue,
): TValue | null {
  const localChanged = !canvasJsonEqual(localValue, baseValue);
  const remoteChanged = !canvasJsonEqual(remoteValue, baseValue);
  if (localChanged && remoteChanged && !canvasJsonEqual(localValue, remoteValue)) {
    return null;
  }
  return remoteChanged ? remoteValue : localValue;
}

function mergeCanvasStateSafely(input: {
  base: CanvasFullState;
  local: CanvasFullState;
  remote: CanvasFullState;
}): CanvasFullState | null {
  const title = mergeCanvasScalar(input.base.title, input.local.title, input.remote.title);
  if (title == null) {
    return null;
  }
  const nodes = mergeCanvasCollectionById(input.base.nodes, input.local.nodes, input.remote.nodes);
  if (nodes == null) {
    return null;
  }
  const edges = mergeCanvasCollectionById(input.base.edges, input.local.edges, input.remote.edges);
  if (edges == null) {
    return null;
  }
  const localChanged = !canvasJsonEqual(input.local, input.base);
  const viewport = localChanged
    ? input.local.viewport
    : mergeCanvasScalar(input.base.viewport, input.local.viewport, input.remote.viewport);
  if (viewport == null) {
    return null;
  }
  return {
    title,
    nodes,
    edges,
    viewport,
  };
}

type CanvasEntityMentionPopoverState = {
  screen: { x: number; y: number };
  flow: { x: number; y: number };
};

type CanvasEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: { left: number; top: number };
};

function CanvasEntityMentionPopover({
  state,
  onClose,
  onSubmit,
}: {
  state: CanvasEntityMentionPopoverState;
  onClose: () => void;
  onSubmit: (entities: WorkspaceEntityReference[], position: { x: number; y: number }) => void;
}) {
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [mentionState, setMentionState] = useState<CanvasEntityMentionState | null>(null);
  const [selectedEntities, setSelectedEntities] = useState<WorkspaceEntityReference[]>([]);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(mentionState?.match.query ?? null);
  useWorkspaceEntityReferenceStyles();
  const refreshMentionMenu = useCallback((currentEditor: ReturnType<typeof useProseMirrorEditor>) => {
    if (!currentEditor || !editorFrameRef.current) {
      setMentionState(null);
      return;
    }
    const match = readWorkspaceEntityMentionMatch(currentEditor);
    const position = match
      ? getWorkspaceEditorCursorOverlayPosition(currentEditor, editorFrameRef.current, menuRef.current)
      : null;
    setMentionState(match && position ? { match, position } : null);
  }, []);
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor({
    extensions: [
      createPlainTextProseMirrorStarterKitExtension({ allowLists: true }),
      markdownHighlight,
      WorkspaceEntityReferenceMark,
      entityReferenceHighlight.extension,
    ],
    content: "<p></p>",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "center-workspace-canvas-entity-popover-editor ProseMirror",
        "aria-label": "Canvas entity references",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      refreshMentionMenu(currentEditor);
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      refreshMentionMenu(currentEditor);
    },
  });
  useWorkspaceEditorUndoScope({
    id: "workspace.canvas.entity-popover",
    label: "canvas entity reference",
    editor,
    priority: 140,
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    window.requestAnimationFrame(() => {
      editor.chain().focus().run();
    });
  }, [editor]);

  const insertEntity = useCallback(
    (entity: WorkspaceEntityReference) => {
      if (!editor || !mentionState) {
        return;
      }
      insertWorkspaceEntityReferenceInEditor({
        editor,
        match: mentionState.match,
        entity,
      });
      setSelectedEntities((current) => {
        const key = `${entity.entityType}:${entity.entityId}`;
        if (current.some((entry) => `${entry.entityType}:${entry.entityId}` === key)) {
          return current;
        }
        return [...current, entity];
      });
      setMentionState(null);
    },
    [editor, mentionState],
  );

  const submit = useCallback(() => {
    if (selectedEntities.length === 0) {
      return;
    }
    onSubmit(selectedEntities, state.flow);
  }, [onSubmit, selectedEntities, state.flow]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (mentionState) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          entityMentionMenu.setSelectedIndex((index) => index + 1);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          entityMentionMenu.setSelectedIndex((index) => Math.max(0, index - 1));
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        submit();
      }
    },
    [entityMentionMenu, mentionState, onClose, submit],
  );

  return (
    <div
      className="nodrag nopan"
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={onKeyDown}
      style={{
        position: "absolute",
        left: Math.max(12, state.screen.x),
        top: Math.max(12, state.screen.y),
        zIndex: 20,
        width: "min(24rem, calc(100% - 1.5rem))",
        display: "grid",
        gap: "0.55rem",
        padding: "0.65rem",
        border: "1px solid var(--workspace-border-strong)",
        borderRadius: "0.55rem",
        background: "var(--workspace-panel)",
        color: "var(--workspace-text)",
        boxShadow: "0 18px 48px rgba(0, 0, 0, 0.38)",
      }}
      role="dialog"
      aria-label="Add canvas entity references"
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
        <div style={{ minWidth: 0, fontSize: "0.78rem", fontWeight: 700 }}>Add entity references</div>
        <WorkspaceButton type="button" appearance="chrome" size="sm" onClick={onClose} aria-label="Close entity reference popover">
          Close
        </WorkspaceButton>
      </div>
      <div ref={editorFrameRef} style={{ position: "relative" }}>
        <ProseMirrorMarkdownTokenStyles />
        <ProseMirrorEditorContent editor={editor} />
        <WorkspaceEntityReferenceMenu
          query={mentionState?.match.query ?? ""}
          open={mentionState != null}
          selectedIndex={entityMentionMenu.selectedIndex}
          anchor={mentionState?.position ?? null}
          menuRef={menuRef}
          onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
          onSelect={insertEntity}
        />
      </div>
      {selectedEntities.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {selectedEntities.map((entity) => (
            <ContentContextItem key={`${entity.entityType}:${entity.entityId}`} accent="cyan">
              @{entity.handle}
            </ContentContextItem>
          ))}
        </div>
      ) : (
        <div style={{ color: "var(--workspace-text-muted)", fontSize: "0.74rem" }}>
          Type @ to search for documents, chats, files, canvases, widgets, and other entities.
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
        <WorkspaceButton type="button" appearance="chrome" onClick={onClose}>
          Cancel
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="primary" disabled={selectedEntities.length === 0} onClick={submit}>
          Add {selectedEntities.length || ""} node{selectedEntities.length === 1 ? "" : "s"}
        </WorkspaceButton>
      </div>
      <style>{`
        .center-workspace-canvas-entity-popover-editor {
          min-height: 4.8rem;
          max-height: 9rem;
          overflow-y: auto;
          padding: 0.55rem;
          border: 1px solid var(--workspace-border);
          border-radius: 0.45rem;
          background: var(--workspace-surface-elevated);
          color: var(--workspace-text);
          font: inherit;
          font-size: 0.84rem;
          line-height: 1.45;
          outline: none;
        }
        .center-workspace-canvas-entity-popover-editor p {
          margin: 0 0 0.35rem;
        }
        .center-workspace-canvas-entity-popover-editor p:last-child {
          margin-bottom: 0;
        }
      `}</style>
    </div>
  );
}

function WorkspaceCanvasPromptNode({ id, data, selected }: NodeProps<WorkspaceCanvasNode>) {
  const promptContext = useContext(CanvasPromptNodeContext);
  const { beginCanvasInteraction, endCanvasInteraction } = useContext(CanvasInteractionContext);
  const detailLevel = useCanvasCardDetailLevel();
  const selection = nodeSelectionDescriptor({ id, type: "prompt", position: { x: 0, y: 0 }, data }, null);
  const selectionState = useCanvasNodeSelectionState(selection, Boolean(selected));
  const sourceLabel = data.promptSourceLabel || "Canvas node";
  const attachments = [
    ...(data.promptEntityAttachments ?? []).map((attachment) =>
      hydrateCanvasPromptAttachment(
        attachment,
        promptContext?.assetsById ?? new Map(),
        promptContext?.filesById ?? new Map(),
      ),
    ),
    ...canvasReferenceFileAttachments(data.promptSelectedReferenceFileIds ?? [], promptContext?.filesById ?? new Map()),
  ];
  return (
    <div
      className={`${VISUAL_LAB_SELECTABLE_CLASS_NAME} ${CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}`}
      data-selected={selectionState.selected}
      data-react-flow-selected={selectionState.reactFlowSelected}
      data-entity-selected={selectionState.entitySelected}
      {...selectionDataAttributes(selection)}
      aria-label="Canvas prompt"
      style={{
        ...canvasNodeStyle("prompt", selectionState),
        minWidth: canvasEntityDefaults.prompt.minWidth,
        minHeight: canvasEntityDefaults.prompt.minHeight,
        justifyContent: "flex-start",
        gap: "0.7rem",
        overflow: "hidden",
      }}
    >
      <NodeResizer
        minWidth={canvasEntityDefaults.prompt.minWidth}
        minHeight={canvasEntityDefaults.prompt.minHeight}
        isVisible={selectionState.reactFlowSelected}
        handleStyle={CANVAS_NODE_RESIZER_HANDLE_STYLE}
        lineStyle={CANVAS_NODE_RESIZER_LINE_STYLE}
        onResizeStart={beginCanvasInteraction}
        onResizeEnd={endCanvasInteraction}
      />
      <CanvasConnectionHandle nodeId={id} type="target" position={Position.Left} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.65rem" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: "0.86rem", fontWeight: 700 }}>
            Canvas prompt
          </div>
          <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--workspace-text-muted)", fontSize: "0.72rem" }}>
            {sourceLabel}
          </div>
        </div>
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          className="nodrag nopan"
          disabled={data.promptIsSubmitting}
          onClick={() => promptContext?.onClose(id)}
          aria-label="Close canvas prompt"
        >
          Close
        </WorkspaceButton>
      </div>
      <div className="nodrag nopan" style={{ flex: "1 1 auto", minHeight: 0, overflow: "hidden" }}>
        <WorkspaceMessageComposer
          value={data.prompt ?? ""}
          attachments={attachments}
          mode="human"
          placeholder="Write a prompt..."
          isSubmitting={data.promptIsSubmitting}
          errorText={data.promptError ?? null}
          clearOnSubmit={false}
          submitAriaLabel="Run canvas prompt"
          onChange={(prompt) => promptContext?.onPromptChange(id, prompt)}
          onAddAttachment={(attachment) => promptContext?.onAddAttachment(id, attachment)}
          onUpdateAttachment={(attachment) => promptContext?.onUpdateAttachment(id, attachment)}
          onRemoveAttachment={(attachmentId) => promptContext?.onRemoveAttachment(id, attachmentId)}
          onSubmit={(submittedPrompt) => promptContext?.onSubmit(id, submittedPrompt)}
        />
      </div>
      {detailLevel === "compact" ? (
        <div style={{ color: "var(--workspace-text-subtle)", fontSize: "0.68rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {attachments.length} attachment{attachments.length === 1 ? "" : "s"}
        </div>
      ) : null}
      <CanvasConnectionHandle nodeId={id} type="source" position={Position.Right} />
    </div>
  );
}

function normalizeInlineAgentStatus(value: unknown): WorkspaceAgentSession["status"] {
  return value === "idle" || value === "running" || value === "complete" || value === "error"
    ? value
    : "running";
}

function normalizeCanvasInlineStartedEvent(
  detail: CanvasInlineAgentStartedEventDetail | undefined,
): CanvasInlineAgentResult | null {
  const sessionId = typeof detail?.sessionId === "string" ? detail.sessionId.trim() : "";
  const inline = detail?.inlineCanvasResult;
  const canvasId = typeof inline?.canvasId === "string" ? inline.canvasId.trim() : "";
  const flow = inline?.flowPosition;
  if (
    !sessionId ||
    !canvasId ||
    flow == null ||
    typeof flow !== "object" ||
    Array.isArray(flow)
  ) {
    return null;
  }
  const x = (flow as { x?: unknown }).x;
  const y = (flow as { y?: unknown }).y;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  const title = typeof detail?.title === "string" && detail.title.trim()
    ? detail.title.trim()
    : "Agent response";
  return {
    sessionId,
    title,
    canvasId,
    flowPosition: { x, y },
    sourceNodeId: typeof inline?.sourceNodeId === "string" ? inline.sourceNodeId.trim() || null : null,
    status: normalizeInlineAgentStatus(detail?.status),
    model: typeof detail?.model === "string" || detail?.model == null
      ? ((detail?.model as string | null | undefined) ?? null)
      : null,
    assistantSid:
      typeof detail?.assistantSid === "string" && detail.assistantSid.trim()
        ? detail.assistantSid.trim()
        : null,
    assistantWsPath:
      typeof detail?.assistantWsPath === "string" && detail.assistantWsPath.trim()
        ? detail.assistantWsPath.trim()
        : null,
    session: null,
    error: null,
    dismissed: false,
    updatedAt: new Date().toISOString(),
  };
}

function CanvasEntityQueryPreviewDecoration({
  viewData,
}: {
  viewData: CenterQueryViewData | null;
}) {
  const { suppressReactFlowSelectionForNestedEntity } = useContext(CanvasInteractionContext);
  const itemCount = queryViewItemCount(viewData);
  if (!viewData || itemCount === 0) {
    return null;
  }
  return (
    <div
      className="nodrag nopan"
      aria-label="Agent query results"
      style={{
        width: "14rem",
        maxHeight: "min(18rem, calc(100vh - 8rem))",
        minWidth: 0,
        minHeight: 0,
        display: "grid",
        gridTemplateRows: "auto minmax(0, 1fr)",
        overflow: "hidden",
        border: "1px solid rgba(148, 163, 184, 0.26)",
        borderRadius: "0.45rem",
        background: "rgba(10, 14, 22, 0.94)",
        boxShadow: "0 16px 34px rgba(0, 0, 0, 0.34)",
      }}
    >
      <div
        className={CANVAS_NODE_DRAG_HANDLE_CLASS_NAME}
        style={{
          minWidth: 0,
          padding: "0.42rem 0.5rem",
          borderBottom: "1px solid rgba(148, 163, 184, 0.18)",
          color: "var(--workspace-text)",
          fontSize: "0.72rem",
          fontWeight: 660,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          cursor: "grab",
        }}
      >
        {viewData.title?.trim() || "Results"}
      </div>
      <div
        className="nodrag nopan nowheel"
        onWheelCapture={handleNestedCanvasWheel}
        style={{
          minHeight: 0,
          overflowY: "auto",
          overscrollBehavior: "contain",
          padding: "0.45rem",
        }}
      >
        <WorkspaceQueryViewDataRenderer
          value={viewData}
          dense
          stopCanvasEvents
          allowCanvasNodeDragOnThumbnails
          onEntitySelectStart={suppressReactFlowSelectionForNestedEntity}
          gridMinColumnWidth="3.9rem"
          gridGap="0.34rem"
        />
      </div>
    </div>
  );
}

function CenterWorkspaceCanvasInner({ canvasId, search, navigate }: CenterWorkspaceCanvasProps) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const assistantContext = useOptionalWorkspaceAssistantContext();
  const workspaceContext = assistantContext?.workspaceContext ?? null;
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const reactFlow = useReactFlow<WorkspaceCanvasNode, WorkspaceCanvasEdge>();
  const updateNodeInternals = useUpdateNodeInternals();
  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const explicitSaveTimerRef = useRef<number | null>(null);
  const revisionsRefreshTimerRef = useRef<number | null>(null);
  const metaWheelFrameRef = useRef<number | null>(null);
  const metaWheelCommitTimerRef = useRef<number | null>(null);
  const metaWheelPendingDeltaRef = useRef(0);
  const metaWheelPointerRef = useRef<{ x: number; y: number } | null>(null);
  const metaWheelLatestViewportRef = useRef<Viewport | null>(null);
  const saveCanvasRef = useRef<((snapshot?: CanvasSaveSnapshot) => Promise<void>) | null>(null);
  const saveRequestIdRef = useRef(0);
  const isCanvasInteractingRef = useRef(false);
  const immediateSaveAfterInteractionRef = useRef(false);
  const interactionFallbackTimerRef = useRef<number | null>(null);
  const interactionMediaRestoreTimerRef = useRef<number | null>(null);
  const nestedEntitySelectionSuppressUntilRef = useRef(0);
  const loadedCanvasIdRef = useRef<string | null>(null);
  const loadedRevisionKeyRef = useRef<string | null>(null);
  const savedCanvasStateKeyRef = useRef<string | null>(null);
  const localCanvasStateKeyRef = useRef<string | null>(null);
  const baseCanvasStateRef = useRef<CanvasFullState | null>(null);
  const applyingCanvasHistoryRef = useRef(false);
  const nodesRef = useRef<WorkspaceCanvasNode[]>([]);
  const suppressNextCanvasViewportSaveRef = useRef(false);
  const canvasLayoutBaselineRef = useRef<Map<string, CanvasNodeLayoutSnapshot> | null>(null);
  const applyingCanvasLayoutHistoryRef = useRef(false);
  const canvasLayoutUndoStackRef = useRef<CanvasNodeLayoutHistoryChange[][]>([]);
  const canvasLayoutRedoStackRef = useRef<CanvasNodeLayoutHistoryChange[][]>([]);
  const autoCreatedCanvasRef = useRef(false);
  const lastCenteredCanvasNodeLinkRef = useRef<string | null>(null);
  const canvasAssistantStreamsRef = useRef<Map<string, ClientStream<WorkspaceAssistantStreamFrame, WorkspaceAssistantStreamInput>>>(new Map());
  const localUploadPreviewUrlsRef = useRef<Map<string, string>>(new Map());
  const mediaDimensionsByFileIdRef = useRef<Map<string, CanvasMediaDimensions>>(new Map());
  const mediaDimensionsLoadingFileIdsRef = useRef<Set<string>>(new Set());
  const mediaDimensionsFailedFileIdsRef = useRef<Set<string>>(new Set());
  const [nodes, setNodes] = useNodesState<WorkspaceCanvasNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkspaceCanvasEdge>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [isMetaPressed, setIsMetaPressed] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saveScheduleNonce, setSaveScheduleNonce] = useState(0);
  const [entityPopoverState, setEntityPopoverState] = useState<CanvasEntityMentionPopoverState | null>(null);
  const [nodeContextMenu, setNodeContextMenu] = useState<CanvasNodeContextMenuState | null>(null);
  const [inlineCanvasResults, setInlineCanvasResults] = useState<CanvasInlineAgentResult[]>([]);
  const [revisionRenderLimit, setRevisionRenderLimit] = useState(CANVAS_REVISION_BATCH_SIZE);
  const [useLowResCanvasMedia, setUseLowResCanvasMedia] = useState(false);
  const [redoCanvasRevisionIds, setRedoCanvasRevisionIds] = useState<string[]>([]);
  const [canvasLayoutUndoVersion, setCanvasLayoutUndoVersion] = useState(0);
  const [canvasAssistantStreamStatesBySessionId, setCanvasAssistantStreamStatesBySessionId] = useState<Map<string, CanvasAssistantLiveStreamState>>(
    () => new Map(),
  );
  const canvasConnectionContext = useMemo<CanvasConnectionContextValue>(() => {
    const incomingNodeIds = new Set<string>();
    const outgoingNodeIds = new Set<string>();
    for (const edge of edges) {
      if (edge.target?.trim()) {
        incomingNodeIds.add(edge.target);
      }
      if (edge.source?.trim()) {
        outgoingNodeIds.add(edge.source);
      }
    }
    return { incomingNodeIds, outgoingNodeIds };
  }, [edges]);
  const emptyActionOpts = useMemo<Record<string, never>>(() => ({}), []);

  const canvasesQuery = useActionQuery<"center.workspace.canvases.list", Record<string, never>, WorkspaceCanvasesPayload>(
    "center.workspace.canvases.list",
    emptyActionOpts,
    {
      enabled: isAuthReady && isAuthenticated,
      refetchInterval: isAuthReady && isAuthenticated ? 3500 : undefined,
    },
  );
  const filesQuery = useActionQuery<"center.workspace.files.list", Record<string, never>, WorkspaceFilesPayload>(
    "center.workspace.files.list",
    emptyActionOpts,
    { enabled: isAuthReady && isAuthenticated },
  );
  const assetsQuery = useActionQuery<"center.workspace.assets.list", Record<string, never>, WorkspaceAssetsPayload>(
    "center.workspace.assets.list",
    emptyActionOpts,
    { enabled: isAuthReady && isAuthenticated },
  );
  const queriesQuery = useActionQuery<"center.workspace.queries.list", Record<string, never>, WorkspaceQueriesPayload>(
    "center.workspace.queries.list",
    emptyActionOpts,
    { enabled: isAuthReady && isAuthenticated },
  );
  const agentSessionsQuery = useActionQuery<
    "center.workspace.chats.list",
    undefined,
    WorkspaceChatsPayload
  >(
    "center.workspace.chats.list",
    undefined,
    { enabled: isAuthReady && isAuthenticated },
  );
  const refetchCanvases = useStableCallback(() => canvasesQuery.refetch());
  const refetchFiles = useStableCallback(() => filesQuery.refetch());
  const refetchAssets = useStableCallback(() => assetsQuery.refetch());
  const refetchQueries = useStableCallback(() => queriesQuery.refetch());
  const refetchAgentSessions = useStableCallback(() => agentSessionsQuery.refetch());

  const canvases = Array.isArray(canvasesQuery.data?.canvases) ? canvasesQuery.data.canvases : [];
  const assets = Array.isArray(assetsQuery.data?.assets) ? assetsQuery.data.assets : [];
  const assetsById = useMemo(() => new Map(assets.map((asset) => [asset.id, asset] as const)), [assets]);
  const filesById = useMemo(
    () => new Map((filesQuery.data?.files ?? []).map((file) => [file.id, file] as const)),
    [filesQuery.data?.files],
  );
  const queryResultById = useMemo(
    () => new Map((queriesQuery.data?.results ?? []).map((result) => [result.id, result] as const)),
    [queriesQuery.data?.results],
  );
  const refreshAssetImageFilters = useCallback(async () => {
    await Promise.all([refetchAssets(), refetchQueries()]);
  }, [refetchAssets, refetchQueries]);
  const canvasEntityCardContext = useMemo(
    () => ({ assetsById, filesById, queryResultById, refreshAssetImageFilters }),
    [assetsById, filesById, queryResultById, refreshAssetImageFilters],
  );
  const agentSessions = useMemo(
    () => normalizeAgentSessions(agentSessionsQuery.data?.chats),
    [agentSessionsQuery.data?.chats],
  );
  const agentSessionsById = useMemo(
    () => new Map(agentSessions.map((session) => [session.id, session] as const)),
    [agentSessions],
  );
  const refreshCanvasNodeInternals = useCallback((nodeIds: readonly string[]) => {
    const uniqueNodeIds = [...new Set(nodeIds.map((nodeId) => nodeId.trim()).filter((nodeId) => nodeId !== ""))];
    if (uniqueNodeIds.length === 0) {
      return;
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        for (const nodeId of uniqueNodeIds) {
          updateNodeInternals(nodeId);
        }
      });
    });
  }, [updateNodeInternals]);
  const activeCanvas = useMemo(() => {
    if (canvasId) {
      return canvases.find((canvas) => canvas.id === canvasId) ?? null;
    }
    return canvases[0] ?? null;
  }, [canvasId, canvases]);
  const activeCanvasId = activeCanvas?.id ?? canvasId ?? null;
  const {
    syncCenterSelectionFromReactFlow,
    replaceCanvasSelection,
    clearCanvasSelection,
  } = useCanvasSelectionSync({
    canvasId: activeCanvasId,
    nodes,
    setNodes,
    nestedEntitySelectionSuppressUntilRef,
  });
  const shouldFitCanvasView = activeCanvas?.viewport == null && nodes.length > 0;
  const initialCanvasViewport = activeCanvas?.viewport
    ? normalizeCanvasViewport(activeCanvas.viewport)
    : viewport;
  const visibleInlineCanvasResults = useMemo(
    () => inlineCanvasResults.filter((result) => !result.dismissed && result.canvasId === activeCanvasId),
    [activeCanvasId, inlineCanvasResults],
  );
  const inlineCanvasResultRefreshKey = useMemo(
    () =>
      visibleInlineCanvasResults
        .map((result) => `${result.sessionId}:${result.status}:${result.dismissed ? "dismissed" : "visible"}`)
        .join("|"),
    [visibleInlineCanvasResults],
  );
  const hasCompletedUploadFileNodes = useMemo(
    () => nodes.some((node) => node.type === "file" && Boolean(node.data.fileId)),
    [nodes],
  );
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    return () => {
      for (const url of localUploadPreviewUrlsRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      localUploadPreviewUrlsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const syncMetaPressed = (event: KeyboardEvent | MouseEvent) => {
      setIsMetaPressed(event.metaKey || ("getModifierState" in event && typeof event.getModifierState === "function" && event.getModifierState("Meta")));
    };
    const clearMetaPressed = () => setIsMetaPressed(false);
    window.addEventListener("keydown", syncMetaPressed, true);
    window.addEventListener("keyup", syncMetaPressed, true);
    window.addEventListener("mouseup", syncMetaPressed, true);
    window.addEventListener("blur", clearMetaPressed);
    return () => {
      window.removeEventListener("keydown", syncMetaPressed, true);
      window.removeEventListener("keyup", syncMetaPressed, true);
      window.removeEventListener("mouseup", syncMetaPressed, true);
      window.removeEventListener("blur", clearMetaPressed);
    };
  }, []);

  useEffect(() => {
    const liveNodeIds = new Set(nodes.map((node) => node.id));
    for (const [nodeId, url] of localUploadPreviewUrlsRef.current.entries()) {
      if (liveNodeIds.has(nodeId)) {
        continue;
      }
      URL.revokeObjectURL(url);
      localUploadPreviewUrlsRef.current.delete(nodeId);
    }
  }, [nodes]);

  useEffect(() => {
    if (!hasCompletedUploadFileNodes) {
      return;
    }
    const changedNodeIds: string[] = [];
    setNodes((current) => {
      let changed = false;
      const nextNodes = current.map((node) => {
        if (node.type !== "file" || !node.data.fileId) {
          return node;
        }
        changed = true;
        changedNodeIds.push(node.id);
        return withCanvasNodeDefaultPresentation(node);
      });
      return changed ? nextNodes : current;
    });
    refreshCanvasNodeInternals(changedNodeIds);
  }, [hasCompletedUploadFileNodes, refreshCanvasNodeInternals, setNodes]);

  useEffect(() => {
    if (!isAuthReady || !isAuthenticated) {
      return;
    }
    const cachedNodeIds: string[] = [];
    setNodes((current) => {
      let changed = false;
      const nextNodes = current.map((node) => {
        const fileId = (node.data.fileId || (node.data.entityType === "center.file" ? node.data.entityId : "") || "").trim();
        const contentType = (node.data.contentType || filesById.get(fileId)?.contentType || "").trim().toLowerCase();
        const cachedDimensions = fileId ? mediaDimensionsByFileIdRef.current.get(fileId) : undefined;
        if (!cachedDimensions || !contentType.startsWith("video/")) {
          return node;
        }
        if (isFinitePositiveNumber(node.data.imageWidth) && isFinitePositiveNumber(node.data.imageHeight)) {
          return node;
        }
        const nextStyle = canvasImageFileNodeStyle(
          {
            contentType,
            entityMetadata: undefined,
          },
          {
            ...node.data,
            imageWidth: cachedDimensions.width,
            imageHeight: cachedDimensions.height,
          },
          node.type === "file" ? canvasFileNodeChromeHeight(node.data) : 0,
        );
        changed = true;
        cachedNodeIds.push(node.id);
        return {
          ...node,
          style: canvasNodeUsesDefaultSize(node) && nextStyle
            ? {
                ...node.style,
                ...nextStyle,
              }
            : node.style,
          data: {
            ...node.data,
            imageWidth: cachedDimensions.width,
            imageHeight: cachedDimensions.height,
          },
        };
      });
      return changed ? nextNodes : current;
    });
    refreshCanvasNodeInternals(cachedNodeIds);
    const candidates = nodes.flatMap((node) => {
      const fileId = (node.data.fileId || (node.data.entityType === "center.file" ? node.data.entityId : "") || "").trim();
      const contentType = (node.data.contentType || filesById.get(fileId)?.contentType || "").trim().toLowerCase();
      if (!fileId || !contentType.startsWith("video/")) {
        return [];
      }
      if (isFinitePositiveNumber(node.data.imageWidth) && isFinitePositiveNumber(node.data.imageHeight)) {
        return [];
      }
      if (mediaDimensionsByFileIdRef.current.has(fileId) || mediaDimensionsLoadingFileIdsRef.current.has(fileId) || mediaDimensionsFailedFileIdsRef.current.has(fileId)) {
        return [];
      }
      return [{ fileId, contentType }];
    });
    if (candidates.length === 0) {
      return;
    }
    let cancelled = false;
    for (const candidate of candidates) {
      mediaDimensionsLoadingFileIdsRef.current.add(candidate.fileId);
      void (async () => {
        try {
          const preview = await runAction({
            action: "center.workspace.files.previewSignedUrl",
            opts: { fileId: candidate.fileId },
          }) as { url?: string | null };
          const url = resolveWorkspaceHttpUrl(preview.url);
          if (!url) {
            throw new Error("Missing video preview URL.");
          }
          const dimensions = await readCanvasMediaDimensionsFromUrl(url, candidate.contentType);
          if (!dimensions || cancelled) {
            if (!dimensions) {
              mediaDimensionsFailedFileIdsRef.current.add(candidate.fileId);
            }
            return;
          }
          mediaDimensionsByFileIdRef.current.set(candidate.fileId, dimensions);
          const changedNodeIds: string[] = [];
          setNodes((current) => {
            let changed = false;
            const nextNodes = current.map((node) => {
              const nodeFileId = (node.data.fileId || (node.data.entityType === "center.file" ? node.data.entityId : "") || "").trim();
              if (nodeFileId !== candidate.fileId) {
                return node;
              }
              if (isFinitePositiveNumber(node.data.imageWidth) && isFinitePositiveNumber(node.data.imageHeight)) {
                return node;
              }
              const nextStyle = canvasImageFileNodeStyle(
                {
                  contentType: candidate.contentType,
                  entityMetadata: undefined,
                },
                {
                  ...node.data,
                  imageWidth: dimensions.width,
                  imageHeight: dimensions.height,
                },
                node.type === "file" ? canvasFileNodeChromeHeight(node.data) : 0,
              );
              changed = true;
              changedNodeIds.push(node.id);
              return {
                ...node,
                style: canvasNodeUsesDefaultSize(node) && nextStyle
                  ? {
                      ...node.style,
                      ...nextStyle,
                    }
                  : node.style,
                data: {
                  ...node.data,
                  imageWidth: dimensions.width,
                  imageHeight: dimensions.height,
                },
              };
            });
            return changed ? nextNodes : current;
          });
          refreshCanvasNodeInternals(changedNodeIds);
        } catch {
          mediaDimensionsFailedFileIdsRef.current.add(candidate.fileId);
        } finally {
          mediaDimensionsLoadingFileIdsRef.current.delete(candidate.fileId);
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [filesById, isAuthReady, isAuthenticated, nodes, refreshCanvasNodeInternals, setNodes]);

  useEffect(() => {
    if (filesById.size === 0) {
      return;
    }
    const changedNodeIds: string[] = [];
    setNodes((current) => {
      let changed = false;
      const nextNodes = current.map((node) => {
        const fileId = (node.data.fileId || (node.data.entityType === "center.file" ? node.data.entityId : "") || "").trim();
        if (!fileId) {
          return node;
        }
        const file = filesById.get(fileId);
        const nextStyle = canvasImageFileNodeStyle(file, node.data, node.type === "file" ? canvasFileNodeChromeHeight(node.data) : 0);
        const nextDimensions = canvasFileNodeDimensions(file, node.data);
        if (!nextStyle || !nextDimensions || !canvasNodeUsesDefaultSize(node)) {
          return node;
        }
        const currentWidth = typeof node.style?.width === "number" ? node.style.width : undefined;
        const currentHeight = typeof node.style?.height === "number" ? node.style.height : undefined;
        if (
          currentWidth === nextStyle.width &&
          currentHeight === nextStyle.height &&
          node.data.imageWidth === nextDimensions.width &&
          node.data.imageHeight === nextDimensions.height
        ) {
          return node;
        }
        changed = true;
        changedNodeIds.push(node.id);
        return {
          ...node,
          style: {
            ...node.style,
            ...nextStyle,
          },
          data: {
            ...node.data,
            imageWidth: nextDimensions.width,
            imageHeight: nextDimensions.height,
          },
        };
      });
      return changed ? nextNodes : current;
    });
    refreshCanvasNodeInternals(changedNodeIds);
  }, [filesById, refreshCanvasNodeInternals, setNodes]);

  useEffect(() => {
    if (activeCanvasId == null || nodes.length === 0) {
      return;
    }
    const linkedNodeId = canvasLinkedNodeIdFromSearch(search);
    if (!linkedNodeId) {
      lastCenteredCanvasNodeLinkRef.current = null;
      return;
    }
    const linkKey = `${activeCanvasId}:${linkedNodeId}`;
    if (lastCenteredCanvasNodeLinkRef.current === linkKey) {
      return;
    }
    const linkedNode = nodes.find((node) => node.id === linkedNodeId);
    if (!linkedNode) {
      return;
    }
    lastCenteredCanvasNodeLinkRef.current = linkKey;
    replaceCanvasSelection(linkedNode);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const currentViewport = reactFlow.getViewport();
        const centerX = linkedNode.position.x + canvasNodeRenderedWidth(linkedNode) / 2;
        const centerY = linkedNode.position.y + canvasNodeRenderedHeight(linkedNode) / 2;
        suppressNextCanvasViewportSaveRef.current = true;
        void reactFlow.setCenter(centerX, centerY, {
          zoom: Math.min(CANVAS_MAX_ZOOM, Math.max(CANVAS_MIN_ZOOM, currentViewport.zoom || 1)),
          duration: 320,
        });
      });
    });
  }, [activeCanvasId, nodes, reactFlow, replaceCanvasSelection, search]);

  useEffect(() => {
    if (activeCanvas == null) {
      localCanvasStateKeyRef.current = null;
      return;
    }
    localCanvasStateKeyRef.current = canvasStateKey({
      title: titleDraft.trim() || "Untitled canvas",
      nodes: persistCanvasNodes(nodes),
      edges,
      viewport: normalizeCanvasViewport(viewport),
    });
  }, [activeCanvas, edges, nodes, titleDraft, viewport]);

  useEffect(() => {
    const onCanvasAgentStarted = (event: Event) => {
      const detail =
        event instanceof CustomEvent && event.detail && typeof event.detail === "object"
          ? normalizeCanvasInlineStartedEvent(event.detail as CanvasInlineAgentStartedEventDetail)
          : null;
      if (!detail || detail.canvasId !== activeCanvasId) {
        return;
      }
      setInlineCanvasResults((current) => {
        const nextResult = detail;
        const index = current.findIndex((entry) => entry.sessionId === nextResult.sessionId);
        if (index === -1) {
          return [nextResult, ...current].slice(0, 6);
        }
        const next = [...current];
        next[index] = {
          ...current[index],
          ...nextResult,
          dismissed: false,
        };
        return next;
      });
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        const nodeId = canvasInlineAgentResultNodeId(detail.sessionId);
        if (current.some((node) => node.id === nodeId)) {
          return current;
        }
        const nextNodes = [
          ...current,
          {
            id: nodeId,
            type: "chat",
            position: canvasInlineAgentResultNodePosition(detail, current),
            data: {
              label: detail.title,
              entityType: "center.chat",
              entityId: detail.sessionId,
              entityTitle: detail.title,
              entitySubtitle: "Chat",
              entityPath: buildWorkspaceChatsPath(detail.sessionId),
              inlineAgentSessionId: detail.sessionId,
              inlineAgentCanvasId: detail.canvasId,
              inlineAgentFlowPosition: detail.flowPosition,
              inlineAgentSourceNodeId: detail.sourceNodeId ?? null,
              sessionId: detail.sessionId,
              chatStatus: detail.status,
              model: detail.model ?? null,
              assistantSid: detail.assistantSid || undefined,
              assistantWsPath: detail.assistantWsPath || undefined,
            },
            style: { width: 352, height: 248 },
            draggable: true,
            selectable: true,
          },
        ];
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      window.setTimeout(() => {
        if (nextNodesForSave) {
          void saveCanvasRef.current?.({ nodes: nextNodesForSave });
        }
      }, 0);
    };
    window.addEventListener("center:canvas-agent-session-started", onCanvasAgentStarted);
    return () => window.removeEventListener("center:canvas-agent-session-started", onCanvasAgentStarted);
  }, [activeCanvasId, setNodes]);

  useEffect(() => {
    if (activeCanvasId == null) {
      return;
    }
    const inlineNodes = nodes.filter((node) => isCanvasInlineAgentResultNode(node));
    if (inlineNodes.length === 0) {
      return;
    }
    setInlineCanvasResults((current) => {
      let changed = false;
      const existing = new Set(current.map((result) => result.sessionId));
      const next = [...current];
      for (const node of inlineNodes) {
        const sessionId = node.data.inlineAgentSessionId?.trim() || node.data.sessionId?.trim() || "";
        if (!sessionId || existing.has(sessionId)) {
          continue;
        }
        const flowPosition = node.data.inlineAgentFlowPosition ?? node.position;
        next.push({
          sessionId,
          title: node.data.label?.trim() || "Agent response",
          canvasId: node.data.inlineAgentCanvasId?.trim() || activeCanvasId,
          flowPosition,
          sourceNodeId: node.data.inlineAgentSourceNodeId ?? null,
          status: normalizeInlineAgentStatus(node.data.chatStatus),
          model: node.data.model ?? null,
          session: null,
          error: null,
          dismissed: false,
          updatedAt: new Date().toISOString(),
        });
        existing.add(sessionId);
        changed = true;
      }
      return changed ? next : current;
    });
  }, [activeCanvasId, nodes]);

  useEffect(() => {
    const currentNodes = nodesRef.current;
    const needsSync = visibleInlineCanvasResults.some((result) => {
      const existing = currentNodes.find((node) => node.id === canvasInlineAgentResultNodeId(result.sessionId));
      if (!existing) {
        return true;
      }
      return (
        existing.type !== "chat" ||
        existing.data.label !== result.title ||
        existing.data.entityType !== "center.chat" ||
        existing.data.entityId !== result.sessionId ||
        existing.data.entityTitle !== result.title ||
        existing.data.entityPath !== buildWorkspaceChatsPath(result.sessionId) ||
        existing.data.chatStatus !== result.status ||
        existing.data.model !== result.model ||
        existing.data.assistantSid !== (result.assistantSid || existing.data.assistantSid) ||
        existing.data.assistantWsPath !== (result.assistantWsPath || existing.data.assistantWsPath)
      );
    });
    if (!needsSync) {
      return;
    }
    setNodes((current) => {
      let changed = false;
      const next = [...current];
      for (const result of visibleInlineCanvasResults) {
        const nodeId = canvasInlineAgentResultNodeId(result.sessionId);
        const existingIndex = next.findIndex((node) => node.id === nodeId);
        if (existingIndex >= 0) {
          const existing = next[existingIndex];
          if (
            existing.type !== "chat" ||
            existing.data.label !== result.title ||
            existing.data.entityType !== "center.chat" ||
            existing.data.entityId !== result.sessionId ||
            existing.data.entityTitle !== result.title ||
            existing.data.entityPath !== buildWorkspaceChatsPath(result.sessionId) ||
            existing.data.chatStatus !== result.status ||
            existing.data.model !== result.model ||
            existing.data.assistantSid !== (result.assistantSid || existing.data.assistantSid) ||
            existing.data.assistantWsPath !== (result.assistantWsPath || existing.data.assistantWsPath)
          ) {
            next[existingIndex] = {
              ...existing,
              type: "chat",
              data: {
                ...existing.data,
                label: result.title,
                entityType: "center.chat",
                entityId: result.sessionId,
                entityTitle: result.title,
                entitySubtitle: "Chat",
                entityPath: buildWorkspaceChatsPath(result.sessionId),
                chatStatus: result.status,
                model: result.model ?? null,
                assistantSid: result.assistantSid || existing.data.assistantSid,
                assistantWsPath: result.assistantWsPath || existing.data.assistantWsPath,
              },
            };
            changed = true;
          }
          continue;
        }
        next.push({
          id: nodeId,
          type: "chat",
          position: canvasInlineAgentResultNodePosition(result, current),
          data: {
            label: result.title,
            entityType: "center.chat",
            entityId: result.sessionId,
            entityTitle: result.title,
            entitySubtitle: "Chat",
            entityPath: buildWorkspaceChatsPath(result.sessionId),
            inlineAgentSessionId: result.sessionId,
            inlineAgentCanvasId: result.canvasId,
            inlineAgentFlowPosition: result.flowPosition,
            inlineAgentSourceNodeId: result.sourceNodeId ?? null,
            sessionId: result.sessionId,
            chatStatus: result.status,
            model: result.model ?? null,
            assistantSid: result.assistantSid || undefined,
            assistantWsPath: result.assistantWsPath || undefined,
          },
          style: { width: 352, height: 248 },
          draggable: true,
          selectable: true,
        });
        changed = true;
      }
      return changed ? next : current;
    });
  }, [setNodes, visibleInlineCanvasResults]);

  useEffect(() => {
    const targets = visibleInlineCanvasResults.filter((result) =>
      !result.session ||
      result.status === "idle" ||
      result.status === "running",
    );
    if (targets.length === 0) {
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      const updates = await Promise.all(
        targets.map(async (target) => {
          try {
            const payload = (await runAction({
              action: "center.workspace.chats.get",
              opts: { chatId: target.sessionId, includeSession: true },
            })) as { session?: unknown };
            const session = normalizeAgentSessions(payload.session ? [payload.session] : [])[0] ?? null;
            return {
              sessionId: target.sessionId,
              session,
              status: session?.status ?? target.status,
              title: session?.title?.trim() || target.title,
              model: session?.model ?? target.model ?? null,
              error: session?.lastError ?? null,
            };
          } catch (error) {
            return {
              sessionId: target.sessionId,
              session: null,
              status: "error" as const,
              title: target.title,
              model: target.model ?? null,
              error: error instanceof Error ? error.message : String(error),
            };
          }
        }),
      );
      if (cancelled) {
        return;
      }
      setInlineCanvasResults((current) =>
        current.map((result) => {
          const update = updates.find((entry) => entry.sessionId === result.sessionId);
          if (!update) {
            return result;
          }
          return {
            ...result,
            session: update.session,
            status: update.status,
            title: update.title,
            model: update.model,
            error: update.error,
            updatedAt: new Date().toISOString(),
          };
        }),
      );
    };
    void refresh();
    const hasRunningTarget = targets.some((result) => result.status === "idle" || result.status === "running");
    if (!hasRunningTarget) {
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeCanvasId, inlineCanvasResultRefreshKey]);

  const revisionsQuery = useActionQuery<
    "center.workspace.canvases.revisions.list",
    { canvasId: string },
    WorkspaceCanvasRevisionsPayload
  >(
    "center.workspace.canvases.revisions.list",
    { canvasId: activeCanvasId ?? "" },
    { enabled: isAuthReady && isAuthenticated && Boolean(activeCanvasId) },
  );
  const refetchRevisions = useStableCallback(() => revisionsQuery.refetch());

  useEffect(() => {
    setRevisionRenderLimit(CANVAS_REVISION_BATCH_SIZE);
  }, [activeCanvasId]);

  const scheduleCanvasSave = useCallback((snapshot: CanvasSaveSnapshot, delayMs = 900) => {
    if (saveTimerRef.current != null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (explicitSaveTimerRef.current != null) {
      window.clearTimeout(explicitSaveTimerRef.current);
      explicitSaveTimerRef.current = null;
    }
    explicitSaveTimerRef.current = window.setTimeout(() => {
      explicitSaveTimerRef.current = null;
      void saveCanvasRef.current?.(snapshot);
    }, delayMs);
  }, []);

  const scheduleRevisionsRefresh = useCallback(() => {
    if (revisionsRefreshTimerRef.current != null) {
      window.clearTimeout(revisionsRefreshTimerRef.current);
    }
    revisionsRefreshTimerRef.current = window.setTimeout(() => {
      revisionsRefreshTimerRef.current = null;
      void refetchRevisions();
    }, 500);
  }, [refetchRevisions]);

  const bumpCanvasLayoutUndoVersion = useCallback(() => {
    setCanvasLayoutUndoVersion((current) => current + 1);
  }, []);

  const clearCanvasLayoutHistory = useCallback(() => {
    canvasLayoutBaselineRef.current = null;
    canvasLayoutUndoStackRef.current = [];
    canvasLayoutRedoStackRef.current = [];
    bumpCanvasLayoutUndoVersion();
  }, [bumpCanvasLayoutUndoVersion]);

  useEffect(() => {
    clearCanvasLayoutHistory();
  }, [activeCanvasId, clearCanvasLayoutHistory]);

  const captureCanvasLayoutBaseline = useCallback(() => {
    if (applyingCanvasLayoutHistoryRef.current || canvasLayoutBaselineRef.current != null) {
      return;
    }
    canvasLayoutBaselineRef.current = snapshotCanvasNodeLayouts(nodesRef.current);
  }, []);

  const commitCanvasLayoutHistory = useCallback((nextNodes: WorkspaceCanvasNode[]) => {
    if (applyingCanvasLayoutHistoryRef.current) {
      return;
    }
    const baseline = canvasLayoutBaselineRef.current;
    canvasLayoutBaselineRef.current = null;
    if (!baseline) {
      return;
    }
    const changes: CanvasNodeLayoutHistoryChange[] = [];
    for (const node of nextNodes) {
      const before = baseline.get(node.id);
      if (!before) {
        continue;
      }
      const after = snapshotCanvasNodeLayout(node);
      if (!canvasNodeLayoutEqual(before, after)) {
        changes.push({ id: node.id, before, after });
      }
    }
    if (changes.length === 0) {
      return;
    }
    canvasLayoutUndoStackRef.current = [
      ...canvasLayoutUndoStackRef.current,
      changes,
    ].slice(-CANVAS_LAYOUT_HISTORY_LIMIT);
    canvasLayoutRedoStackRef.current = [];
    bumpCanvasLayoutUndoVersion();
  }, [bumpCanvasLayoutUndoVersion]);

  const applyCanvasLayoutHistory = useCallback((changes: CanvasNodeLayoutHistoryChange[], direction: "undo" | "redo") => {
    if (changes.length === 0) {
      return;
    }
    const snapshotsByNodeId = new Map(
      changes.map((change) => [change.id, direction === "undo" ? change.before : change.after] as const),
    );
    let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
    applyingCanvasLayoutHistoryRef.current = true;
    setNodes((current) => {
      let changed = false;
      const nextNodes = current.map((node) => {
        const snapshot = snapshotsByNodeId.get(node.id);
        if (!snapshot) {
          return node;
        }
        const currentSnapshot = snapshotCanvasNodeLayout(node);
        if (canvasNodeLayoutEqual(currentSnapshot, snapshot)) {
          return node;
        }
        changed = true;
        return applyCanvasNodeLayoutSnapshot(node, snapshot);
      });
      nextNodesForSave = changed ? nextNodes : null;
      return changed ? nextNodes : current;
    });
    window.setTimeout(() => {
      applyingCanvasLayoutHistoryRef.current = false;
      if (nextNodesForSave) {
        setSaveState("saving");
        scheduleCanvasSave({ nodes: nextNodesForSave }, 0);
      }
    }, 0);
  }, [scheduleCanvasSave, setNodes]);

  const undoCanvasLayout = useCallback(() => {
    const changes = canvasLayoutUndoStackRef.current.at(-1);
    if (!changes) {
      return;
    }
    canvasLayoutUndoStackRef.current = canvasLayoutUndoStackRef.current.slice(0, -1);
    canvasLayoutRedoStackRef.current = [...canvasLayoutRedoStackRef.current, changes].slice(-CANVAS_LAYOUT_HISTORY_LIMIT);
    bumpCanvasLayoutUndoVersion();
    applyCanvasLayoutHistory(changes, "undo");
  }, [applyCanvasLayoutHistory, bumpCanvasLayoutUndoVersion]);

  const redoCanvasLayout = useCallback(() => {
    const changes = canvasLayoutRedoStackRef.current.at(-1);
    if (!changes) {
      return;
    }
    canvasLayoutRedoStackRef.current = canvasLayoutRedoStackRef.current.slice(0, -1);
    canvasLayoutUndoStackRef.current = [...canvasLayoutUndoStackRef.current, changes].slice(-CANVAS_LAYOUT_HISTORY_LIMIT);
    bumpCanvasLayoutUndoVersion();
    applyCanvasLayoutHistory(changes, "redo");
  }, [applyCanvasLayoutHistory, bumpCanvasLayoutUndoVersion]);

  const finishCanvasInteraction = useCallback(() => {
    if (interactionFallbackTimerRef.current != null) {
      window.clearTimeout(interactionFallbackTimerRef.current);
      interactionFallbackTimerRef.current = null;
    }
    const wasInteracting = isCanvasInteractingRef.current;
    const stageHasHiddenMedia = canvasStageRef.current?.dataset.canvasInteracting === "true";
    isCanvasInteractingRef.current = false;
    if (interactionMediaRestoreTimerRef.current != null) {
      window.clearTimeout(interactionMediaRestoreTimerRef.current);
      interactionMediaRestoreTimerRef.current = null;
    }
    if (wasInteracting || stageHasHiddenMedia) {
      interactionMediaRestoreTimerRef.current = window.setTimeout(() => {
        interactionMediaRestoreTimerRef.current = null;
        const stage = canvasStageRef.current;
        if (stage && !isCanvasInteractingRef.current) {
          delete stage.dataset.canvasInteracting;
        }
        if (!isCanvasInteractingRef.current) {
          setUseLowResCanvasMedia(false);
        }
      }, CANVAS_INTERACTION_MEDIA_RESTORE_DELAY_MS);
    }
    immediateSaveAfterInteractionRef.current = true;
    if (wasInteracting) {
      setSaveScheduleNonce((current) => current + 1);
    }
  }, []);

  const onNodesChange = useCallback<OnNodesChange<WorkspaceCanvasNode>>(
    (changes) => {
      const hasSelectChange = changes.some((change) => change.type === "select");
      const hasPersistableChange = changes.some(
        (change) => change.type !== "select" && change.type !== "dimensions",
      );
      const hasPersistableResize = changes.some(
        (change) =>
          change.type === "dimensions" &&
          Boolean(change.dimensions) &&
          (Boolean(change.setAttributes) || typeof change.resizing === "boolean"),
      );
      const hasResizeEnd = changes.some(
        (change) => change.type === "dimensions" && Boolean(change.dimensions) && change.resizing === false,
      );
      const hasPositionCommit = changes.some(
        (change) => change.type === "position" && Boolean(change.position) && change.dragging !== true,
      );
      const hasNonInteractivePersistableChange = changes.some(
        (change) => change.type !== "select" && change.type !== "dimensions" && change.type !== "position",
      );
      if (hasPersistableChange || hasPersistableResize) {
        setSaveState("saving");
      }
      if (hasResizeEnd) {
        finishCanvasInteraction();
      }
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        if ((hasPositionCommit || hasResizeEnd) && canvasLayoutBaselineRef.current == null) {
          canvasLayoutBaselineRef.current = snapshotCanvasNodeLayouts(current);
        }
        const nextNodes = applyCanvasNodeChanges(changes, current);
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      if (hasSelectChange) {
        const nextNodes = applyCanvasNodeChanges(changes, nodesRef.current);
        syncCenterSelectionFromReactFlow(nextNodes.filter((node) => node.selected));
      }
      if (hasNonInteractivePersistableChange || hasPositionCommit || hasResizeEnd) {
        window.setTimeout(() => {
          if (nextNodesForSave) {
            if (hasPositionCommit || hasResizeEnd) {
              commitCanvasLayoutHistory(nextNodesForSave);
            }
            scheduleCanvasSave({ nodes: nextNodesForSave }, hasPositionCommit || hasResizeEnd ? 0 : 900);
          }
        }, 0);
      }
    },
    [commitCanvasLayoutHistory, finishCanvasInteraction, scheduleCanvasSave, setNodes, syncCenterSelectionFromReactFlow],
  );

  const beginCanvasInteraction = useCallback(() => {
    captureCanvasLayoutBaseline();
    isCanvasInteractingRef.current = true;
    setUseLowResCanvasMedia(true);
    if (interactionMediaRestoreTimerRef.current != null) {
      window.clearTimeout(interactionMediaRestoreTimerRef.current);
      interactionMediaRestoreTimerRef.current = null;
    }
    if (canvasStageRef.current) {
      canvasStageRef.current.dataset.canvasInteracting = "true";
    }
    if (interactionFallbackTimerRef.current != null) {
      window.clearTimeout(interactionFallbackTimerRef.current);
    }
    interactionFallbackTimerRef.current = window.setTimeout(() => {
      finishCanvasInteraction();
    }, 2500);
    if (saveTimerRef.current != null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, [captureCanvasLayoutBaseline, finishCanvasInteraction]);

  const endCanvasInteraction = useCallback(() => {
    finishCanvasInteraction();
  }, [finishCanvasInteraction]);

  const resetImageNodeAspectRatio = useCallback((nodeId: string) => {
    captureCanvasLayoutBaseline();
    let changed = false;
    let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
    setNodes((current) => {
      const nextNodes = current.map((node) => {
        if (node.id !== nodeId) {
          return node;
        }
        const fileId = (node.data.fileId || (node.data.entityType === "center.file" ? node.data.entityId : "") || "").trim();
        const file = fileId ? filesById.get(fileId) : undefined;
        const nextStyle = canvasImageFileNodeStyle(
          file,
          node.data,
          node.type === "file" ? canvasFileNodeChromeHeight(node.data) : 0,
        );
        const nextDimensions = canvasFileNodeDimensions(file, node.data);
        if (!nextStyle || !nextDimensions) {
          return node;
        }
        const currentWidth = typeof node.style?.width === "number" ? node.style.width : undefined;
        const currentHeight = typeof node.style?.height === "number" ? node.style.height : undefined;
        if (
          currentWidth === nextStyle.width &&
          currentHeight === nextStyle.height &&
          node.data.imageWidth === nextDimensions.width &&
          node.data.imageHeight === nextDimensions.height
        ) {
          return node;
        }
        changed = true;
        return {
          ...node,
          style: {
            ...node.style,
            ...nextStyle,
          },
          data: {
            ...node.data,
            imageWidth: nextDimensions.width,
            imageHeight: nextDimensions.height,
          },
        };
      });
      nextNodesForSave = changed ? nextNodes : null;
      return changed ? nextNodes : current;
    });
    if (!changed || !nextNodesForSave) {
      return;
    }
    refreshCanvasNodeInternals([nodeId]);
    setSaveState("saving");
    window.setTimeout(() => {
      if (nextNodesForSave) {
        commitCanvasLayoutHistory(nextNodesForSave);
        scheduleCanvasSave({ nodes: nextNodesForSave }, 0);
      }
    }, 0);
  }, [captureCanvasLayoutBaseline, commitCanvasLayoutHistory, filesById, refreshCanvasNodeInternals, scheduleCanvasSave, setNodes]);

  useEffect(() => {
    window.addEventListener("pointerup", finishCanvasInteraction, true);
    window.addEventListener("mouseup", finishCanvasInteraction, true);
    window.addEventListener("touchend", finishCanvasInteraction, true);
    window.addEventListener("blur", finishCanvasInteraction);
    return () => {
      window.removeEventListener("pointerup", finishCanvasInteraction, true);
      window.removeEventListener("mouseup", finishCanvasInteraction, true);
      window.removeEventListener("touchend", finishCanvasInteraction, true);
      window.removeEventListener("blur", finishCanvasInteraction);
      if (interactionFallbackTimerRef.current != null) {
        window.clearTimeout(interactionFallbackTimerRef.current);
        interactionFallbackTimerRef.current = null;
      }
      if (interactionMediaRestoreTimerRef.current != null) {
        window.clearTimeout(interactionMediaRestoreTimerRef.current);
        interactionMediaRestoreTimerRef.current = null;
      }
      if (canvasStageRef.current) {
        delete canvasStageRef.current.dataset.canvasInteracting;
      }
    };
  }, [finishCanvasInteraction]);

  const canvasInteractionContext = useMemo<CanvasInteractionContextValue>(
    () => ({
      suppressReactFlowSelectionForNestedEntity: () => {
        nestedEntitySelectionSuppressUntilRef.current = Date.now() + 450;
      },
      isInteracting: useLowResCanvasMedia,
      isMetaPressed,
      beginCanvasInteraction,
      endCanvasInteraction,
      resetImageNodeAspectRatio,
    }),
    [beginCanvasInteraction, endCanvasInteraction, isMetaPressed, resetImageNodeAspectRatio, useLowResCanvasMedia],
  );

  const handleCanvasWheelCapture = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      if (!event.metaKey && !event.getModifierState("Meta")) {
        return;
      }
      const stage = canvasStageRef.current;
      if (!stage) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      beginCanvasInteraction();

      const rect = stage.getBoundingClientRect();
      metaWheelPendingDeltaRef.current += normalizedWheelDeltaY(event);
      metaWheelPointerRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };

      if (metaWheelFrameRef.current == null) {
        metaWheelFrameRef.current = window.requestAnimationFrame(() => {
          metaWheelFrameRef.current = null;
          const pointer = metaWheelPointerRef.current;
          const deltaY = Math.max(-240, Math.min(240, metaWheelPendingDeltaRef.current));
          metaWheelPendingDeltaRef.current = 0;
          if (!pointer || deltaY === 0) {
            return;
          }

          const currentViewport = reactFlow.getViewport();
          const nextZoom = Math.min(
            CANVAS_MAX_ZOOM,
            Math.max(CANVAS_MIN_ZOOM, currentViewport.zoom * Math.exp(-deltaY * 0.0012)),
          );
          if (!Number.isFinite(nextZoom) || Math.abs(nextZoom - currentViewport.zoom) < 0.0001) {
            return;
          }

          const flowX = (pointer.x - currentViewport.x) / currentViewport.zoom;
          const flowY = (pointer.y - currentViewport.y) / currentViewport.zoom;
          const nextViewport = normalizeCanvasViewport({
            x: pointer.x - flowX * nextZoom,
            y: pointer.y - flowY * nextZoom,
            zoom: nextZoom,
          });

          metaWheelLatestViewportRef.current = nextViewport;
          void reactFlow.setViewport(nextViewport, { duration: 0 });
          if (metaWheelCommitTimerRef.current != null) {
            window.clearTimeout(metaWheelCommitTimerRef.current);
          }
          metaWheelCommitTimerRef.current = window.setTimeout(() => {
            metaWheelCommitTimerRef.current = null;
            const latestViewport = metaWheelLatestViewportRef.current;
            if (!latestViewport) {
              return;
            }
            setViewport(latestViewport);
            setSaveState("saving");
            scheduleCanvasSave({ viewport: latestViewport }, 0);
            finishCanvasInteraction();
          }, 180);
        });
      }
    },
    [beginCanvasInteraction, finishCanvasInteraction, reactFlow, scheduleCanvasSave],
  );

  useEffect(() => {
    const preventMetaWheelScroll = (event: WheelEvent) => {
      const stage = canvasStageRef.current;
      const target = event.target;
      if (!stage || !(target instanceof Node) || !stage.contains(target)) {
        return;
      }
      if (!event.metaKey && !event.ctrlKey && !event.getModifierState("Meta")) {
        return;
      }
      event.preventDefault();
    };
    document.addEventListener("wheel", preventMetaWheelScroll, { capture: true, passive: false });
    return () => {
      document.removeEventListener("wheel", preventMetaWheelScroll, true);
    };
  }, [activeCanvasId]);

  useEffect(() => {
    return () => {
      if (metaWheelFrameRef.current != null) {
        window.cancelAnimationFrame(metaWheelFrameRef.current);
        metaWheelFrameRef.current = null;
      }
      if (metaWheelCommitTimerRef.current != null) {
        window.clearTimeout(metaWheelCommitTimerRef.current);
        metaWheelCommitTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!canvasId && activeCanvas?.id) {
      navigate(buildWorkspaceCanvasPath(activeCanvas.id), search);
    }
  }, [activeCanvas?.id, canvasId, navigate, search]);

  useEffect(() => {
    if (activeCanvas == null) {
      if (nodes.length > 0) {
        setNodes([]);
      }
      if (edges.length > 0) {
        setEdges([]);
      }
      loadedCanvasIdRef.current = null;
      loadedRevisionKeyRef.current = null;
      savedCanvasStateKeyRef.current = null;
      localCanvasStateKeyRef.current = null;
      baseCanvasStateRef.current = null;
      return;
    }
    const revisionKey = canvasRevisionKey(activeCanvas);
    if (loadedRevisionKeyRef.current === revisionKey) {
      return;
    }
    const rawNodes = activeCanvas.nodes ?? [];
    const persistedIncomingNodes = persistCanvasNodes(rawNodes);
    const nextNodes = persistedIncomingNodes.map(withCanvasNodeDefaultPresentation);
    const nextViewport = activeCanvas.viewport ?? { x: 0, y: 0, zoom: 1 };
    const remoteState: CanvasFullState = {
      title: activeCanvas.title,
      nodes: persistedIncomingNodes,
      edges: activeCanvas.edges ?? [],
      viewport: nextViewport,
    };
    const incomingStateKey = canvasStateKey(remoteState);
    const isSwitchingCanvas = loadedCanvasIdRef.current !== activeCanvas.id;
    const localStateKey = localCanvasStateKeyRef.current;
    const hasUnsavedLocalState =
      !isSwitchingCanvas &&
      localStateKey != null &&
      savedCanvasStateKeyRef.current != null &&
      localStateKey !== savedCanvasStateKeyRef.current;

    if (!isSwitchingCanvas && localStateKey === incomingStateKey) {
      loadedRevisionKeyRef.current = revisionKey;
      savedCanvasStateKeyRef.current = incomingStateKey;
      baseCanvasStateRef.current = remoteState;
      setSaveState("saved");
      return;
    }

    if (!isSwitchingCanvas && (hasUnsavedLocalState || isCanvasInteractingRef.current) && localStateKey !== incomingStateKey) {
      if (isCanvasInteractingRef.current) {
        return;
      }
      const baseState = baseCanvasStateRef.current;
      if (baseState == null) {
        return;
      }
      const localState: CanvasFullState = {
        title: titleDraft.trim() || "Untitled canvas",
        nodes: persistCanvasNodes(nodes),
        edges,
        viewport: normalizeCanvasViewport(viewport),
      };
      const mergedState = mergeCanvasStateSafely({
        base: baseState,
        local: localState,
        remote: remoteState,
      });
      if (mergedState == null) {
        setStatusMessage("Canvas updated in the background; finish or save your local edit to refresh safely.");
        return;
      }
      setEdges(mergedState.edges);
      setTitleDraft(mergedState.title);
      setViewport(mergedState.viewport);
      loadedCanvasIdRef.current = activeCanvas.id;
      loadedRevisionKeyRef.current = revisionKey;
      baseCanvasStateRef.current = remoteState;
      setNodes(mergedState.nodes.map(withCanvasNodeDefaultPresentation));
      localCanvasStateKeyRef.current = canvasStateKey(mergedState);
      savedCanvasStateKeyRef.current = incomingStateKey;
      window.requestAnimationFrame(() => {
        void saveCanvasRef.current?.(mergedState);
      });
      setSaveState("saving");
      setStatusMessage(null);
      return;
    }

    setEdges(activeCanvas.edges ?? []);
    setTitleDraft(activeCanvas.title);
    setViewport(nextViewport);
    loadedCanvasIdRef.current = activeCanvas.id;
    loadedRevisionKeyRef.current = revisionKey;
    savedCanvasStateKeyRef.current = incomingStateKey;
    localCanvasStateKeyRef.current = incomingStateKey;
    baseCanvasStateRef.current = remoteState;
    setNodes(nextNodes);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        void reactFlow.setViewport(nextViewport, { duration: 0 });
      });
    });
    clearCanvasSelection();
    setSaveState("saved");
  }, [activeCanvas, clearCanvasSelection, edges, nodes, reactFlow, setEdges, setNodes, titleDraft, viewport]);

  useEffect(() => {
    if (agentSessionsById.size === 0) return;
    setNodes((current) => {
      let changed = false;
      const nextNodes = current.map((node) => {
        if (!isCanvasChatNode(node)) return node;
        const sessionId = canvasChatSessionId(node.data);
        const session = sessionId ? agentSessionsById.get(sessionId) : null;
        if (!session) return node;
        const sessionData = chatNodeDataForSession(session);
        const nextData = {
          ...node.data,
          ...sessionData,
          entityType: node.data.entityType ?? "center.chat",
          entityId: node.data.entityId ?? session.id,
          entityPath: node.data.entityPath ?? buildWorkspaceChatsPath(session.id),
        };
        if (
          canvasChatNodeSessionSyncKey(nextData) === canvasChatNodeSessionSyncKey(node.data) &&
          node.data.entityType === nextData.entityType &&
          node.data.entityId === nextData.entityId &&
          node.data.entityPath === nextData.entityPath
        ) {
          return node;
        }
        changed = true;
        return {
          ...node,
          data: nextData,
        };
      });
      return changed ? nextNodes : current;
    });
  }, [agentSessionsById, setNodes]);

  const hasRunningChatNode = useMemo(
    () => nodes.some((node) => isCanvasChatNode(node) && node.data.chatStatus === "running"),
    [nodes],
  );

  useEffect(() => {
    if (!hasRunningChatNode) {
      return;
    }
    const interval = window.setInterval(() => {
      void refetchAgentSessions();
    }, 2500);
    return () => window.clearInterval(interval);
  }, [hasRunningChatNode, refetchAgentSessions]);

  const saveCanvas = useCallback(async (snapshot?: CanvasSaveSnapshot) => {
    if (activeCanvas == null) return;
    const snapshotNodes = persistCanvasNodes(snapshot?.nodes ?? nodes);
    const snapshotEdges = snapshot?.edges ?? edges;
    const nextViewport = normalizeCanvasViewport(snapshot?.viewport ?? viewport);
    const nextTitle = snapshot?.title?.trim() || titleDraft.trim() || "Untitled canvas";
    let nextState: CanvasFullState = {
      title: nextTitle,
      nodes: snapshotNodes,
      edges: snapshotEdges,
      viewport: nextViewport,
    };
    let nextStateKey = canvasStateKey(nextState);
    if (savedCanvasStateKeyRef.current === nextStateKey) {
      setSaveState("saved");
      return;
    }
    const saveRequestId = saveRequestIdRef.current + 1;
    saveRequestIdRef.current = saveRequestId;
    setSaveState("saving");
    setStatusMessage(null);
    try {
      const latestState = await runAction<"center.workspace.canvases.list", Record<string, never>, {
        canvases?: Array<{
          id: string;
          title: string;
          nodes?: WorkspaceCanvasNode[];
          edges?: WorkspaceCanvasEdge[];
          viewport?: Viewport | null;
          updatedAt?: string | null;
          currentRevisionId?: string | null;
        }>;
      }>({
        action: "center.workspace.canvases.list",
        opts: {},
      });
      if (saveRequestIdRef.current !== saveRequestId) {
        return;
      }
      const latestCanvas = latestState.canvases?.find((canvas) => canvas.id === activeCanvas.id);
      if (latestCanvas != null) {
        const latestRevisionKey = canvasRevisionKey(latestCanvas);
        const latestRemoteState: CanvasFullState = {
          title: latestCanvas.title,
          nodes: persistCanvasNodes(latestCanvas.nodes ?? []),
          edges: latestCanvas.edges ?? [],
          viewport: normalizeCanvasViewport(latestCanvas.viewport ?? { x: 0, y: 0, zoom: 1 }),
        };
        const baseState = baseCanvasStateRef.current;
        if (
          baseState != null &&
          latestRevisionKey !== loadedRevisionKeyRef.current &&
          !canvasJsonEqual(latestRemoteState, baseState)
        ) {
          const mergedState = mergeCanvasStateSafely({
            base: baseState,
            local: nextState,
            remote: latestRemoteState,
          });
          if (mergedState == null) {
            setSaveState("error");
            setStatusMessage("Canvas updated in the background; finish or save your local edit to refresh safely.");
            void refetchCanvases();
            return;
          }
          nextState = mergedState;
          nextStateKey = canvasStateKey(mergedState);
          setTitleDraft(mergedState.title);
          setEdges(mergedState.edges);
          setViewport(mergedState.viewport);
          setNodes(mergedState.nodes.map(withCanvasNodeDefaultPresentation));
          localCanvasStateKeyRef.current = nextStateKey;
          loadedRevisionKeyRef.current = latestRevisionKey;
          baseCanvasStateRef.current = latestRemoteState;
        }
      }
      await runAction({
        action: "center.workspace.canvases.patch",
        opts: {
          canvasId: activeCanvas.id,
          patch: {
            title: nextState.title,
            nodes: nextState.nodes,
            edges: nextState.edges,
            viewport: nextState.viewport,
          },
        },
      });
      // The patch is now committed server truth. Record it as the new base/saved
      // baseline even if a newer save superseded this request, so any queued save
      // reconciles against our own write instead of misreading it as a background
      // change and raising a false "Canvas updated in the background" conflict.
      savedCanvasStateKeyRef.current = nextStateKey;
      baseCanvasStateRef.current = nextState;
      if (saveRequestIdRef.current !== saveRequestId) {
        return;
      }
      localCanvasStateKeyRef.current = nextStateKey;
      setSaveState("saved");
      void refetchCanvases();
      scheduleRevisionsRefresh();
    } catch (error) {
      if (saveRequestIdRef.current !== saveRequestId) {
        return;
      }
      setSaveState("error");
      setStatusMessage(error instanceof Error ? error.message : String(error));
    }
  }, [activeCanvas, edges, nodes, refetchCanvases, scheduleRevisionsRefresh, titleDraft, viewport]);

  saveCanvasRef.current = saveCanvas;

  useEffect(() => {
    if (activeCanvas == null || loadedRevisionKeyRef.current == null) return;
    const nextStateKey = canvasStateKey({
      title: titleDraft.trim() || "Untitled canvas",
      nodes: persistCanvasNodes(nodes),
      edges,
      viewport: normalizeCanvasViewport(viewport),
    });
    localCanvasStateKeyRef.current = nextStateKey;
    if (
      savedCanvasStateKeyRef.current === nextStateKey ||
      explicitSaveTimerRef.current != null ||
      isCanvasInteractingRef.current
    ) {
      return;
    }
    if (saveTimerRef.current != null) {
      window.clearTimeout(saveTimerRef.current);
    }
    const saveDelay = immediateSaveAfterInteractionRef.current ? 0 : 900;
    immediateSaveAfterInteractionRef.current = false;
    saveTimerRef.current = window.setTimeout(() => {
      void saveCanvas();
      saveTimerRef.current = null;
    }, saveDelay);
    return () => {
      if (saveTimerRef.current != null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [activeCanvas, edges, nodes, saveCanvas, saveScheduleNonce, titleDraft, viewport]);

  useEffect(() => {
    return () => {
      if (explicitSaveTimerRef.current != null) {
        window.clearTimeout(explicitSaveTimerRef.current);
        explicitSaveTimerRef.current = null;
      }
      if (revisionsRefreshTimerRef.current != null) {
        window.clearTimeout(revisionsRefreshTimerRef.current);
        revisionsRefreshTimerRef.current = null;
      }
    };
  }, []);

  const createCanvas = useCallback(async () => {
    setStatusMessage(null);
    try {
      const result = (await runAction({
        action: "center.workspace.canvases.create",
        opts: { title: "Untitled canvas" },
      })) as { canvas?: WorkspaceCanvas };
      await refetchCanvases();
      if (result.canvas?.id) {
        navigate(buildWorkspaceCanvasPath(result.canvas.id), search);
      }
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : String(error));
    }
  }, [navigate, refetchCanvases, search]);

  useEffect(() => {
    if (
      autoCreatedCanvasRef.current ||
      !isAuthReady ||
      !isAuthenticated ||
      canvasesQuery.isLoading ||
      canvasesQuery.error ||
      canvasId ||
      canvases.length > 0
    ) {
      return;
    }
    autoCreatedCanvasRef.current = true;
    void createCanvas();
  }, [
    canvasId,
    canvases.length,
    canvasesQuery.error,
    canvasesQuery.isLoading,
    createCanvas,
    isAuthReady,
    isAuthenticated,
  ]);

  const onConnect = useCallback<OnConnect>(
    (connection: Connection) => {
      setSaveState("saving");
      let nextEdgesForSave: WorkspaceCanvasEdge[] | null = null;
      setEdges((current) => {
        const nextEdges = addEdge(connection, current);
        nextEdgesForSave = nextEdges;
        return nextEdges;
      });
      window.setTimeout(() => {
        if (nextEdgesForSave) {
          scheduleCanvasSave({ edges: nextEdgesForSave });
        }
      }, 0);
    },
    [scheduleCanvasSave, setEdges],
  );

  const addFileNodes = useCallback(
    (files: Array<Pick<WorkspaceFileListEntry, "id" | "fileName" | "contentType" | "size">>, instance: ReactFlowInstance<WorkspaceCanvasNode, WorkspaceCanvasEdge>, clientX: number, clientY: number) => {
      const basePosition = instance.screenToFlowPosition({ x: clientX, y: clientY });
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        const nextNodes = [
          ...current,
          ...files.map((file, index) =>
            makeEntityNode({
              entity: workspaceFileToEntityReference(file),
              position: {
                x: basePosition.x + index * 36,
                y: basePosition.y + index * 28,
              },
            }),
          ),
        ];
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setSaveState("saving");
      window.setTimeout(() => {
        if (nextNodesForSave) {
          scheduleCanvasSave({ nodes: nextNodesForSave });
        }
      }, 0);
    },
    [scheduleCanvasSave, setNodes],
  );

  const addAssetNode = useCallback(
    (asset: WorkspaceAsset, instance: ReactFlowInstance<WorkspaceCanvasNode, WorkspaceCanvasEdge>, clientX: number, clientY: number) => {
      const basePosition = instance.screenToFlowPosition({ x: clientX, y: clientY });
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        const nextNodes = [
          ...current,
          makeEntityNode({
            entity: workspaceAssetToEntityReference(asset),
            position: {
              x: basePosition.x,
              y: basePosition.y,
            },
          }),
        ];
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setSaveState("saving");
      window.setTimeout(() => {
        if (nextNodesForSave) {
          scheduleCanvasSave({ nodes: nextNodesForSave });
        }
      }, 0);
    },
    [scheduleCanvasSave, setNodes],
  );

  const addEntityNodes = useCallback(
    (entities: WorkspaceEntityReference[], position: { x: number; y: number }) => {
      if (entities.length === 0) {
        return;
      }
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        const nextNodes = [
          ...current,
          ...entities.map((entity, index) =>
            makeEntityNode({
              entity,
              position: {
                x: position.x + index * 32,
                y: position.y + index * 28,
              },
            }),
          ),
        ];
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setEntityPopoverState(null);
      setSaveState("saving");
      setStatusMessage(`Added ${entities.length} entit${entities.length === 1 ? "y" : "ies"} to canvas.`);
      window.setTimeout(() => {
        if (nextNodesForSave) {
          scheduleCanvasSave({ nodes: nextNodesForSave });
        }
      }, 0);
    },
    [scheduleCanvasSave, setNodes],
  );

  const handleCanvasEntityPopoverGesture = useCallback(
    (event: { target: EventTarget | null; clientX: number; clientY: number; preventDefault: () => void }) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (
        target.closest(
          ".react-flow__node, .react-flow__controls, .react-flow__minimap, .center-workspace-canvas-entity-popover-editor, button, input, textarea, select, a",
        )
      ) {
        return;
      }
      event.preventDefault();
      const flow = reactFlow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const canvasTitle = activeCanvas?.title?.trim() || "Untitled canvas";
      const canvasEntity = activeCanvasId
        ? { entityType: "center.canvas", entityId: activeCanvasId }
        : undefined;
      window.dispatchEvent(
        new CustomEvent("center:workspace-agent-prompt", {
          detail: {
            title: "Canvas agent prompt",
            label: "Canvas",
            contextMessage: [
              "The user opened this prompt by double-clicking the canvas background.",
              activeCanvasId ? `Canvas id: ${activeCanvasId}` : "",
              `Canvas title: ${canvasTitle}`,
              `Clicked canvas flow position: x=${Math.round(flow.x)}, y=${Math.round(flow.y)}.`,
              "Read .cursor/skills/inapp-canvas-structure/SKILL.md for canvas data, content analysis, and edit rules.",
              "For image/file questions, fetch canonical records and metadata from canvas node refs, then show multiple matches with render_query_view.",
              "For edits, read latest canvas state first and follow the canvas skill's merge rules.",
              "If adding a node, place it at or near the clicked flow position unless the user's prompt says otherwise.",
            ].filter((line) => line.trim() !== "").join("\n"),
            workspaceContext: {
              ...(workspaceContext ?? {
                visibleEntities: [],
                selectedEntities: [],
              }),
              route: {
                kind: "canvas",
                title: canvasTitle,
                pathname: activeCanvasId ? buildWorkspaceCanvasPath(activeCanvasId) : "/workspace/canvas",
                search,
              },
              ...(canvasEntity ? { activeEntity: canvasEntity } : {}),
              layout: {
                mode: "single",
                columns: [
                  {
                    page: "canvas",
                    entityId: activeCanvasId,
                    title: canvasTitle,
                  },
                ],
              },
            },
            sources: activeCanvasId
              ? [
                  {
                    kind: "canvas.click",
                    label: "Canvas click",
                    entity: canvasEntity,
                    data: {
                      canvasId: activeCanvasId,
                      flowPosition: {
                        x: flow.x,
                        y: flow.y,
                      },
                      title: canvasTitle,
                    },
                  },
                ]
              : [],
            related: canvasEntity ? [canvasEntity] : [],
            inlineCanvasResult: {
              canvasId: activeCanvasId,
              flowPosition: {
                x: flow.x,
                y: flow.y,
              },
              label: canvasTitle,
            },
            messageMetadata: {
              launchSurface: "canvas",
              canvasId: activeCanvasId,
              canvasClick: {
                x: flow.x,
                y: flow.y,
              },
            },
          },
        }),
      );
    },
    [activeCanvas?.title, activeCanvasId, reactFlow, search, workspaceContext],
  );

  const uploadFilesToCanvas = useCallback(
    async (fileList: File[], clientX: number, clientY: number) => {
      if (fileList.length === 0) {
        return;
      }
      const basePosition = reactFlow.screenToFlowPosition({ x: clientX, y: clientY });
      const pendingNodes = await Promise.all(
        fileList.map(async (file, index) => {
          const localId = `uploading-file:${crypto.randomUUID()}`;
          const preview = await createCanvasLocalMediaPreview(file);
          if (preview.previewUrl) {
            localUploadPreviewUrlsRef.current.set(localId, preview.previewUrl);
          }
          return makeUploadingFileNode({
            id: localId,
            file,
            position: {
              x: basePosition.x + index * 36,
              y: basePosition.y + index * 28,
            },
            previewUrl: preview.previewUrl,
            dimensions: preview.dimensions,
          });
        }),
      );
      setNodes((current) => [...current, ...pendingNodes]);
      refreshCanvasNodeInternals(pendingNodes.map((node) => node.id));

      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      for (const [index, pendingNode] of pendingNodes.entries()) {
        const file = fileList[index];
        const contentType = file.type || "application/octet-stream";
        try {
          const prep = (await runAction({
            action: "center.workspace.files.prepareUpload",
            opts: {
              fileName: file.name,
              size: file.size,
              contentType,
            },
          })) as WorkspaceEncryptedFileUploadPreparation;
          const upload = await prepareWorkspaceEncryptedUpload({
            blob: file,
            preparation: prep,
          });
          await putWorkspaceUploadWithProgress(prep.uploadUrl, upload.body, upload.contentType, (fraction) => {
            setNodes((current) => current.map((node) =>
              node.id === pendingNode.id
                ? {
                    ...node,
                    data: {
                      ...node.data,
                      uploadProgress: fraction,
                    },
                  }
                : node,
            ));
          });
          await runAction({
            action: "center.workspace.files.completeUpload",
            opts: upload.encryption
              ? { fileId: prep.fileId, encryption: upload.encryption }
              : { fileId: prep.fileId },
          });
          setNodes((current) => {
            const nextNodes = current.map((node) => {
              if (node.id !== pendingNode.id) {
                return node;
              }
              return withCanvasNodeDefaultPresentation({
                ...node,
                data: {
                  ...node.data,
                  fileId: prep.fileId,
                  fileName: prep.fileName,
                  contentType: prep.contentType,
                  size: prep.size,
                  entityType: "center.file",
                  entityId: prep.fileId,
                  entityKind: "file",
                  entityTitle: prep.fileName,
                  entitySubtitle: prep.contentType,
                  entityPath: buildWorkspaceFilePath(prep.fileId),
                  uploadStatus: undefined,
                  uploadProgress: undefined,
                  uploadError: undefined,
                },
              });
            });
            nextNodesForSave = nextNodes;
            return nextNodes;
          });
          refreshCanvasNodeInternals([pendingNode.id]);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          setStatusMessage(message);
          setNodes((current) => current.map((node) =>
            node.id === pendingNode.id
              ? {
                  ...node,
                  data: {
                    ...node.data,
                    uploadStatus: "error",
                    uploadProgress: null,
                    uploadError: message,
                  },
                }
              : node,
          ));
          refreshCanvasNodeInternals([pendingNode.id]);
          window.setTimeout(() => {
            const previewUrl = localUploadPreviewUrlsRef.current.get(pendingNode.id);
            if (previewUrl) {
              URL.revokeObjectURL(previewUrl);
              localUploadPreviewUrlsRef.current.delete(pendingNode.id);
            }
            setNodes((current) => current.filter((node) => node.id !== pendingNode.id));
          }, 5000);
        }
      }
      if (nextNodesForSave) {
        setSaveState("saving");
        scheduleCanvasSave({ nodes: nextNodesForSave }, 0);
      }
      await refetchFiles();
    },
    [reactFlow, refetchFiles, refreshCanvasNodeInternals, scheduleCanvasSave, setNodes],
  );

  const openStoryboardComposer = useCallback(
    (nodeRef: WorkspaceCanvasNode, _mode: "new-shot" | "continue") => {
      const node = nodes.find((entry) => entry.id === nodeRef.id) ?? nodeRef;
      replaceCanvasSelection(node);
      const opened = openEntityModal?.({ type: "chat" }) ?? false;
      setStatusMessage(opened ? "Opened contextual chat." : "Use Command-Option-A to open contextual chat.");
    },
    [nodes, openEntityModal, replaceCanvasSelection],
  );

  const updatePromptNodeData = useCallback(
    (nodeId: string, update: (data: WorkspaceCanvasNodeData) => WorkspaceCanvasNodeData, delayMs = 900) => {
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      setNodes((current) => {
        const nextNodes = current.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                data: update(node.data),
              }
            : node,
        );
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setSaveState("saving");
      window.setTimeout(() => {
        if (nextNodesForSave) {
          scheduleCanvasSave({ nodes: nextNodesForSave }, delayMs);
        }
      }, 0);
    },
    [scheduleCanvasSave, setNodes],
  );

  const updatePromptNodePrompt = useCallback(
    (nodeId: string, prompt: string) => {
      updatePromptNodeData(nodeId, (data) => ({ ...data, prompt, promptError: null }));
    },
    [updatePromptNodeData],
  );

  const addPromptNodeAttachment = useCallback(
    (nodeId: string, attachment: WorkspaceComposerAttachment) => {
      updatePromptNodeData(nodeId, (data) => {
        const current = data.promptEntityAttachments ?? [];
        return {
          ...data,
          promptEntityAttachments: current.some((entry) => entry.id === attachment.id)
            ? current
            : [...current, attachment],
          promptError: null,
        };
      });
    },
    [updatePromptNodeData],
  );

  const updatePromptNodeAttachment = useCallback(
    (nodeId: string, attachment: WorkspaceComposerAttachment) => {
      updatePromptNodeData(nodeId, (data) => ({
        ...data,
        promptEntityAttachments: (data.promptEntityAttachments ?? []).map((entry) =>
          entry.id === attachment.id ? attachment : entry,
        ),
        promptError: null,
      }));
    },
    [updatePromptNodeData],
  );

  const removePromptNodeAttachment = useCallback(
    (nodeId: string, attachmentId: string) => {
      updatePromptNodeData(nodeId, (data) => ({
        ...data,
        promptSelectedReferenceFileIds: (data.promptSelectedReferenceFileIds ?? []).filter((fileId) => fileId !== attachmentId),
        promptEntityAttachments: (data.promptEntityAttachments ?? []).filter((attachment) => attachment.id !== attachmentId),
        promptError: null,
      }));
    },
    [updatePromptNodeData],
  );

  const closePromptNode = useCallback(
    (nodeId: string) => {
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      let nextEdgesForSave: WorkspaceCanvasEdge[] | null = null;
      setNodes((current) => {
        const nextNodes = current.filter((node) => node.id !== nodeId);
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setEdges((current) => {
        const nextEdges = current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId);
        nextEdgesForSave = nextEdges;
        return nextEdges;
      });
      setSaveState("saving");
      window.setTimeout(() => {
        if (nextNodesForSave && nextEdgesForSave) {
          scheduleCanvasSave({ nodes: nextNodesForSave, edges: nextEdgesForSave }, 0);
        }
      }, 0);
    },
    [scheduleCanvasSave, setEdges, setNodes],
  );

  const persistNodeReferenceSelection = useCallback((nodeId: string, referenceFileIds: string[]) => {
    let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
    setNodes((current) => {
      const nextNodes = current.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                referenceFileIds,
              },
            }
          : node,
      );
      nextNodesForSave = nextNodes;
      return nextNodes;
    });
    window.setTimeout(() => {
      if (nextNodesForSave) {
        void saveCanvas({ nodes: nextNodesForSave });
      }
    }, 0);
  }, [saveCanvas, setNodes]);

  const closeCanvasAssistantStream = useCallback((sessionId: string) => {
    const stream = canvasAssistantStreamsRef.current.get(sessionId);
    if (!stream) {
      return;
    }
    canvasAssistantStreamsRef.current.delete(sessionId);
    try {
      stream.close();
    } catch {
      // ignore
    }
  }, []);

  const updateCanvasAssistantStreamState = useCallback((
    sessionId: string,
    updater: (current: CanvasAssistantLiveStreamState) => CanvasAssistantLiveStreamState,
  ) => {
    setCanvasAssistantStreamStatesBySessionId((current) => {
      const next = new Map(current);
      next.set(
        sessionId,
        updater(next.get(sessionId) ?? {
          isStreaming: true,
          statusMessage: "Thinking...",
          text: "",
          toolCalls: [],
        }),
      );
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      for (const stream of canvasAssistantStreamsRef.current.values()) {
        try {
          stream.close();
        } catch {
          // ignore
        }
      }
      canvasAssistantStreamsRef.current.clear();
    };
  }, []);

  const attachCanvasAssistantStream = useCallback((sessionId: string, sid: string, _wsPath?: string) => {
    const trimmedSessionId = sessionId.trim();
    const trimmedSid = sid.trim();
    if (!trimmedSessionId || !trimmedSid) {
      return;
    }
    closeCanvasAssistantStream(trimmedSessionId);
    updateCanvasAssistantStreamState(trimmedSessionId, () => ({
      isStreaming: true,
      statusMessage: "Thinking...",
      text: "",
      toolCalls: [],
    }));
    const stream = attachClientStream<WorkspaceAssistantStreamFrame, WorkspaceAssistantStreamInput>(
      { sid: trimmedSid },
      resolvePhase1ActionEndpointUrl(),
    );
    canvasAssistantStreamsRef.current.set(trimmedSessionId, stream);

    const unsubscribeMessage = stream.onMessage((payload) => {
      try {
        if (payload.type === "artifact") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            statusMessage: "Displaying results...",
          }));
          setNodes((current) =>
            current.map((node) => {
              if (!isCanvasChatNode(node) || canvasChatSessionId(node.data) !== trimmedSessionId) {
                return node;
              }
              return {
                ...node,
                data: appendCanvasChatOutputArtifact(node.data, payload.artifact),
              };
            }),
          );
          return;
        }
        if (payload.type === "status") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: true,
            statusMessage: payload.message,
          }));
          return;
        }
        if (payload.type === "text_delta") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: true,
            text: `${current.text}${payload.text}`,
          }));
          return;
        }
        if (payload.type === "tool_call") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: true,
            statusMessage: `Using ${payload.name}...`,
            toolCalls: upsertCanvasLiveToolCall(current.toolCalls, payload.callId, {
              name: payload.name,
              status: "running",
              input: payload.input,
            }),
          }));
          return;
        }
        if (payload.type === "tool_result" && payload.name === "generate_image" && !payload.isError) {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: true,
            statusMessage: `${payload.name} finished.`,
            toolCalls: upsertCanvasLiveToolCall(current.toolCalls, payload.callId, {
              name: payload.name,
              status: "completed",
              output: payload.output,
            }),
          }));
          const artifact = canvasGeneratedImagesArtifactFromToolResult(payload.output);
          if (!artifact) {
            return;
          }
          setNodes((current) =>
            current.map((node) => {
              if (!isCanvasChatNode(node) || canvasChatSessionId(node.data) !== trimmedSessionId) {
                return node;
              }
              return {
                ...node,
                data: appendCanvasChatOutputArtifact(node.data, artifact),
              };
            }),
          );
          return;
        }
        if (payload.type === "tool_result") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: true,
            statusMessage: payload.isError ? `${payload.name} returned an error.` : `${payload.name} finished.`,
            toolCalls: upsertCanvasLiveToolCall(current.toolCalls, payload.callId, {
              name: payload.name,
              status: payload.isError ? "error" : "completed",
              output: payload.output,
              error: payload.isError ? payload.output : undefined,
            }),
          }));
          return;
        }
        if (payload.type === "complete" || payload.type === "error") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: false,
            statusMessage: payload.type === "error" ? payload.message : null,
          }));
          closeCanvasAssistantStream(trimmedSessionId);
          void refetchAgentSessions();
        }
        if (payload.type === "stream_status") {
          updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
            ...current,
            isStreaming: false,
            statusMessage: payload.message ?? liveCanvasStreamStatusLabel(payload.status),
          }));
          closeCanvasAssistantStream(trimmedSessionId);
          void refetchAgentSessions();
        }
      } catch {
        // ignore invalid stream frames
      }
    });
    const unsubscribeError = stream.onError(() => {
      updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
        ...current,
        isStreaming: false,
        statusMessage: "Response stream disconnected.",
      }));
      closeCanvasAssistantStream(trimmedSessionId);
      void refetchAgentSessions();
    });
    const unsubscribeClose = stream.onClose(() => {
      unsubscribeMessage();
      unsubscribeError();
      unsubscribeClose();
      updateCanvasAssistantStreamState(trimmedSessionId, (current) => ({
        ...current,
        isStreaming: false,
        statusMessage: current.statusMessage === "Thinking..." ? null : current.statusMessage,
      }));
      closeCanvasAssistantStream(trimmedSessionId);
      void refetchAgentSessions();
    });
  }, [closeCanvasAssistantStream, refetchAgentSessions, setNodes, updateCanvasAssistantStreamState]);

  const canvasAssistantStreamContext = useMemo<CanvasAssistantStreamContextValue>(
    () => ({
      attachAssistantStream: attachCanvasAssistantStream,
      refetchAgentSessions: () => {
        void refetchAgentSessions();
      },
      activeCanvasId,
      workspaceContext,
      streamStatesBySessionId: canvasAssistantStreamStatesBySessionId,
    }),
    [activeCanvasId, attachCanvasAssistantStream, canvasAssistantStreamStatesBySessionId, refetchAgentSessions, workspaceContext],
  );

  const submitPromptNode = useCallback(async (promptNodeId: string, submittedPrompt?: string) => {
    const promptNode = nodes.find((entry) => entry.id === promptNodeId);
    if (!promptNode || promptNode.type !== "prompt" || promptNode.data.promptIsSubmitting) {
      return;
    }
    const sourceNodeId = promptNode.data.promptSourceNodeId ?? "";
    const node = nodes.find((entry) => entry.id === sourceNodeId);
    if (!node) {
      updatePromptNodeData(promptNodeId, (data) => ({ ...data, promptError: "Canvas node is no longer available." }), 0);
      return;
    }
    const referenceFileIds = (promptNode.data.promptSelectedReferenceFileIds ?? [])
      .map((id) => id.trim())
      .filter((id, index, ids) => id !== "" && ids.indexOf(id) === index);
    const prompt = (typeof submittedPrompt === "string" ? submittedPrompt : promptNode.data.prompt ?? "").trim();
    if (prompt === "" || referenceFileIds.length > 8) {
      updatePromptNodeData(promptNodeId, (data) => ({ ...data, promptError: "Add a prompt and choose up to 8 references." }), 0);
      return;
    }
    updatePromptNodeData(promptNodeId, (data) => ({ ...data, promptIsSubmitting: true, promptError: null }), 0);
    persistNodeReferenceSelection(node.id, referenceFileIds);
    try {
      const sourceLabel =
        node.data.assetName ||
        node.data.entityTitle ||
        node.data.fileName ||
        node.data.label ||
        "canvas reference";
      const entityAttachment = canvasNodeEntityAttachment(node);
      const message = [
        prompt,
        referenceFileIds.length > 0
          ? `Use these workspace referenceFileIds when visual references are useful: ${JSON.stringify(referenceFileIds)}.`
          : "",
      ].filter((line) => line.trim() !== "").join("\n\n");
      const entityAttachments = [
        ...(entityAttachment ? [entityAttachment] : []),
        ...(promptNode.data.promptEntityAttachments ?? []).flatMap((attachment): WorkspaceAssistantEntityAttachment[] =>
          attachment.kind === "entity"
            ? [
                {
                  entityType: attachment.entity.entityType,
                  entityId: attachment.entity.entityId,
                  ...(attachment.transform ? { attachmentTransform: attachment.transform } : {}),
                },
              ]
            : [],
        ),
      ].filter(
        (attachment, index, all) =>
          all.findIndex(
            (candidate) =>
              candidate.entityType === attachment.entityType &&
              candidate.entityId === attachment.entityId,
          ) === index,
      );
      await warmSharedActionStreamWs(resolvePhase1ActionEndpointUrl());
      const response = (await runAction({
        action: "center.workspace.assistant.send",
        opts: {
          message,
          entityAttachments,
          attachmentFileIds: referenceFileIds,
          sources: [
            {
              kind: "canvas.prompt",
              data: {
                canvasId: activeCanvasId,
                sourceNodeId: node.id,
                sourceLabel,
                referenceFileIds,
              },
            },
          ],
          related: [
            ...(node.data.assetId ? [{ entityType: "center.asset", entityId: node.data.assetId }] : []),
            ...referenceFileIds.map((fileId) => ({ entityType: "center.file", entityId: fileId })),
          ],
          workspaceContext: workspaceContext ?? undefined,
        },
      })) as WorkspaceAssistantSendResponse;
      const threadId = response.thread?.id?.trim();
      if (!threadId) {
        throw new Error("Image generation chat was created without a thread id.");
      }
      const chatNodeBase = makeChatNode({
        sessionId: threadId,
        title: response.thread?.title || "Canvas prompt",
        prompt,
        status: "running",
        model: response.thread?.model ?? null,
        position: promptNode.position,
        style: promptNode.style ?? canvasNodeDefaultStyle("chat"),
      });
      const chatNode: WorkspaceCanvasNode = {
        ...chatNodeBase,
        data: {
          ...chatNodeBase.data,
          assistantSid: response.sid?.trim() || undefined,
          assistantWsPath: response.wsPath?.trim() || undefined,
          streamingOutputArtifacts: [],
        },
      };
      const edgeId = `edge:${node.id}:${chatNode.id}`;
      let nextNodesForSave: WorkspaceCanvasNode[] | null = null;
      let nextEdgesForSave: WorkspaceCanvasEdge[] | null = null;
      setNodes((current) => {
        const nextNodes = current.some((entry) => entry.id === chatNode.id)
          ? current.filter((entry) => entry.id !== promptNodeId)
          : current.map((entry) => (entry.id === promptNodeId ? chatNode : entry));
        nextNodesForSave = nextNodes;
        return nextNodes;
      });
      setEdges((current) => {
        const nextEdges = [
          ...current.filter((edge) => edge.source !== promptNodeId && edge.target !== promptNodeId && edge.id !== edgeId),
          { id: edgeId, source: node.id, target: chatNode.id },
        ];
        nextEdgesForSave = nextEdges;
        return nextEdges;
      });
      replaceCanvasSelection(chatNode);
      setStatusMessage("Canvas prompt started.");
      window.setTimeout(() => {
        if (nextNodesForSave && nextEdgesForSave) {
          void saveCanvas({ nodes: nextNodesForSave, edges: nextEdgesForSave });
        }
      }, 0);
      void refetchAgentSessions();
    } catch (error) {
      updatePromptNodeData(promptNodeId, (data) => ({
        ...data,
        promptIsSubmitting: false,
        promptError: error instanceof Error ? error.message : String(error),
      }), 0);
    }
  }, [
    activeCanvasId,
    attachCanvasAssistantStream,
    nodes,
    persistNodeReferenceSelection,
    refetchAgentSessions,
    replaceCanvasSelection,
    saveCanvas,
    setEdges,
    setNodes,
    updatePromptNodeData,
    workspaceContext,
  ]);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const draggedAsset = parseDraggedWorkspaceAssetData(event);
      if (draggedAsset?.assetId) {
        const asset = assetsById.get(draggedAsset.assetId) ?? {
          id: draggedAsset.assetId,
          kind: draggedAsset.kind,
          name: draggedAsset.name,
          description: draggedAsset.description ?? "",
          imageFileIds: draggedAsset.imageFileIds,
          referenceImageFileIds: draggedAsset.referenceImageFileIds ?? [],
          createdAt: "",
          updatedAt: "",
        };
        addAssetNode(asset, reactFlow, event.clientX, event.clientY);
        return;
      }
      const draggedEntity = readWorkspaceEntityDragData(event.dataTransfer) ?? getActiveWorkspaceEntityDragData();
      if (draggedEntity) {
        addEntityNodes(
          [workspaceEntityReferenceFromDragData(draggedEntity, assetsById, filesById)],
          reactFlow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
        );
        return;
      }
      const draggedFileIds = parseDraggedWorkspaceFileIds(event);
      if (draggedFileIds.length > 0) {
        addFileNodes(
          draggedFileIds.map((id) => filesById.get(id)).filter((file): file is WorkspaceFileListEntry => file != null),
          reactFlow,
          event.clientX,
          event.clientY,
        );
        return;
      }
      const droppedFiles = Array.from(event.dataTransfer.files ?? []);
      if (droppedFiles.length > 0) {
        void uploadFilesToCanvas(droppedFiles, event.clientX, event.clientY);
      }
    },
    [addAssetNode, addEntityNodes, addFileNodes, assetsById, filesById, reactFlow, uploadFilesToCanvas],
  );

  const fanOutChatImages = useCallback((nodeRef: WorkspaceCanvasNode) => {
    const sourceNode = nodes.find((node) => node.id === nodeRef.id) ?? nodeRef;
    const generatedImages = (sourceNode.data.generatedImages ?? []).filter((image) => Boolean(image.fileId?.trim()));
    if (!isCanvasChatNode(sourceNode) || generatedImages.length === 0) {
      setStatusMessage("No chat media to fan out.");
      return;
    }
    const existingFileIds = new Set(
      nodes
        .map((node) => node.data.fileId?.trim())
        .filter((fileId): fileId is string => Boolean(fileId)),
    );
    const createdNodes = generatedImages
      .filter((image) => {
        const fileId = image.fileId?.trim() ?? "";
        return Boolean(fileId && !existingFileIds.has(fileId));
      })
      .map((image, index) =>
        makeGeneratedImageNode({
          image,
          sourceNode,
          position: {
            x: sourceNode.position.x + canvasNodeRenderedWidth(sourceNode) + 80 + (index % 3) * 250,
            y: sourceNode.position.y + Math.floor(index / 3) * 150,
          },
        }),
      );
    if (createdNodes.length === 0) {
      setStatusMessage("That chat media is already fanned out.");
      return;
    }
    const nextNodes = [...nodes, ...createdNodes];
    const existingEdgeIds = new Set(edges.map((edge) => edge.id));
    const createdEdges = createdNodes.flatMap((node) => {
      const edgeId = `edge:${sourceNode.id}:${node.id}`;
      return existingEdgeIds.has(edgeId)
        ? []
        : [{
            id: edgeId,
            source: sourceNode.id,
            target: node.id,
          }];
    });
    const nextEdges = createdEdges.length > 0 ? [...edges, ...createdEdges] : edges;
    setNodes(nextNodes);
    setEdges(nextEdges);
    replaceCanvasSelection(createdNodes[0] ?? sourceNode);
    setSaveState("saving");
    setStatusMessage(`Fanned out ${createdNodes.length} image${createdNodes.length === 1 ? "" : "s"}.`);
    scheduleCanvasSave({ nodes: nextNodes, edges: nextEdges });
  }, [edges, nodes, replaceCanvasSelection, scheduleCanvasSave, setEdges, setNodes]);

  const canvasPromptNodeContext = useMemo<CanvasPromptNodeContextValue>(() => ({
    assetsById,
    filesById,
    onPromptChange: updatePromptNodePrompt,
    onAddAttachment: addPromptNodeAttachment,
    onUpdateAttachment: updatePromptNodeAttachment,
    onRemoveAttachment: removePromptNodeAttachment,
    onClose: closePromptNode,
    onSubmit: submitPromptNode,
  }), [
    addPromptNodeAttachment,
    assetsById,
    closePromptNode,
    filesById,
    removePromptNodeAttachment,
    submitPromptNode,
    updatePromptNodeAttachment,
    updatePromptNodePrompt,
  ]);

  const canvasNodeActionContext = useMemo<CanvasNodeActionContextValue>(() => ({
    getActions: (nodeRef) => {
      const node = nodes.find((entry) => entry.id === nodeRef.id) ?? nodeRef;
      const actions: CanvasNodeAction[] = [];
      const storyboardReferenceCount = storyboardReferenceIdsForNode(node, assetsById).length;
      const normalizedEntityType = node.data.entityType ? normalizeWorkspaceEntityType(node.data.entityType) : "";
      const isAssetReference = Boolean(node.data.assetId || normalizedEntityType === "center.asset");
      if (node.type !== "prompt") {
        actions.push({
          id: "canvas.prompt",
          label: "Chat",
          title: storyboardReferenceCount > 0
            ? `Open contextual chat for this node with ${storyboardReferenceCount} reference image${storyboardReferenceCount === 1 ? "" : "s"}`
            : "Open contextual chat for this node",
          icon: <FiMessageCircle aria-hidden />,
          onSelect: () => openStoryboardComposer(node, isAssetReference ? "new-shot" : "continue"),
        });
      }
      const generatedImageCount = isCanvasChatNode(node)
        ? (node.data.generatedImages ?? []).filter((image) => Boolean(image.fileId?.trim())).length
        : 0;
      if (generatedImageCount > 0) {
        actions.push({
          id: "chat.fanOutGeneratedImages",
          label: "Fan out media",
          title: `Fan out ${generatedImageCount} chat media item${generatedImageCount === 1 ? "" : "s"}`,
          icon: <FiMaximize2 aria-hidden />,
          onSelect: () => fanOutChatImages(node),
        });
      }
      return actions;
    },
  }), [assetsById, fanOutChatImages, nodes, openStoryboardComposer]);

  const nodeContextMenuNode = useMemo(() => {
    if (nodeContextMenu == null) {
      return null;
    }
    return nodes.find((node) => node.id === nodeContextMenu.nodeId) ?? null;
  }, [nodeContextMenu, nodes]);

  useEffect(() => {
    if (nodeContextMenu == null) {
      return;
    }
    if (nodeContextMenuNode == null) {
      setNodeContextMenu(null);
      return;
    }

    function close() {
      setNodeContextMenu(null);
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
  }, [nodeContextMenu, nodeContextMenuNode]);

  const copyCanvasNodeLink = useCallback(
    async (nodeId: string) => {
      if (!activeCanvasId) {
        return;
      }
      const link = buildCanvasNodeAbsoluteLink(activeCanvasId, nodeId, search);
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard unavailable.");
        }
        await navigator.clipboard.writeText(link);
        setStatusMessage("Copied node link.");
      } catch (err) {
        setStatusMessage(link);
      }
    },
    [activeCanvasId, search],
  );

  const openNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: WorkspaceCanvasNode) => {
      event.preventDefault();
      event.stopPropagation();
      replaceCanvasSelection(node);
      setNodeContextMenu({ nodeId: node.id, x: event.clientX, y: event.clientY });
    },
    [replaceCanvasSelection],
  );

  const handleCanvasNodeContextMenuCapture = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target instanceof Element ? event.target : null;
      const nodeElement = target?.closest(".react-flow__node");
      const nodeId = nodeElement?.getAttribute("data-id")?.trim() ?? "";
      if (!nodeId) {
        return;
      }
      const node = nodesRef.current.find((entry) => entry.id === nodeId);
      if (!node) {
        return;
      }
      openNodeContextMenu(event, node);
    },
    [openNodeContextMenu],
  );

  const refreshChatNodes = useCallback(async () => {
    await refetchAgentSessions();
    await refetchRevisions();
  }, [refetchAgentSessions, refetchRevisions]);

  const restoreRevision = useCallback(async (revisionId: string) => {
    if (activeCanvas == null) return;
    clearCanvasLayoutHistory();
    applyingCanvasHistoryRef.current = true;
    await runAction({
      action: "center.workspace.canvases.revisions.setCurrent",
      opts: {
        canvasId: activeCanvas.id,
        revisionId,
      },
    });
    await refetchCanvases();
    await refetchRevisions();
    window.setTimeout(() => {
      applyingCanvasHistoryRef.current = false;
    }, 0);
  }, [activeCanvas, clearCanvasLayoutHistory, refetchCanvases, refetchRevisions]);

  useEffect(() => {
    setRedoCanvasRevisionIds([]);
  }, [activeCanvasId]);

  useEffect(() => {
    if (!applyingCanvasHistoryRef.current) {
      setRedoCanvasRevisionIds([]);
    }
  }, [activeCanvas?.currentRevisionId]);

  const canvasHistoryIndex = useMemo(() => {
    const currentRevisionId = activeCanvas?.currentRevisionId;
    if (!currentRevisionId) {
      return -1;
    }
    return revisionsQuery.data?.revisions?.findIndex((revision) => revision.id === currentRevisionId) ?? -1;
  }, [activeCanvas?.currentRevisionId, revisionsQuery.data?.revisions]);

  const undoCanvasHistory = useCallback(() => {
    const revisions = revisionsQuery.data?.revisions ?? [];
    const currentRevisionId = activeCanvas?.currentRevisionId;
    if (!currentRevisionId || canvasHistoryIndex < 0) {
      return;
    }
    const previous = revisions[canvasHistoryIndex + 1];
    if (!previous) {
      return;
    }
    setRedoCanvasRevisionIds((current) => [currentRevisionId, ...current]);
    void restoreRevision(previous.id);
  }, [activeCanvas?.currentRevisionId, canvasHistoryIndex, restoreRevision, revisionsQuery.data?.revisions]);

  const redoCanvasHistory = useCallback(() => {
    const [nextRevisionId, ...rest] = redoCanvasRevisionIds;
    if (!nextRevisionId) {
      return;
    }
    setRedoCanvasRevisionIds(rest);
    void restoreRevision(nextRevisionId);
  }, [redoCanvasRevisionIds, restoreRevision]);

  const canvasLayoutUndoScope = useMemo(
    () => ({
      id: "workspace.canvas.layout",
      label: "Canvas",
      priority: 50,
      active: Boolean(
        activeCanvasId &&
        (canvasLayoutUndoStackRef.current.length > 0 || canvasLayoutRedoStackRef.current.length > 0),
      ),
      canUndo: canvasLayoutUndoStackRef.current.length > 0,
      canRedo: canvasLayoutRedoStackRef.current.length > 0,
      undoLabel: "Undo canvas movement",
      redoLabel: "Redo canvas movement",
      onUndo: undoCanvasLayout,
      onRedo: redoCanvasLayout,
    }),
    [activeCanvasId, canvasLayoutUndoVersion, redoCanvasLayout, undoCanvasLayout],
  );
  useWorkspaceUndoScope(canvasLayoutUndoScope);

  const canvasUndoScope = useMemo(
    () => ({
      id: "workspace.canvas.history",
      label: "Canvas",
      priority: 10,
      active: Boolean(activeCanvasId),
      canUndo: canvasHistoryIndex >= 0 && Boolean(revisionsQuery.data?.revisions?.[canvasHistoryIndex + 1]),
      canRedo: redoCanvasRevisionIds.length > 0,
      undoLabel: "Undo canvas change",
      redoLabel: "Redo canvas change",
      onUndo: undoCanvasHistory,
      onRedo: redoCanvasHistory,
    }),
    [
      activeCanvasId,
      canvasHistoryIndex,
      redoCanvasHistory,
      redoCanvasRevisionIds.length,
      revisionsQuery.data?.revisions,
      undoCanvasHistory,
    ],
  );
  useWorkspaceUndoScope(canvasUndoScope);

  if (!isAuthReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="canvas"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        listTitle="Canvas"
        detailTitle="Canvas editor"
        label="Loading session."
      />
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (canvasesQuery.isLoading) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="canvas"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        listTitle="Canvas"
        detailTitle="Canvas editor"
        label="Loading canvas from the workspace backend."
      />
    );
  }

  if (canvasesQuery.error) {
    return <WorkspaceErrorToast actionName="workspace.canvas" message={canvasesQuery.error.message} />;
  }

  const canvasRevisions = revisionsQuery.data?.revisions ?? [];
  const visibleCanvasRevisions = canvasRevisions.slice(0, revisionRenderLimit);
  const hasHiddenCanvasRevisions = visibleCanvasRevisions.length < canvasRevisions.length;

  const canvasRevisionsPanel = (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader
        title="Revisions"
        splitColumnSide="right"
        leading={<FiClock aria-hidden />}
        actions={
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            icon={<FiRefreshCw />}
            aria-label="Refresh revisions"
            title="Refresh revisions"
            onClick={() => void refreshChatNodes()}
          />
        }
      />
      <div style={{ flex: 1, minHeight: 0, overflowX: "hidden", overflowY: "auto" }}>
        {revisionsQuery.error ? (
          <WorkspaceErrorToast actionName="workspace.canvas.revisions" message={revisionsQuery.error.message} />
        ) : revisionsQuery.isLoading && canvasRevisions.length === 0 ? (
          <WorkspaceInlineLoading label="Loading revisions" style={{ margin: 0 }} />
        ) : canvasRevisions.length === 0 ? (
          <WorkspaceListEmptyState>Revisions appear here after the first autosave.</WorkspaceListEmptyState>
        ) : (
          <>
            <WorkspaceListView selectionSource="workspace.canvas.revisions">
              {visibleCanvasRevisions.map((revision) => {
                const revisionTimeLabel = formatRevisionTime(revision.createdAt);
                return (
                  <WorkspaceListItem
                    key={revision.id}
                    selectionEntity={{
                      entityType: "center.canvasRevision",
                      entityId: revision.id,
                      label: revisionTimeLabel,
                      path: activeCanvas ? buildWorkspaceCanvasPath(activeCanvas.id) : undefined,
                      text: revision.isCurrent ? "Current revision" : "Stored revision",
                    }}
                  >
                    <WorkspaceButton
                      type="button"
                      appearance="documentListItem"
                      selected={revision.isCurrent}
                      disabled={revision.isCurrent}
                      onClick={() => void restoreRevision(revision.id)}
                      title={revisionTimeLabel}
                      style={{ opacity: revision.isCurrent ? 0.82 : 1 }}
                    >
                      <WorkspaceListRow
                        title={revisionTimeLabel}
                        titleText={revisionTimeLabel}
                        token={
                          <ContentContextItem
                            brand={revision.isCurrent ? "--center-brand-gold-muted" : undefined}
                            accent={revision.isCurrent ? undefined : "default"}
                            style={
                              revision.isCurrent
                                ? { flexShrink: 0 }
                                : {
                                    minHeight: "unset",
                                    padding: "0.12rem 0.45rem",
                                    fontSize: "0.68rem",
                                    fontWeight: 650,
                                    lineHeight: 1.2,
                                  }
                            }
                          >
                            {revision.isCurrent ? "Current" : "Restore"}
                          </ContentContextItem>
                        }
                        tokenTitle={revision.isCurrent ? "Current revision" : "Restore revision"}
                      />
                    </WorkspaceButton>
                  </WorkspaceListItem>
                );
              })}
            </WorkspaceListView>
            {hasHiddenCanvasRevisions ? (
              <div style={{ padding: `${WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VALUE} ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}` }}>
                <WorkspaceButton
                  type="button"
                  appearance="chrome"
                  size="sm"
                  onClick={() => setRevisionRenderLimit((current) => current + CANVAS_REVISION_BATCH_SIZE)}
                  style={{ width: "100%" }}
                >
                  Show more revisions
                </WorkspaceButton>
              </div>
            ) : null}
          </>
        )}
      </div>
    </WorkspaceColumnView>
  );

  const rightPanel = activeCanvas == null ? (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <div style={{ display: "grid", height: "100%", placeItems: "center" }}>
        <WorkspaceButton type="button" appearance="primary" onClick={() => void createCanvas()}>
          New canvas
        </WorkspaceButton>
      </div>
    </WorkspaceColumnView>
  ) : (
    <WorkspacePersistedColumnSplit
      storageKey="canvas-detail-revisions"
      initialSizes={[76, 24]}
      minWidths={[360, 220]}
      gutterPx={4}
      leftPadding="0"
      leftPanelOverflow="hidden"
      rightPanelOverflow="hidden"
      panelGap="0"
      contentPanel="left"
      primaryPanel="left"
      collapseSupportingBelowPx={720}
      leftPanel={
        <WorkspaceColumnView grow padding="none" scroll="hidden">
          <WorkspaceColumnHeader
            railLabel={titleDraft.trim() || "Untitled canvas"}
            title={
              <input
                value={titleDraft}
                onChange={(event) => {
                  const nextTitle = event.currentTarget.value;
                  setTitleDraft(nextTitle);
                  setSaveState("saving");
                  scheduleCanvasSave({ title: nextTitle });
                }}
                onBlur={() => void saveCanvas()}
                aria-label="Canvas title"
                style={{
                  minWidth: 0,
                  width: "100%",
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  color: "var(--workspace-text)",
                  font: "inherit",
                  fontSize: "0.88rem",
                  fontWeight: 650,
                  lineHeight: 1,
                }}
              />
            }
            titleAreaStyle={{ flex: "1 1 auto" }}
            titleStyle={{ display: "flex", flex: "1 1 auto", letterSpacing: 0, textTransform: "none" }}
          />
          <div
            ref={canvasStageRef}
            data-canvas-stage="true"
            style={{
              position: "relative",
              flex: "1 1 0",
              minHeight: "18rem",
              height: "100%",
              width: "100%",
              overflow: "hidden",
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={handleDrop}
            onClickCapture={(event) => {
              if (event.detail === 2) {
                handleCanvasEntityPopoverGesture(event);
              }
            }}
            onContextMenuCapture={handleCanvasNodeContextMenuCapture}
            onWheelCapture={handleCanvasWheelCapture}
            onDoubleClickCapture={(event) => {
              handleCanvasEntityPopoverGesture(event);
            }}
          >
            <style>
              {`
                [data-canvas-stage="true"] .react-flow__viewport {
                  will-change: transform;
                }
                [data-canvas-stage="true"] .center-canvas-chat-node-titlebar {
                  box-sizing: border-box;
                  max-height: 0;
                  opacity: 0;
                  overflow: hidden;
                  padding: 0 0.62rem;
                  border: 1px solid transparent;
                  border-bottom-color: transparent;
                  border-radius: 0.34rem 0.34rem 0 0;
                  box-shadow: none;
                  pointer-events: none;
                  transition:
                    opacity 120ms ease,
                    max-height 120ms ease,
                    padding 120ms ease,
                    border-color 120ms ease,
                    box-shadow 120ms ease;
                }
                [data-canvas-stage="true"] .center-canvas-chat-node:hover .center-canvas-chat-node-titlebar,
                [data-canvas-stage="true"] .center-canvas-chat-node[data-selected="true"] .center-canvas-chat-node-titlebar {
                  max-height: 2rem;
                  opacity: 1;
                  padding: 0.38rem 0.62rem;
                  border-color: rgba(82, 82, 91, 0.5);
                  border-bottom-color: var(--workspace-border);
                  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24);
                  pointer-events: auto;
                }
              `}
            </style>
            <CanvasEntityCardContext.Provider value={canvasEntityCardContext}>
              <CanvasInteractionContext.Provider value={canvasInteractionContext}>
                  <CanvasConnectionContext.Provider value={canvasConnectionContext}>
                  <CanvasNodeActionContext.Provider value={canvasNodeActionContext}>
                    <CanvasAssistantStreamContext.Provider value={canvasAssistantStreamContext}>
                    <CanvasPromptNodeContext.Provider value={canvasPromptNodeContext}>
                      <ReactFlow
                      nodes={nodes}
                      edges={edges}
                      nodeTypes={nodeTypes}
                      colorMode={workspaceCanvasFlowColorMode}
                      onNodesChange={onNodesChange}
                      onEdgesChange={onEdgesChange}
                      onConnect={onConnect}
                      defaultViewport={initialCanvasViewport}
                      onInit={(instance) => {
                        void instance.setViewport(initialCanvasViewport, { duration: 0 });
                      }}
                      onMoveStart={beginCanvasInteraction}
                      onMoveEnd={(_, nextViewport) => {
                        const normalizedViewport = normalizeCanvasViewport(nextViewport);
                        if (suppressNextCanvasViewportSaveRef.current) {
                          suppressNextCanvasViewportSaveRef.current = false;
                          endCanvasInteraction();
                          return;
                        }
                        setSaveState("saving");
                        setViewport(normalizedViewport);
                        scheduleCanvasSave({ viewport: normalizedViewport }, 0);
                        endCanvasInteraction();
                      }}
                      onNodeDragStart={beginCanvasInteraction}
                      onNodeDragStop={endCanvasInteraction}
                      onNodeContextMenu={openNodeContextMenu}
                      fitView={shouldFitCanvasView}
                      onlyRenderVisibleElements
                      minZoom={CANVAS_MIN_ZOOM}
                      maxZoom={CANVAS_MAX_ZOOM}
                      zoomOnScroll={false}
                      selectionKeyCode={null}
                      style={{ backgroundColor: workspaceCanvasFlowBackgroundColor }}
                    >
                      <Background
                        color={workspaceCanvasFlowGridColor}
                        bgColor={workspaceCanvasFlowBackgroundColor}
                        variant={BackgroundVariant.Lines}
                        gap={workspaceCanvasFlowGridGap}
                        size={1}
                      />
                      <Controls
                        style={{
                          background: "rgba(15, 23, 42, 0.9)",
                          border: "1px solid rgba(51, 65, 85, 0.85)",
                          borderRadius: "0.625rem",
                          boxShadow: "0 10px 24px rgba(0, 0, 0, 0.32)",
                        }}
                      />
                      </ReactFlow>
                    </CanvasPromptNodeContext.Provider>
                    </CanvasAssistantStreamContext.Provider>
                  </CanvasNodeActionContext.Provider>
                </CanvasConnectionContext.Provider>
              </CanvasInteractionContext.Provider>
            </CanvasEntityCardContext.Provider>
            {entityPopoverState ? (
              <CanvasEntityMentionPopover
                state={entityPopoverState}
                onClose={() => setEntityPopoverState(null)}
                onSubmit={addEntityNodes}
              />
            ) : null}
            {nodeContextMenu != null && nodeContextMenuNode != null ? (
              <WorkspaceContextMenu
                position={nodeContextMenu}
                onClick={(event) => event.stopPropagation()}
              >
                <WorkspaceButton
                  appearance="fileBrowserContextMenuItem"
                  role="menuitem"
                  disabled={!activeCanvasId}
                  onClick={() => {
                    setNodeContextMenu(null);
                    void copyCanvasNodeLink(nodeContextMenuNode.id);
                  }}
                >
                  Copy link to node
                </WorkspaceButton>
                {canvasNodeActionContext.getActions(nodeContextMenuNode).map((action) => (
                  <WorkspaceButton
                    key={action.id}
                    appearance="fileBrowserContextMenuItem"
                    role="menuitem"
                    disabled={action.disabled}
                    style={{ opacity: action.disabled ? 0.55 : 1 }}
                    onClick={() => {
                      if (action.disabled) {
                        return;
                      }
                      setNodeContextMenu(null);
                      action.onSelect();
                    }}
                  >
                    {action.label}
                  </WorkspaceButton>
                ))}
              </WorkspaceContextMenu>
            ) : null}
          </div>
        </WorkspaceColumnView>
      }
      rightPanel={canvasRevisionsPanel}
      rightEmpty={null}
    />
  );

  return (
    <div style={{ display: "flex", minHeight: 0, height: "100%", width: "100%", minWidth: 0, flexDirection: "column", overflow: "hidden" }}>
      <WorkspaceListDetailView
        storageKey="canvas"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        items={canvases}
        getItemId={(canvas) => canvas.id}
        getItemEntity={(canvas) => ({ entityType: "center.canvas", entityId: canvas.id })}
        getItemEntityLabel={(canvas) => canvas.title.trim() || "Untitled canvas"}
        getItemEntityPath={(canvas) => buildWorkspaceCanvasPath(canvas.id)}
        getItemEntityText={(canvas) => `Updated ${formatRevisionTime(canvas.updatedAt)}`}
        selectedItemId={activeCanvas?.id ?? null}
        onSelectItem={(id) => navigate(buildWorkspaceCanvasPath(id), search)}
        listHeader={
          <>
            <WorkspaceColumnHeader
              title="Canvas"
              splitColumnSide="left"
              leading={<FiFile aria-hidden />}
              actions={
                <WorkspaceButton
                  type="button"
                  appearance="chrome"
                  size="xs"
                  icon={<FiPlus />}
                  onClick={() => void createCanvas()}
                  aria-label="New canvas"
                  title="New canvas"
                />
              }
            />
            {statusMessage && saveState === "error" ? (
              <WorkspaceErrorToast actionName="workspace.canvas" message={statusMessage} />
            ) : statusMessage ? (
              <p
                style={{
                  margin: 0,
                  padding: `0.55rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.8rem",
                }}
              >
                {statusMessage}
              </p>
            ) : null}
          </>
        }
        listEmpty={<WorkspaceListEmptyState>No canvases yet.</WorkspaceListEmptyState>}
        renderListItem={(canvas) => (
          <WorkspaceListRow
            title={canvas.title.trim() || "Untitled canvas"}
            titleText={canvas.title.trim() || "Untitled canvas"}
            token={formatRevisionTime(canvas.updatedAt)}
            tokenTitle={`Updated ${formatRevisionTime(canvas.updatedAt)}`}
          />
        )}
        rightEmpty={<WorkspaceListEmptyState>Select a canvas or create a new one.</WorkspaceListEmptyState>}
        rightPanel={rightPanel}
      />
    </div>
  );
}

export function CenterWorkspaceCanvas(props: CenterWorkspaceCanvasProps) {
  return (
    <ReactFlowProvider>
      <CenterWorkspaceCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
