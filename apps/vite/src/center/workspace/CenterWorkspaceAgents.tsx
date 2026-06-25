import {
  useActionQuery,
} from "@center/center";
import {
  attachClientStream,
  warmSharedActionStreamWs,
  type ClientStream,
} from "@center/core-hub/streams/client.browser";
import { runAction } from "@center/center/action-client";
import {
  normalizeCenterQueryViewData,
  type CenterQueryViewData,
} from "@center/center/workspace/workspaceQueryViewData";
import {
  useCallback,
  useEffect,
  memo,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiChevronRight,
  FiChevronUp,
  FiEdit2,
  FiEye,
  FiFileText,
  FiImage,
  FiInfo,
  FiList,
  FiPlayCircle,
  FiPlus,
  FiRefreshCw,
  FiSettings,
  FiTool,
  FiX,
} from "react-icons/fi";
import { LuBot, LuMessageSquare } from "react-icons/lu";

import { WorkspaceButton } from "@/core/components/Button.js";
import { AgentChatMarkdownContent } from "./WorkspaceAgentChatPanel.js";

import {
  CENTER_BRAND_AVATAR_DEFAULTS,
  centerBrandAvatarColorForKey,
} from "./centerBrandPalette.js";

import { resolvePhase1ActionEndpointUrl } from "../../phase1WebEnv.js";
import { useWorkspaceColumnSplitControls } from "./WorkspaceColumnSplit.js";
import { useWorkspaceTopBarFilters } from "./WorkspaceLayout.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUploadWithProgress,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";
import { WORKSPACE_PORTAL_THEME, workspaceThemeVars } from "./workspaceChromeStyles.js";
import {
  DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  WORKSPACE_AGENT_COMPOSER_MODELS,
} from "./WorkspaceAgentModels.js";
import {
  inferWorkspaceAgentLaunchProvenance,
  type WorkspaceAgentLaunchMode,
  type WorkspaceAgentLaunchProvenanceRecord,
} from "@center/center/workspace/workspaceAgentLaunchProvenance";
import {
  formatWorkspaceAgentSessionDaySectionLabel,
  workspaceAgentSessionDaySectionKey,
} from "./workspaceDocumentTime.js";
import {
  normalizeWorkspaceDocumentEmbed,
  WorkspaceDocumentEmbedPreview,
} from "./WorkspaceDocumentEmbeds.js";
import {
  normalizeWorkspaceEntityCardsArtifact,
} from "./WorkspaceEntityCards.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { useOptionalOpenWorkspaceEntityModal } from "./WorkspaceEntityModal.js";
import { useEntity } from "./useWorkspaceEntity.js";
import { buildWorkspaceEntityPath } from "./workspaceEntityRegistry.js";
import {
  WorkspaceEntityRoleView,
  useWorkspaceEntityRoleViewRenderer,
  type WorkspaceEntityRoleViewRenderContext,
} from "./WorkspaceEntityRoleViews.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilePath,
  WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM,
  replaceWorkspaceContractSessionSearch,
  replaceWorkspaceDocumentsBranchSearch,
} from "./parseWorkspacePath.js";
import { WORKSPACE_AGENT_CHAT_CONTENT_MAX_WIDTH_PX } from "./workspaceInsets.js";
import {
  WorkspaceEntityContextRows,
  type WorkspaceEntityContextView,
} from "./WorkspaceEntityContextViews.js";
import {
  normalizeGeneratedImagesArtifact,
} from "./WorkspaceGeneratedImagesArtifact.js";
import {
  normalizeWorkspaceVisualisationArtifact,
  WorkspaceVisualisationQuestionQueue,
  type WorkspaceVisualisationAnsweredQuestion,
  type WorkspaceVisualisationArtifact,
} from "./WorkspaceVisualisationArtifact.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import {
  baselineWorkspaceChatReadMarkers,
  isWorkspaceChatUnread,
  markWorkspaceChatRead,
  subscribeWorkspaceChatReadState,
  type WorkspaceChatReadSnapshot,
} from "./WorkspaceChatUnreadState.js";
import {
  type WorkspaceSlashCommandEntry,
} from "./WorkspaceSlashCommands.js";
import {
  WorkspaceMessageComposer as AgentConversationComposer,
  defaultWorkspaceComposerEntityTransform,
  formatWorkspaceComposerAttachmentSize as formatWorkspaceAttachmentSize,
  isWorkspaceComposerFileAttachment as isComposerFileAttachment,
  isWorkspaceComposerEntityAttachment as isComposerEntityAttachment,
  isWorkspaceComposerSlashCommandAttachment as isComposerSlashCommandAttachment,
  workspaceComposerEntityAttachmentFiles,
  type WorkspaceComposerAttachment as ComposerAttachment,
  type WorkspaceComposerEntityAttachment as ComposerEntityAttachment,
  type WorkspaceComposerEntityPreviewFile as ComposerEntityPreviewFile,
  type WorkspaceComposerFileAttachment as ComposerFileAttachment,
  type WorkspaceComposerSlashCommandAttachment as ComposerSlashCommandAttachment,
  type WorkspaceComposerUploadQueueItem as UploadQueueItem,
} from "./WorkspaceMessageComposer.js";
import {
  ContentContext,
  ContentInnerContent,
  ContentView,
  DocumentView,
  WorkspaceColumnView,
  WorkspaceColumnEmptyState,
  WorkspaceColumnHeader,
  WorkspaceGridColumn,
  WorkspaceInspectorLabel,
  WorkspaceInspectorSection,
  WorkspaceInspectorSectionContent,
  WorkspaceListEmptyState,
  WorkspaceListErrorState,
  WorkspaceListDetailLoadingState,
  WorkspaceListRow,
  CenterSelect,
} from "./WorkspaceUiPrimitives.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { useOptionalWorkspaceAssistantContext } from "./WorkspaceAssistantContext.js";
import { WorkspaceQueryViewDataRenderer } from "./WorkspaceQueryViewDataRenderer.js";
import { WorkspaceFriendAvatar } from "./WorkspaceFriendRosterSection.js";
import { WorkspaceUserAvatarEntityBoundary } from "./WorkspaceUserAvatarEntityBoundary.js";
import { subscribeWorkspaceMetaHeld } from "./workspaceMetaHeld.js";
import {
  RequestDetail,
  RequestListRow,
  requestWorkspaceSearch,
  rememberPreparedDocumentBranches,
  requestTitle,
  type CollaborationBranchesPayload,
  type CollaborationBranchesQuery,
  type RequestsPayload,
  type RequestsQuery,
  type PreparedDocumentBranchLink,
  type WorkspaceDocumentBranch,
  type WorkspaceRequest,
} from "./CenterWorkspaceRequests.js";

type WorkspaceAgentSessionMessage = {
  id: string;
  role: "system" | "user" | "assistant" | "tool";
  text: string;
  createdAt: string;
  toolCallId?: string;
  toolName?: string;
  participantId?: string;
  participantLabel?: string;
  participantKind?: "human" | "ai";
  artifacts?: unknown[];
  metadata?: unknown;
};

type WorkspaceConversationParticipant = {
  id: string;
  kind: "human" | "ai";
  label: string;
  clerkUserId?: string;
  avatarUrl?: string;
  avatarFile?: {
    id: string;
    fileName: string;
    contentType: string;
    size: number;
  };
};

type WorkspaceAgentSessionTool = {
  name: string;
  description?: string;
};

type WorkspaceAgentSessionEvent = {
  id: string;
  type: "status" | "text_delta" | "tool_call" | "tool_result" | "complete" | "error";
  createdAt: string;
  message?: string;
  text?: string;
  callId?: string;
  toolName?: string;
  input?: Record<string, unknown>;
  output?: unknown;
  isError?: boolean;
};

type WorkspaceAgentSessionTrigger = {
  source: string;
  label?: string;
  entityType?: string;
  entityId?: string;
};

type WorkspaceAgentLocation = {
  surface: string;
  label?: string;
  entityType?: string;
  entityId?: string;
  pathname?: string;
  search?: string;
  updatedAt: string;
};

export type WorkspaceAgentSession = {
  id: string;
  title: string;
  kind: string;
  status: "idle" | "running" | "complete" | "error";
  trigger: WorkspaceAgentSessionTrigger;
  launchProvenance?: WorkspaceAgentLaunchProvenanceRecord;
  location?: WorkspaceAgentLocation;
  model?: string | null;
  createdAt: string;
  updatedAt: string;
  participants?: WorkspaceConversationParticipant[];
  related?: Array<{
    entityType?: string;
    entityId?: string;
    revisionId?: string;
  }>;
  connectedEntities?: Array<{
    entityType?: string;
    entityId?: string;
    revisionId?: string;
  }>;
  scratchpad?: {
    text?: string;
    updatedAt?: string;
  };
  input?: unknown;
  output?: unknown;
  tools?: WorkspaceAgentSessionTool[];
  messages: WorkspaceAgentSessionMessage[];
  events?: WorkspaceAgentSessionEvent[];
  archivedAt?: string | null;
  lastError?: string | null;
  lastMessagePreview?: string | null;
  messageCount?: number;
};

type WorkspaceAgentSessionSummary = Omit<
  WorkspaceAgentSession,
  "input" | "output" | "tools" | "messages" | "events"
> & {
  entity?: {
    entityType: "center.chat";
    entityId: string;
  };
  messages?: WorkspaceAgentSessionMessage[];
  lastMessagePreview?: string | null;
  messageCount?: number;
};

type AgentUsageInspectability = {
  model?: string;
  provider?: string;
  promptTokens: number;
  cachedPromptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  cumulativeSessionCostUsd?: number;
  contextWindowTokens?: number;
  contextUsedTokens?: number;
  contextUsedPercent?: number;
  providerCallCount: number;
  cacheHit?: boolean;
  toolCallCount: number;
};

type WorkspaceChatsListResponse = {
  exists?: boolean;
  updatedAt?: string;
  chats?: WorkspaceAgentSessionSummary[];
};

type WorkspaceAssistantCreateResponse = {
  threads?: Array<{ id: string; createdAt?: string; updatedAt?: string }>;
};

type ChatSurfaceListItem =
  | { kind: "request"; request: WorkspaceRequest }
  | { kind: "chat"; session: WorkspaceAgentSession };

type WorkspaceAssistantSendResponse = {
  thread?: {
    id: string;
  };
  sid?: string;
  wsPath?: string;
};

type GeneratedComposerMessage = {
  message: string;
  attachmentFileIds: string[];
  entityAttachments: Array<{ entityType: string; entityId: string }>;
  artifacts: unknown[];
  metadata: ComposerMessageMetadata;
};

type FailedSendState = {
  id: string;
  threadId?: string;
  message: string;
  generatedMessage: GeneratedComposerMessage;
  submittedAttachments: ComposerAttachment[];
  previousDraftId: string;
  editFromMessageId?: string;
  resumeExistingLastUserMessage?: boolean;
  errorText: string;
  createdAt: string;
};

type AgentComposerSubmitRequest = {
  messageOverride?: string;
  editFromMessageId?: string;
  resumeExistingLastUserMessage?: boolean;
  retryFailedSend?: FailedSendState;
};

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
  files?: WorkspaceFileListEntry[];
};

type WorkspaceAgentPresetId = "workspace-api" | "dashboard-query" | "visual-lab";

type WorkspaceAgentEntryPreset = {
  id: WorkspaceAgentPresetId;
  label: string;
  token: string;
  description: string;
  skillFiles: Array<{ label: string; path: string }>;
  tools: WorkspaceAgentSessionTool[];
  composerPrompt: string;
  systemPromptSections: string[];
};

type ComposerMessageFileAttachmentMetadata = {
  attachmentType: "file";
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  author: string;
  updatedAt?: string;
};

type ComposerMessageSlashCommandAttachmentMetadata = {
  attachmentType: "slash-command";
  id: string;
  commandId: string;
  command: string;
  label: string;
  description: string;
  kind: WorkspaceSlashCommandEntry["kind"];
  path: string;
  contentLength: number;
  addedAt: string;
};

type ComposerMessageEntityAttachmentMetadata = {
  attachmentType: "entity";
  id: string;
  entityType: string;
  entityId: string;
  kind: string;
  handle: string;
  title: string;
  subtitle?: string;
  path?: string;
  transform?: {
    includeText: boolean;
    includeFiles: boolean;
    fileLimit: number;
    mode: "auto" | "text" | "files" | "reference";
  };
  addedAt: string;
};

type ComposerMessageAttachmentMetadata =
  | ComposerMessageFileAttachmentMetadata
  | ComposerMessageSlashCommandAttachmentMetadata
  | ComposerMessageEntityAttachmentMetadata;

type ComposerMessageMetadata = {
  kind: "workspaceComposerMessage";
  composerText: string;
  attachments: ComposerMessageAttachmentMetadata[];
  generatedAt: string;
};

type WorkspaceAgentConfigsListResponse = {
  configs?: WorkspaceAgentEntryPreset[];
};

type WorkspaceAgentPresetShowcaseResponse = {
  chatId?: string;
  query?: { id?: string; title?: string };
  result?: { id?: string; status?: string; scopeKey?: string; output?: unknown };
};

type WorkspaceAssistantStreamFrame =
  | {
      type: "status";
      message: string;
    }
  | {
      type: "tool_call";
      callId: string;
      name: string;
      input: Record<string, unknown>;
    }
  | {
      type: "tool_result";
      callId: string;
      name: string;
      output: unknown;
      isError?: boolean;
    }
  | {
      type: "text_delta";
      text: string;
    }
  | {
      type: "artifact";
      artifact: unknown;
    }
  | {
      type: "complete";
      thread: {
        id: string;
      };
    }
  | {
      type: "stream_status";
      status: "stopped" | "timed_out" | "stream_stopped" | "provider_failed" | "tool_round_limit" | "budget_exceeded";
      message?: string;
    }
  | {
      type: "error";
      message: string;
    };

type WorkspaceAssistantStreamInput =
  | { type: "abort" }
  | { type: "helper"; name: string; params?: unknown };

type ConversationToolCall = {
  requestId: string;
  name: string;
  status: "running" | "completed" | "error";
  createdAt: string;
  input?: unknown;
  output?: unknown;
  error?: unknown;
};

type SubagentToolCallSummary = {
  entity: { entityType: "center.chat"; entityId: string };
  status: "completed" | "failed" | "running" | "halted" | "idle";
};

type AgentMapGraph = {
  subagents: SubagentToolCallSummary[];
};

const WORKSPACE_AGENT_ENTRY_PRESETS: WorkspaceAgentEntryPreset[] = [];
const WORKSPACE_AGENT_COMPOSER_SETTINGS_STORAGE_KEY = "center.workspace.agentComposerSettings.v2";
const CHAT_COMPOSER_DRAFT_STORAGE_PREFIX = "center.workspace.chatComposerDraft.v1:";

function chatComposerDraftStorageKey(sessionId: string): string {
  return `${CHAT_COMPOSER_DRAFT_STORAGE_PREFIX}${sessionId}`;
}

function readChatComposerDraftFromStorage(sessionId: string): string {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    return window.localStorage.getItem(chatComposerDraftStorageKey(sessionId)) ?? "";
  } catch {
    return "";
  }
}

function writeChatComposerDraftToStorage(sessionId: string, text: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const key = chatComposerDraftStorageKey(sessionId);
    if (text.trim() === "") {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, text);
    }
  } catch {
    // ignore quota / private mode
  }
}
const STREAM_TEXT_FLUSH_MS = 32;
const TOOL_CALL_ELLIPSIS_FRAMES = [".", "..", "..."] as const;
const DEFAULT_WORKSPACE_AGENT_TOOLS: WorkspaceAgentSessionTool[] = [
  {
    name: "center_action",
    description:
      "Call registered Center workspace actions directly with JSON opts and capped/filterable results.",
  },
  {
    name: "read_skill",
    description: "Read a referenced workspace skill through the composer slash-command lookup.",
  },
  {
    name: "render_widget",
    description:
      "Render a chat artifact using an existing workspace component type such as timeline or bodyMap.",
  },
  {
    name: "render_entities",
    description: "Render existing Center workspace entities with built-in entity widgets.",
  },
  {
    name: "generate_image",
    description:
      "Generate images through FAL using the workspace image model, with optional URL or workspace-file image references.",
  },
  {
    name: "display_visualisation",
    description: "Display one small inline prompt that makes user input easier.",
  },
  {
    name: "finish_response",
    description: "Finish a clear final assistant output after required work is complete.",
  },
  {
    name: "agent_spawn_subagent",
    description: "Run a bounded child agent to completion before continuing. Input: prompt; optional model and tools.",
  },
  {
    name: "agent_subagent_start",
    description: "Start a child agent in the background. Poll status before final output unless leaving it running.",
  },
  {
    name: "agent_subagent_send",
    description: "Send a prompt to a child agent started by this conversation.",
  },
  {
    name: "agent_subagent_status",
    description: "Inspect a child agent's current status and transcript state.",
  },
  {
    name: "agent_subagent_list",
    description: "List child agents managed by this parent conversation.",
  },
  {
    name: "agent_subagent_halt",
    description: "Halt a running child agent.",
  },
  {
    name: "agent_subagent_resume",
    description: "Resume a child agent with a new prompt.",
  },
];
const WORKSPACE_AGENT_RUNTIME_TOOLS: WorkspaceAgentSessionTool[] = [];
const WORKSPACE_AGENT_REQUIRED_TERMINAL_TOOLS = new Set(["finish_response", "center_result", "center_throw"]);
const WORKSPACE_AGENT_SUBAGENT_TOOL_NAMES = new Set([
  "agent_spawn_subagent",
  "agent_subagent_start",
  "agent_subagent_send",
  "agent_subagent_status",
  "agent_subagent_list",
  "agent_subagent_halt",
  "agent_subagent_resume",
]);

type StoredAgentComposerSettings = {
  model?: string;
  creditLimitUsd?: string;
  toolNamesByKey?: Record<string, string[]>;
};

const AGENT_CONVERSATION_SIDEBAR_INITIAL_SIZES: [number, number] = [68, 32];
const AGENT_CONVERSATION_SIDEBAR_RAIL_WIDTH_PX = 28;
const AGENT_CONVERSATION_SIDEBAR_RAIL_SNAP_TRIGGER_PX = 120;
const AGENT_CONVERSATION_SIDEBAR_EXPANDED_FALLBACK_PCT = 32;

const mutedStyle = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const conversationTextStyle: CSSProperties = {
  color: "var(--workspace-text-soft)",
  fontSize: "0.86rem",
  lineHeight: 1.68,
  overflowWrap: "anywhere",
};

const conversationMetaStyle: CSSProperties = {
  color: "var(--workspace-text-subtle)",
  fontSize: "0.68rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const conversationUserBubbleTextStyle: CSSProperties = {
  overflowWrap: "anywhere",
  fontSize: "0.84rem",
  lineHeight: 1.55,
  fontWeight: 600,
};

function ConversationMarkdownBody({
  text,
  user,
  typographyStyle,
}: {
  text: string;
  user: boolean;
  typographyStyle: CSSProperties;
}) {
  return (
    <div style={{ position: "relative", width: "100%" }}>
      <div style={typographyStyle}>
        <AgentChatMarkdownContent text={text} user={user} />
      </div>
    </div>
  );
}

function splitWorkspaceFilePath(fileName: string): { base: string } {
  const normalized = fileName.trim().replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  return { base: parts[parts.length - 1] ?? normalized };
}

function normalizeWorkspaceUploadPath(pathname: string, fallbackFileName: string): string {
  const candidate = pathname.trim() || fallbackFileName.trim();
  return candidate.replace(/\\/g, "/").replace(/^\/+/, "");
}

function buildWorkspaceChatAttachmentsFolderPath(scopeId: string): string {
  return `conversations/attachments/${scopeId.trim() || "draft"}`;
}

function composerFileAttachments(attachments: ComposerAttachment[]): ComposerFileAttachment[] {
  return attachments.filter(isComposerFileAttachment);
}

function composerSlashCommandAttachments(
  attachments: ComposerAttachment[],
): ComposerSlashCommandAttachment[] {
  return attachments.filter(isComposerSlashCommandAttachment);
}

function composerEntityAttachments(attachments: ComposerAttachment[]): ComposerEntityAttachment[] {
  return attachments.filter(isComposerEntityAttachment);
}

function composerEntityAttachmentRecords(attachments: ComposerAttachment[]) {
  return composerEntityAttachments(attachments).map((attachment) => ({
    entityType: attachment.entity.entityType,
    entityId: attachment.entity.entityId,
    ...(attachment.transform ? { attachmentTransform: attachment.transform } : {}),
  }));
}

function composerTransformedEntityFiles(attachments: ComposerAttachment[]): ComposerEntityPreviewFile[] {
  const byId = new Map<string, ComposerEntityPreviewFile>();
  for (const attachment of composerEntityAttachments(attachments)) {
    const transform = attachment.transform ?? defaultWorkspaceComposerEntityTransform(attachment.entity);
    for (const file of workspaceComposerEntityAttachmentFiles(attachment, transform)) {
      if (!byId.has(file.id)) {
        byId.set(file.id, file);
      }
    }
  }
  return [...byId.values()];
}

function buildComposerFileAttachmentCard(input: {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  author: string;
  updatedAt?: string;
}) {
  const subtitleParts = [`Attached by ${input.author}`];
  if (input.updatedAt) {
    subtitleParts.push(new Date(input.updatedAt).toLocaleString());
  }
  return {
    entity: {
      entityType: "center.file",
      entityId: input.id,
    },
    rendererId: "center.workspace.file.attachment",
    title: splitWorkspaceFilePath(input.fileName).base || input.fileName,
    subtitle: subtitleParts.join(" · "),
    body: input.contentType,
    status: formatWorkspaceAttachmentSize(input.size),
    path: buildWorkspaceFilePath(input.id),
    data: {
      fileName: input.fileName,
      contentType: input.contentType,
      size: input.size,
      author: input.author,
      ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
      thumbnailFiles: [
        {
          id: input.id,
          fileName: input.fileName,
          contentType: input.contentType,
          size: input.size,
        },
      ],
    },
  };
}

function buildComposerAttachmentArtifacts(attachments: ComposerAttachment[]): unknown[] {
  const fileAttachments = composerFileAttachments(attachments);
  const entityAttachments = composerEntityAttachments(attachments);
  const transformedEntityFiles = composerTransformedEntityFiles(attachments);
  if (fileAttachments.length === 0 && entityAttachments.length === 0 && transformedEntityFiles.length === 0) {
    return [];
  }
  const explicitFileIds = new Set(fileAttachments.map((attachment) => attachment.id));
  return [
    {
      type: "entityCards",
      cards: [
        ...entityAttachments.map((attachment) => {
          const card = attachment.card;
          return {
            entity: {
              entityType: attachment.entity.entityType,
              entityId: attachment.entity.entityId,
            },
            rendererId: card?.rendererId ?? "center.workspace.entity.attachment",
            title: card?.title ?? (attachment.entity.title || `@${attachment.entity.handle}`),
            subtitle: card?.subtitle ?? `@${attachment.entity.handle}`,
            body: card?.body ?? attachment.entity.subtitle ?? attachment.entity.text ?? attachment.entity.path ?? "",
            status: card?.status,
            path: card?.path ?? attachment.entity.path,
            data: card?.data ?? {
              kind: attachment.entity.kind,
              handle: attachment.entity.handle,
              ...(attachment.entity.metadata ? { entityMetadata: attachment.entity.metadata } : {}),
            },
          };
        }),
        ...transformedEntityFiles
          .filter((file) => !explicitFileIds.has(file.id))
          .map((file) =>
            buildComposerFileAttachmentCard({
              id: file.id,
              fileName: file.fileName,
              contentType: file.contentType,
              size: file.size,
              author: "Attached via entity",
            }),
          ),
        ...fileAttachments.map((attachment) => {
          return buildComposerFileAttachmentCard(attachment);
        }),
      ],
    },
  ];
}

function formatSlashCommandAttachmentMessage(attachment: ComposerSlashCommandAttachment): string {
  return [
    `Use this ${attachment.command.kind} as context for this chat:`,
    "",
    `--- ${attachment.command.path} ---`,
    attachment.content.trim(),
    `--- end ${attachment.command.path} ---`,
  ].join("\n");
}

function buildComposerMessageMetadata(input: {
  text: string;
  attachments: ComposerAttachment[];
  generatedAt: string;
}): ComposerMessageMetadata {
  return {
    kind: "workspaceComposerMessage",
    composerText: input.text.trim(),
    attachments: input.attachments.map((attachment): ComposerMessageAttachmentMetadata => {
      if (isComposerSlashCommandAttachment(attachment)) {
        return {
          attachmentType: "slash-command",
          id: attachment.id,
          commandId: attachment.command.id,
          command: attachment.command.command,
          label: attachment.command.label,
          description: attachment.command.description,
          kind: attachment.command.kind,
          path: attachment.command.path,
          contentLength: attachment.content.length,
          addedAt: attachment.addedAt,
        };
      }
      if (isComposerEntityAttachment(attachment)) {
        const transform = attachment.transform ?? defaultWorkspaceComposerEntityTransform(attachment.entity);
        return {
          attachmentType: "entity",
          id: attachment.id,
          entityType: attachment.entity.entityType,
          entityId: attachment.entity.entityId,
          kind: attachment.entity.kind,
          handle: attachment.entity.handle,
          title: attachment.entity.title,
          subtitle: attachment.entity.subtitle,
          path: attachment.entity.path,
          transform,
          addedAt: attachment.addedAt,
        };
      }
      return {
        attachmentType: "file",
        id: attachment.id,
        fileName: attachment.fileName,
        contentType: attachment.contentType,
        size: attachment.size,
        author: attachment.author,
        ...(attachment.updatedAt ? { updatedAt: attachment.updatedAt } : {}),
      };
    }),
    generatedAt: input.generatedAt,
  };
}

function generateMessage(input: { text: string; attachments: ComposerAttachment[] }): GeneratedComposerMessage {
  const composerText = input.text.trim();
  const fileAttachments = composerFileAttachments(input.attachments);
  const slashAttachments = composerSlashCommandAttachments(input.attachments);
  const transformedEntityFiles = composerTransformedEntityFiles(input.attachments);
  const attachmentFileIds = [
    ...new Set([
      ...fileAttachments.map((attachment) => attachment.id),
      ...transformedEntityFiles.map((file) => file.id),
    ]),
  ];
  const generatedAt = new Date().toISOString();
  const message = [
    composerText,
    ...slashAttachments.map(formatSlashCommandAttachmentMessage),
  ]
    .map((section) => section.trim())
    .filter(Boolean)
    .join("\n\n")
    .trim();
  return {
    message: message || "Use the attached workspace context.",
    attachmentFileIds,
    entityAttachments: composerEntityAttachmentRecords(input.attachments),
    artifacts: buildComposerAttachmentArtifacts(input.attachments),
    metadata: buildComposerMessageMetadata({
      text: composerText,
      attachments: input.attachments,
      generatedAt,
    }),
  };
}

function conversationArtifactSignature(artifacts: unknown[] | undefined): string {
  if (!artifacts || artifacts.length === 0) {
    return "";
  }
  try {
    return JSON.stringify(artifacts);
  } catch {
    return String(artifacts.length);
  }
}

function getInlineToolCall(text: string): { name: string; label: string; detail?: string } | null {
  const match = text.trim().match(/^\[tool call:\s*([^\]]+)\]\s*([\s\S]*)$/i);
  if (!match?.[1]?.trim()) {
    return null;
  }
  const name = match[1].trim();
  const detail = match[2]?.trim();
  return {
    name,
    label: compactToolStatusLabel(name, "completed"),
    detail: detail || undefined,
  };
}

/** Parses `[tool call: name] args` blocks (multiple per assistant turn, separated by newlines). */
function parseInlineToolCallsFromSection(section: string): Array<{ name: string; detail: string }> {
  const trimmed = section.trim();
  if (!trimmed || !trimmed.toLowerCase().includes("[tool call:")) {
    return [];
  }
  const chunks = trimmed.split(/\n(?=\[tool call:)/);
  const out: Array<{ name: string; detail: string }> = [];
  for (const chunk of chunks) {
    const m = chunk.trim().match(/^\[tool call:\s*([^\]]+)\]\s*([\s\S]*)$/i);
    if (m?.[1]) {
      out.push({ name: m[1].trim(), detail: (m[2] ?? "").trim() });
    }
  }
  return out;
}

function formatToolPayloadPreview(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    const serialized = JSON.stringify(value, null, 2);
    const maxLength = 8_000;
    return serialized.length > maxLength
      ? `${serialized.slice(0, maxLength)}\n\n[OUTPUT TRUNCATED]\nOriginal output was ${serialized.length} characters, truncated to ${maxLength} characters for display. Open the persisted chat/session event or use a narrower tool/action query to inspect the full payload.`
      : serialized;
  } catch {
    return String(value);
  }
}

function firstNonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    const text = asNonEmptyString(value);
    if (text) return text;
  }
  return null;
}

function subagentFailureText(summary: SubagentToolCallSummary | null, output: Record<string, unknown> | null): string | null {
  if (summary?.status !== "failed") {
    return null;
  }
  return firstNonEmptyString(output?.error);
}

function toolCallFailureText(toolCall: ConversationToolCall): string | null {
  const output = asRecord(toolCall.output);
  const summary = subagentToolCallSummary(toolCall);
  if (summary?.status === "failed") {
    return subagentFailureText(summary, output);
  }
  if (toolCall.status !== "error") {
    return null;
  }
  const errorRecord = asRecord(toolCall.error);
  return (
    firstNonEmptyString(errorRecord?.message, errorRecord?.error, toolCall.error) ??
    firstNonEmptyString(output?.message, output?.error, toolCall.output) ??
    (formatToolPayloadPreview(toolCall.error ?? toolCall.output).trim() ||
      `${toolCall.name} failed.`
    )
  );
}

function isToolCallFailure(toolCall: ConversationToolCall): boolean {
  return toolCall.status === "error" || subagentToolCallSummary(toolCall)?.status === "failed";
}

function queryViewDataFromPayload(value: unknown): CenterQueryViewData | null {
  const direct = normalizeCenterQueryViewData(value);
  if (direct) {
    return direct;
  }
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const nestedResult = asRecord(record.result);
  const nestedQueryResult = asRecord(record.queryResult);
  return (
    normalizeCenterQueryViewData(record.output) ??
    normalizeCenterQueryViewData(nestedResult?.output) ??
    normalizeCenterQueryViewData(nestedQueryResult?.output)
  );
}

function toolCallsSummary(toolCalls: ConversationToolCall[], streaming: boolean): {
  label: string;
  active: boolean;
} {
  const count = toolCalls.length;
  const active = streaming || toolCalls.some((toolCall) => toolCall.status === "running");
  if (count === 0) {
    return { label: "Called 0 tools", active: false };
  }
  const noun = count === 1 ? "tool" : "tools";
  return {
    label: active ? `Calling ${count} ${noun}` : `Called ${count} ${noun}`,
    active,
  };
}

function isSubagentToolName(name: string): boolean {
  return name === "agent_spawn_subagent" || name.startsWith("agent_subagent_") || name.endsWith("_spawn_subagent");
}

function normalizeSubagentStatus(value: unknown, fallback: ConversationToolCall["status"]): SubagentToolCallSummary["status"] {
  const raw = asNonEmptyString(value)?.toLowerCase();
  if (raw === "failed" || raw === "running" || raw === "halted" || raw === "idle") return raw;
  if (raw === "completed" || raw === "complete") return "completed";
  if (fallback === "running") return "running";
  if (fallback === "error") return "failed";
  return "completed";
}

function subagentSummaryFromRecord(
  record: Record<string, unknown> | null,
  fallback: {
    requestId: string;
    status: ConversationToolCall["status"];
  },
): SubagentToolCallSummary | null {
  const entityRecord = asRecord(record?.entity);
  const entityId =
    asNonEmptyString(entityRecord?.entityId) ??
    asNonEmptyString(record?.subagentId) ??
    fallback.requestId;
  return {
    entity: {
      entityType: "center.chat",
      entityId,
    },
    status: normalizeSubagentStatus(record?.status, fallback.status),
  };
}

function subagentToolCallSummary(toolCall: ConversationToolCall): SubagentToolCallSummary | null {
  if (!isSubagentToolName(toolCall.name)) {
    return null;
  }
  const output = asRecord(toolCall.output);
  if (!output) {
    if (toolCall.status === "running") {
      return {
        entity: {
          entityType: "center.chat",
          entityId: toolCall.requestId,
        },
        status: "running",
      };
    }
    return null;
  }
  return subagentSummaryFromRecord(output, {
    requestId: toolCall.requestId,
    status: toolCall.status,
  });
}

function subagentToolCallSummaries(toolCall: ConversationToolCall): SubagentToolCallSummary[] {
  if (!isSubagentToolName(toolCall.name)) return [];
  const summaries: SubagentToolCallSummary[] = [];
  const primary = subagentToolCallSummary(toolCall);
  if (primary) summaries.push(primary);

  const output = asRecord(toolCall.output);
  const listed = Array.isArray(output?.subagents) ? output.subagents : [];
  for (const item of listed) {
    const record = asRecord(item);
    if (!record) continue;
    const summary = subagentSummaryFromRecord(record, {
      requestId: toolCall.requestId,
      status: toolCall.status,
    });
    if (summary) summaries.push(summary);
  }
  return summaries;
}

function buildAgentMapGraph(toolCalls: ConversationToolCall[]): AgentMapGraph {
  const byId = new Map<string, SubagentToolCallSummary>();
  for (const toolCall of toolCalls) {
    for (const summary of subagentToolCallSummaries(toolCall)) {
      byId.set(summary.entity.entityId, {
        ...byId.get(summary.entity.entityId),
        ...summary,
      });
    }
  }
  const subagents = Array.from(byId.values());
  return { subagents };
}

function compactToolStatusLabel(name: string | undefined, status: ConversationToolCall["status"]): string {
  const trimmedName = name?.trim() || "tool";
  if (isSubagentToolName(trimmedName)) {
    if (status === "running") return "Subagent running";
    if (status === "error") return "Subagent failed";
    return "Subagent complete";
  }
  const toolLabel = trimmedName === "tool" ? "tool" : `${trimmedName} tool`;
  if (status === "running") {
    return `${toolLabel} running`;
  }
  if (status === "error") {
    return `${toolLabel} failed`;
  }
  return `Called ${toolLabel}`;
}

function recordFromToolInput(value: unknown): Record<string, unknown> | null {
  const direct = asRecord(value);
  if (direct) return direct;
  if (typeof value !== "string") return null;
  try {
    return asRecord(JSON.parse(value));
  } catch {
    return null;
  }
}

function skillLabelFromReference(reference: string): string {
  const normalized = reference.trim().replace(/\\/g, "/").replace(/\/SKILL\.md$/i, "");
  const parts = normalized.split("/").filter(Boolean);
  const finalPart = parts[parts.length - 1] ?? normalized;
  return finalPart.replace(/\.(md|mdx|txt)$/i, "") || reference.trim();
}

function compactToolCallReferenceLabel(toolCall: ConversationToolCall): string | null {
  const input = recordFromToolInput(toolCall.input);
  if (toolCall.name === "center_action") {
    const action = firstNonEmptyString(input?.action);
    if (!action) return null;
    if (toolCall.status === "error") return `Action ${action} failed`;
    return `Calling action ${action}`;
  }
  if (toolCall.name === "read_skill") {
    const skill = firstNonEmptyString(input?.skill);
    if (!skill) return null;
    const label = skillLabelFromReference(skill);
    if (toolCall.status === "error") return `${label} skill failed`;
    return `Reading ${label} skill`;
  }
  return null;
}

function compactToolCallActionLabel(toolCall: ConversationToolCall): string {
  if (isSubagentToolName(toolCall.name) && isToolCallFailure(toolCall)) {
    return "Subagent failed";
  }
  const referenceLabel = compactToolCallReferenceLabel(toolCall);
  if (referenceLabel) {
    return referenceLabel;
  }
  return compactToolStatusLabel(toolCall.name, toolCall.status);
}

function toolCallIcon(toolCall: ConversationToolCall) {
  if (isToolCallFailure(toolCall)) return FiAlertCircle;
  if (isSubagentToolName(toolCall.name)) return LuBot;
  if (toolCall.status === "completed") return FiCheck;
  if (toolCall.status === "error") return FiAlertCircle;
  if (toolCall.name === "generate_image" || toolCall.name.includes("image")) return FiImage;
  if (toolCall.name === "display_visualisation") return LuMessageSquare;
  if (toolCall.name === "render_widget" || toolCall.name === "render_entities") return FiEye;
  if (toolCall.name.startsWith("list_") || toolCall.name.startsWith("get_")) return FiList;
  if (toolCall.name.startsWith("run_") || toolCall.name === "center_action") return FiPlayCircle;
  if (toolCall.name.includes("document") || toolCall.name.includes("schema")) return FiFileText;
  return FiTool;
}

function SubagentToolCallPanel({ summary }: { summary: SubagentToolCallSummary }) {
  return (
    <div
      data-testid="workspace-subagent-thread"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.45rem",
        border: "1px solid var(--workspace-border-soft)",
        borderRadius: "0.55rem",
        background: "var(--workspace-panel)",
        padding: "0.42rem 0.5rem",
        minWidth: 0,
      }}
    >
      <LuBot size={14} aria-hidden style={{ flex: "0 0 auto", color: "var(--workspace-text-muted)" }} />
      <span
        style={{
          minWidth: 0,
          flex: "1 1 auto",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: "var(--workspace-text-muted)",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: "0.68rem",
        }}
      >
        {summary.entity.entityId}
      </span>
      <span
        data-testid="workspace-subagent-status"
        style={{
          flex: "0 0 auto",
          color: summary.status === "failed" ? "var(--workspace-accent-red)" : "var(--workspace-text-soft)",
          fontSize: "0.58rem",
          fontWeight: 700,
          textTransform: "uppercase",
        }}
      >
        {summary.status}
      </span>
    </div>
  );
}

type ConversationRenderItem =
  | { kind: "message"; message: WorkspaceAgentSessionMessage }
  | {
      kind: "toolCalls";
      id: string;
      toolCalls: ConversationToolCall[];
      streaming?: boolean;
    };

/**
 * Merges each assistant `[tool call: …]` line with the following `tool` message so the UI can show
 * one collapsed row per invocation (input + output together when expanded).
 */
function buildConversationRenderItems(messages: WorkspaceAgentSessionMessage[]): ConversationRenderItem[] {
  const items: ConversationRenderItem[] = [];
  let i = 0;
  while (i < messages.length) {
    const m = messages[i];
    if (m.role !== "assistant") {
      items.push({ kind: "message", message: m });
      i++;
      continue;
    }
    const firstToolIdx = m.text.indexOf("[tool call:");
    if (firstToolIdx === -1) {
      items.push({ kind: "message", message: m });
      i++;
      continue;
    }
    const prose = m.text.slice(0, firstToolIdx).trim();
    const toolSection = m.text.slice(firstToolIdx);
    const calls = parseInlineToolCallsFromSection(toolSection);
    if (calls.length === 0) {
      items.push({ kind: "message", message: m });
      i++;
      continue;
    }
    const tail = messages.slice(i + 1, i + 1 + calls.length);
    if (tail.length !== calls.length || tail.some((t) => t.role !== "tool")) {
      items.push({ kind: "message", message: m });
      i++;
      continue;
    }
    if (prose !== "") {
      items.push({
        kind: "message",
        message: {
          ...m,
          id: `${m.id}:prose`,
          text: prose,
        },
      });
    }
    for (let k = 0; k < calls.length; k++) {
      items.push({
        kind: "toolCalls",
        id: `${m.id}:tool:${tail[k].id}:${k}`,
        toolCalls: [
          {
            requestId: tail[k].toolCallId ?? tail[k].id,
            name: calls[k].name,
            status: tail[k].text.toLowerCase().includes("\"error\"") ? "error" : "completed",
            createdAt: tail[k].createdAt,
            input: calls[k].detail || undefined,
            output: tail[k].text || undefined,
            error: tail[k].text.toLowerCase().includes("\"error\"") ? tail[k].text : undefined,
          },
        ],
      });
    }
    i += 1 + calls.length;
  }
  return items;
}

function hasEquivalentConversationMessage(
  messages: WorkspaceAgentSessionMessage[],
  candidate: WorkspaceAgentSessionMessage,
): boolean {
  const candidateText = candidate.text.trim();
  if (candidateText === "") {
    return false;
  }
  const candidateArtifactSignature = conversationArtifactSignature(candidate.artifacts);
  const candidateIsOptimistic = candidate.id.startsWith("pending-user-");
  return messages.some(
    (message) =>
      message.role === candidate.role &&
      (candidateIsOptimistic ||
        message.participantId == null ||
        candidate.participantId == null ||
        message.participantId === candidate.participantId) &&
      message.text.trim() === candidateText &&
      (candidateIsOptimistic ||
        candidateArtifactSignature === "" ||
        conversationArtifactSignature(message.artifacts) === candidateArtifactSignature),
  );
}

function toolCallsFromSessionEvents(events?: WorkspaceAgentSessionEvent[]): ConversationToolCall[] {
  if (!events?.length) {
    return [];
  }
  const calls = new Map<string, ConversationToolCall>();
  for (const event of events) {
    const callId = event.callId?.trim();
    if (!callId) {
      continue;
    }
    if (event.type === "tool_call") {
      calls.set(callId, {
        requestId: callId,
        name: event.toolName?.trim() || calls.get(callId)?.name || "tool",
        status: calls.get(callId)?.status ?? "running",
        createdAt: calls.get(callId)?.createdAt || event.createdAt,
        input: event.input,
        output: calls.get(callId)?.output,
        error: calls.get(callId)?.error,
      });
      continue;
    }
    if (event.type === "tool_result") {
      const existing = calls.get(callId);
      calls.set(callId, {
        requestId: callId,
        name: event.toolName?.trim() || existing?.name || "tool",
        status: event.isError ? "error" : "completed",
        createdAt: existing?.createdAt || event.createdAt,
        input: existing?.input,
        output: event.output,
        error: event.isError ? event.output : existing?.error,
      });
    }
  }
  return Array.from(calls.values()).sort((left, right) => {
    const leftTime = Date.parse(left.createdAt);
    const rightTime = Date.parse(right.createdAt);
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
      return leftTime - rightTime;
    }
    return left.requestId.localeCompare(right.requestId);
  });
}

function conversationRenderItemTime(item: ConversationRenderItem): number | null {
  if (item.kind === "message") {
    const time = Date.parse(item.message.createdAt);
    return Number.isFinite(time) ? time : null;
  }
  const times = item.toolCalls
    .map((toolCall) => Date.parse(toolCall.createdAt))
    .filter((time) => Number.isFinite(time));
  return times.length > 0 ? Math.min(...times) : null;
}

function buildConversationRenderItemsWithSessionEvents(input: {
  messages: WorkspaceAgentSessionMessage[];
  events?: WorkspaceAgentSessionEvent[];
  sessionId?: string | null;
}): ConversationRenderItem[] {
  const baseItems = buildConversationRenderItems(input.messages);
  const durableToolCalls = toolCallsFromSessionEvents(input.events);
  if (durableToolCalls.length === 0) {
    return baseItems;
  }
  const bucketedToolCalls = new Map<number, ConversationToolCall[]>();
  for (const toolCall of durableToolCalls) {
    const toolTime = Date.parse(toolCall.createdAt);
    const insertionIndex = Number.isFinite(toolTime)
      ? baseItems.findIndex((item) => {
          const itemTime = conversationRenderItemTime(item);
          return itemTime != null && itemTime > toolTime;
        })
      : -1;
    const bucketIndex = insertionIndex === -1 ? baseItems.length : insertionIndex;
    bucketedToolCalls.set(bucketIndex, [...(bucketedToolCalls.get(bucketIndex) ?? []), toolCall]);
  }
  const renderToolBucket = (bucketIndex: number): ConversationRenderItem | null => {
    const toolCalls = bucketedToolCalls.get(bucketIndex);
    if (!toolCalls?.length) {
      return null;
    }
    return {
      kind: "toolCalls",
      id: `session-tool-calls:${input.sessionId ?? "current"}:${bucketIndex}`,
      toolCalls,
      streaming: false,
    };
  };
  const items: ConversationRenderItem[] = [];
  for (let index = 0; index < baseItems.length; index++) {
    const bucket = renderToolBucket(index);
    if (bucket) {
      items.push(bucket);
    }
    items.push(baseItems[index]);
  }
  const finalBucket = renderToolBucket(baseItems.length);
  if (finalBucket) {
    items.push(finalBucket);
  }
  return items;
}

function statusLabelForWorkspaceAssistant(status: Extract<WorkspaceAssistantStreamFrame, { type: "stream_status" }>["status"]): string {
  if (status === "stopped") return "Stopped.";
  if (status === "timed_out") return "The request timed out before the assistant could finish.";
  if (status === "stream_stopped") return "The response stream stopped before the assistant could finish.";
  if (status === "tool_round_limit") return "The request stopped before a final response because the tool-call limit was reached.";
  if (status === "budget_exceeded") return "This conversation reached its configured budget limit.";
  return "The model provider failed before the assistant could finish.";
}

function isRetryableSendError(error: unknown, fallbackMessage?: string): boolean {
  const raw =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === "string"
        ? error
        : fallbackMessage ?? "";
  const message = raw.toLowerCase();
  return (
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("load failed") ||
    message.includes("connection") ||
    message.includes("econnreset") ||
    message.includes("socket") ||
    message.includes("temporarily unavailable")
  );
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatRelativeTime(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    return "recently";
  }
  const diffMs = ms - Date.now();
  const absSeconds = Math.abs(diffMs) / 1000;
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (absSeconds < 60) {
    return rtf.format(Math.round(diffMs / 1000), "second");
  }
  if (absSeconds < 3600) {
    return rtf.format(Math.round(diffMs / 60000), "minute");
  }
  if (absSeconds < 86400) {
    return rtf.format(Math.round(diffMs / 3600000), "hour");
  }
  return rtf.format(Math.round(diffMs / 86400000), "day");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function documentIdFromSelectionItem(value: unknown): string | null {
  const item = asRecord(value);
  if (!item) {
    return null;
  }
  const entityType = asNonEmptyString(item.entityType)?.toLowerCase() ?? "";
  const entityId = asNonEmptyString(item.entityId) ?? "";
  if (entityType === "document" || entityType === "center.document") {
    return entityId || null;
  }
  const meta = asRecord(item.meta);
  if ((entityType === "document-text" || entityType === "document-revision") && meta) {
    const metaDocumentId = asNonEmptyString(meta.documentId);
    if (metaDocumentId) {
      return metaDocumentId;
    }
  }
  if (entityType === "document-text") {
    return entityId.split(":")[0]?.trim() || null;
  }
  return null;
}

function collaborationSelectionItems(session: WorkspaceAgentSession | null): unknown[] {
  const input = asRecord(session?.input);
  const items: unknown[] = [];
  if (Array.isArray(input?.selection) && input.selection.length > 0) {
    items.push(...input.selection);
  }
  const contract = asRecord(input?.accessContract);
  if (Array.isArray(contract?.entities) && contract.entities.length > 0) {
    items.push(...contract.entities);
  }
  if (Array.isArray(input?.related) && input.related.length > 0) {
    items.push(...input.related);
  }
  const workspaceContext = asRecord(input?.workspaceContext);
  const activeEntity = asRecord(workspaceContext?.activeEntity);
  const activeEntityType = asNonEmptyString(activeEntity?.entityType);
  const activeEntityId = asNonEmptyString(activeEntity?.entityId);
  if (activeEntityType && activeEntityId) {
    const route = asRecord(workspaceContext?.route);
    items.push({
      entityType: activeEntityType,
      entityId: activeEntityId,
      label: asNonEmptyString(route?.title),
      path: asNonEmptyString(route?.pathname),
    });
  }
  if (Array.isArray(session?.related)) {
    items.push(...session.related);
  }
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!isSharedRequestEntityReference(item)) {
      return false;
    }
    const record = asRecord(item);
    const entityType = asNonEmptyString(record?.entityType)?.toLowerCase() ?? "";
    const entityId = asNonEmptyString(record?.entityId) ?? "";
    const revisionId = asNonEmptyString(record?.revisionId) ?? "";
    const key = `${entityType}:${entityId}:${revisionId}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function isSharedRequestEntityReference(value: unknown): boolean {
  const item = asRecord(value);
  const entityType = asNonEmptyString(item?.entityType)?.toLowerCase();
  const entityId = asNonEmptyString(item?.entityId);
  if (!entityType || !entityId) {
    return false;
  }
  return !["center.agentsession", "agentsession", "center.virtualfriend", "virtualfriend", "user"].includes(entityType);
}

type SharedRequestSelectionCardInput = {
  entity: {
    entityType: string;
    entityId: string;
    revisionId?: string;
  };
  title?: string;
  subtitle?: string;
  body?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type SharedRequestEntityCard = NonNullable<ReturnType<typeof normalizeWorkspaceEntityCardsArtifact>>["cards"][number];

const WORKSPACE_ENTITY_CARD_RENDER_BATCH_SIZE = 12;

async function renderSharedRequestEntityCards(
  entities: SharedRequestSelectionCardInput["entity"][],
): Promise<SharedRequestEntityCard[]> {
  const batches: SharedRequestSelectionCardInput["entity"][][] = [];
  for (let index = 0; index < entities.length; index += WORKSPACE_ENTITY_CARD_RENDER_BATCH_SIZE) {
    batches.push(entities.slice(index, index + WORKSPACE_ENTITY_CARD_RENDER_BATCH_SIZE));
  }
  const results = await Promise.all(
    batches.map(async (batch) => {
      const response = await runAction({
        action: "center.workspace.entityReferences.renderCards",
        opts: {
          entities: batch,
        },
      });
      const artifact = normalizeWorkspaceEntityCardsArtifact({
        type: "entityCards",
        cards: Array.isArray((response as { cards?: unknown }).cards)
          ? (response as { cards?: unknown[] }).cards
          : [],
      });
      return artifact?.cards ?? [];
    }),
  );
  return results.flat();
}

function rendererIdForSharedSelectionEntity(entityType: string): string {
  const normalized = entityType.trim().toLowerCase();
  if (normalized.includes("document") || normalized.includes("form") || normalized.includes("schedule")) {
    return "builtin-entity-card-document";
  }
  if (normalized.includes("file") || normalized.includes("folder")) {
    return "builtin-entity-card-file";
  }
  if (normalized.includes("asset")) {
    return "builtin-entity-card-asset";
  }
  if (normalized.includes("chat") || normalized.includes("agentsession")) {
    return "builtin-entity-card-chat";
  }
  if (normalized.includes("query")) {
    return "builtin-entity-card-query";
  }
  if (normalized.includes("widget")) {
    return "builtin-entity-card-widget";
  }
  if (normalized.includes("request")) {
    return "builtin-entity-card-request";
  }
  return "builtin-entity-card";
}

function sharedSelectionCardInput(value: unknown): SharedRequestSelectionCardInput | null {
  const item = asRecord(value);
  if (!item) {
    return null;
  }
  const rawEntityType = asNonEmptyString(item.entityType) ?? "";
  const rawEntityId = asNonEmptyString(item.entityId) ?? "";
  if (!rawEntityType || !rawEntityId) {
    return null;
  }
  const meta = asRecord(item.meta);
  const normalizedType = rawEntityType.trim().toLowerCase();
  const documentId = documentIdFromSelectionItem(item);
  const entity =
    documentId && (normalizedType === "document-text" || normalizedType === "document-revision")
      ? {
          entityType: "center.document",
          entityId: documentId,
          ...(asNonEmptyString(item.revisionId) || asNonEmptyString(meta?.revisionId)
            ? { revisionId: asNonEmptyString(item.revisionId) ?? asNonEmptyString(meta?.revisionId) }
            : {}),
        }
      : {
          entityType: rawEntityType,
          entityId: rawEntityId,
          ...(asNonEmptyString(item.revisionId) ? { revisionId: asNonEmptyString(item.revisionId) } : {}),
        };
  return {
    entity,
    title: asNonEmptyString(item.label) ?? asNonEmptyString(item.title),
    subtitle: asNonEmptyString(item.path) ?? rawEntityType,
    body: asNonEmptyString(item.text) ?? asNonEmptyString(meta?.text),
    path: asNonEmptyString(item.path) ?? buildWorkspaceEntityPath(entity) ?? undefined,
    data: meta ? { meta } : undefined,
  };
}

function collaborationSharedSelectionCardInputs(session: WorkspaceAgentSession | null): SharedRequestSelectionCardInput[] {
  return collaborationSelectionItems(session).flatMap((item) => {
    const input = sharedSelectionCardInput(item);
    return input ? [input] : [];
  });
}

function collaborationDocumentIds(session: WorkspaceAgentSession | null): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of collaborationSelectionItems(session)) {
    const documentId = documentIdFromSelectionItem(item);
    if (!documentId || seen.has(documentId)) {
      continue;
    }
    seen.add(documentId);
    out.push(documentId);
  }
  return out;
}

function collaborationRequesterClerkUserId(session: WorkspaceAgentSession | null): string | null {
  return asNonEmptyString(asRecord(session?.input)?.requesterClerkUserId) ?? null;
}

function collaborationAudience(session: WorkspaceAgentSession | null): "ai" | "friend" | "everyone" | null {
  const audience = asNonEmptyString(asRecord(session?.input)?.audience) ?? null;
  return audience === "ai" || audience === "friend" || audience === "everyone" ? audience : null;
}

function isHumanCollaborationSession(session: WorkspaceAgentSession | null): boolean {
  if (session?.kind === "workspace_request") {
    return true;
  }
  if (session?.trigger.source === "workspace-collaboration") {
    return true;
  }
  const audience = collaborationAudience(session);
  return audience === "friend" || audience === "everyone";
}

function isEmptyHumanCollaborationSession(session: WorkspaceAgentSession | null): boolean {
  return isHumanCollaborationSession(session) && asRecord(session?.input)?.emptyChat === true;
}

function canViewerClaimAndOpenRequest(request: WorkspaceRequest, viewerClerkUserId?: string): boolean {
  return request.status === "open" && request.requesterClerkUserId !== viewerClerkUserId;
}

function collaborationSharedEntitySummary(session: WorkspaceAgentSession | null): string | null {
  return asNonEmptyString(asRecord(session?.input)?.sharedEntitySummary) ?? null;
}

function collaborationAccessContract(session: WorkspaceAgentSession | null): Record<string, unknown> | null {
  return asRecord(asRecord(session?.input)?.accessContract);
}

function hasContractPreview(session: WorkspaceAgentSession | null): boolean {
  return collaborationAccessContract(session) != null;
}

function resolveConversationParticipants(
  session: WorkspaceAgentSession | null,
): WorkspaceConversationParticipant[] {
  const assistantProfileAvatarFile = readConversationAssistantAvatarFile(session?.input);
  const withAssistantProfileAvatar = (participants: WorkspaceConversationParticipant[]) =>
    assistantProfileAvatarFile
      ? participants.map((participant) =>
          participant.kind === "ai" && !participant.avatarFile
            ? { ...participant, avatarFile: assistantProfileAvatarFile }
            : participant,
        )
      : participants;
  if (session?.participants?.length) {
    if (isHumanCollaborationSession(session)) {
      const humanParticipants = session.participants.filter((participant) => participant.kind === "human");
      if (humanParticipants.length > 0) {
        return humanParticipants;
      }
    } else {
      return withAssistantProfileAvatar(session.participants);
    }
  }
  if (isHumanCollaborationSession(session)) {
    const requesterClerkUserId = collaborationRequesterClerkUserId(session);
    return [
      { id: "human:self", kind: "human", label: "You" },
      ...(requesterClerkUserId
        ? [{ id: `human:${requesterClerkUserId}`, kind: "human" as const, label: requesterClerkUserId, clerkUserId: requesterClerkUserId }]
        : []),
    ];
  }
  return withAssistantProfileAvatar([
    { id: "human:self", kind: "human", label: "You" },
    { id: "ai:assistant", kind: "ai", label: "Helper" },
  ]);
}

function readConversationAssistantAvatarFile(
  input: unknown,
): WorkspaceConversationParticipant["avatarFile"] | undefined {
  const avatarFile = asRecord(asRecord(input)?.assistantProfile)?.avatarFile;
  const record = asRecord(avatarFile);
  const id = asNonEmptyString(record?.id);
  const fileName = asNonEmptyString(record?.fileName);
  const contentType = asNonEmptyString(record?.contentType);
  const size = record?.size;
  if (!id || !fileName || !contentType || typeof size !== "number" || !Number.isFinite(size) || size < 0) {
    return undefined;
  }
  return { id, fileName, contentType, size };
}

function findParticipantByClerkUserId(
  participants: readonly WorkspaceConversationParticipant[],
  clerkUserId: string | null | undefined,
): WorkspaceConversationParticipant | null {
  const normalized = clerkUserId?.trim();
  if (!normalized) {
    return null;
  }
  return participants.find((participant) => participant.clerkUserId?.trim() === normalized) ?? null;
}

function findViewerHumanParticipant(
  participants: readonly WorkspaceConversationParticipant[],
  clerkUserId: string | null | undefined,
): WorkspaceConversationParticipant | null {
  return (
    findParticipantByClerkUserId(participants, clerkUserId) ??
    participants.find((participant) => participant.kind === "human" && participant.label !== "Public helper") ??
    participants.find((participant) => participant.kind === "human") ??
    null
  );
}

function conversationParticipantsExcludingViewer(
  participants: readonly WorkspaceConversationParticipant[],
  clerkUserId: string | null | undefined,
): WorkspaceConversationParticipant[] {
  const normalized = clerkUserId?.trim() ?? "";
  return participants.filter((participant) => {
    const participantClerkUserId = participant.clerkUserId?.trim() ?? "";
    if (normalized && participantClerkUserId && participantClerkUserId === normalized) {
      return false;
    }
    return participant.label.trim().toLowerCase() !== "you";
  });
}

function conversationParticipantsForListRow(
  session: WorkspaceAgentSession,
  viewerClerkUserId: string | null | undefined,
): WorkspaceConversationParticipant[] {
  const participants = resolveConversationParticipants(session);
  if (!isHumanCollaborationSession(session)) {
    return conversationParticipantsExcludingViewer(participants, viewerClerkUserId);
  }

  const viewer = viewerClerkUserId?.trim() ?? "";
  const humanParticipants = participants.filter((participant) => participant.kind === "human");
  const input = asRecord(session.input);
  const audience = collaborationAudience(session);
  const friendClerkUserId = asNonEmptyString(input?.friendClerkUserId);
  const requesterClerkUserId = asNonEmptyString(input?.requesterClerkUserId);
  const directParticipantClerkIds =
    audience === "friend"
      ? [
          friendClerkUserId && friendClerkUserId !== viewer
            ? friendClerkUserId
            : requesterClerkUserId && requesterClerkUserId !== viewer
              ? requesterClerkUserId
              : null,
        ].filter((id): id is string => !!id)
      : [];
  const directParticipants = directParticipantClerkIds.flatMap((clerkUserId) => {
    const participant = findParticipantByClerkUserId(humanParticipants, clerkUserId);
    return participant ? [participant] : [];
  });
  if (directParticipants.length > 0) {
    return directParticipants.filter(
      (participant, index, list) => list.findIndex((candidate) => candidate.id === participant.id) === index,
    );
  }
  return conversationParticipantsExcludingViewer(humanParticipants, viewer);
}

function conversationParticipantAvatarColor(
  participant: WorkspaceConversationParticipant,
): string {
  if (participant.kind === "ai") {
    return CENTER_BRAND_AVATAR_DEFAULTS.ai;
  }
  if (participant.label.trim().toLowerCase() === "you") {
    return CENTER_BRAND_AVATAR_DEFAULTS.self;
  }
  const seed =
    participant.clerkUserId?.trim() || participant.id.trim() || participant.label.trim() || participant.kind;
  return centerBrandAvatarColorForKey(seed);
}

function conversationParticipantRoleLabel(
  participant: WorkspaceConversationParticipant,
): string {
  return participant.kind === "ai" ? "Helper" : "Friend";
}

function conversationParticipantContextLabel(input: {
  participant: WorkspaceConversationParticipant;
  requesterClerkUserId: string | null;
  viewerClerkUserId?: string | null;
}): string {
  const { participant, requesterClerkUserId, viewerClerkUserId } = input;
  if (participant.kind === "ai") {
    return "Helping out";
  }
  const participantClerkUserId = participant.clerkUserId?.trim() ?? "";
  const isRequester =
    participantClerkUserId !== "" &&
    requesterClerkUserId != null &&
    participantClerkUserId === requesterClerkUserId;
  const isViewer =
    participantClerkUserId !== "" &&
    viewerClerkUserId != null &&
    participantClerkUserId === viewerClerkUserId;
  if (isRequester && isViewer) {
    return "You asked for help";
  }
  if (isRequester) {
    return "Asked for help";
  }
  if (isViewer) {
    return "You're helping";
  }
  return "Helping out";
}

function normalizedConversationIdentity(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

function conversationMessageIsFromViewer(input: {
  message: WorkspaceAgentSessionMessage;
  participant: WorkspaceConversationParticipant | null;
  participants: readonly WorkspaceConversationParticipant[];
  viewerClerkUserId?: string | null;
  viewerDisplayName?: string | null;
}): boolean {
  const { message, participant, participants, viewerClerkUserId, viewerDisplayName } = input;
  if (message.role !== "user") {
    return false;
  }

  const viewerClerk = viewerClerkUserId?.trim() ?? "";
  const participantClerk = participant?.clerkUserId?.trim() ?? "";
  if (viewerClerk && participantClerk && viewerClerk === participantClerk) {
    return true;
  }

  const viewerParticipant = viewerClerk ? findParticipantByClerkUserId(participants, viewerClerk) : null;
  if (viewerParticipant && participant) {
    if (viewerParticipant.id === participant.id) {
      return true;
    }
    if (
      normalizedConversationIdentity(viewerParticipant.label) !== "" &&
      normalizedConversationIdentity(viewerParticipant.label) === normalizedConversationIdentity(participant.label)
    ) {
      return true;
    }
  }

  const messageLabel = participant?.label ?? message.participantLabel ?? "";
  if (normalizedConversationIdentity(messageLabel) === "you") {
    return true;
  }

  const viewerLabel = normalizedConversationIdentity(viewerDisplayName);
  if (viewerLabel && normalizedConversationIdentity(messageLabel) === viewerLabel) {
    return true;
  }

  return !message.participantId && !message.participantLabel;
}

function conversationRequesterLabel(
  participants: readonly WorkspaceConversationParticipant[],
  requesterClerkUserId: string | null,
  viewerClerkUserId?: string | null,
): string | null {
  if (!requesterClerkUserId) {
    return null;
  }
  if (viewerClerkUserId && requesterClerkUserId === viewerClerkUserId) {
    return "You";
  }
  return findParticipantByClerkUserId(participants, requesterClerkUserId)?.label ?? "A friend";
}

function ConversationParticipantAvatar({
  participant,
  size = "sm",
  visualSizePx,
}: {
  participant: WorkspaceConversationParticipant;
  size?: "sm" | "md" | "lg";
  visualSizePx?: number;
}) {
  const avatar = (
    <WorkspaceFriendAvatar
      entry={{
        displayName: participant.label,
        avatarColor: conversationParticipantAvatarColor(participant),
        avatarUrl: participant.avatarUrl,
        avatarFile: participant.avatarFile,
      }}
      size={size}
      title={`${conversationParticipantRoleLabel(participant)} · ${participant.label}`}
      visualSizePx={visualSizePx}
      showPresence={participant.kind === "ai"}
      style={{
        borderRadius: "999px",
      }}
    />
  );
  if (participant.kind !== "human") {
    return avatar;
  }
  return (
    <WorkspaceUserAvatarEntityBoundary
      clerkUserId={participant.clerkUserId}
      displayName={participant.label}
      source="workspace.chat.participant-avatar"
    >
      {avatar}
    </WorkspaceUserAvatarEntityBoundary>
  );
}

function ConversationParticipantAvatarStack({
  participants,
  size = "sm",
  maxVisible = 4,
}: {
  participants: readonly WorkspaceConversationParticipant[];
  size?: "xs" | "sm" | "md" | "lg";
  maxVisible?: number;
}) {
  const visibleParticipants = participants.slice(0, maxVisible);
  const overflowCount = Math.max(0, participants.length - visibleParticipants.length);
  const avatarBoxPx = size === "lg" ? 40 : size === "md" ? 30 : size === "sm" ? 22 : 18;
  const overlapPx = size === "lg" ? 14 : size === "md" ? 11 : size === "sm" ? 8 : 7;
  const slotCount = visibleParticipants.length + (overflowCount > 0 ? 1 : 0);
  const widthPx =
    slotCount === 0 ? avatarBoxPx : avatarBoxPx + Math.max(0, slotCount - 1) * (avatarBoxPx - overlapPx);

  return (
    <span
      aria-hidden="true"
      style={{
        position: "relative",
        display: "inline-flex",
        width: `${widthPx}px`,
        minWidth: `${widthPx}px`,
        height: `${avatarBoxPx}px`,
        alignItems: "center",
      }}
    >
      {visibleParticipants.map((participant, index) => (
        <span
          key={participant.id}
          style={{
            position: "absolute",
            insetBlockStart: 0,
            insetInlineStart: `${index * (avatarBoxPx - overlapPx)}px`,
            zIndex: slotCount - index,
          }}
        >
          <ConversationParticipantAvatar
            participant={participant}
            size={size === "xs" ? "sm" : size}
            visualSizePx={avatarBoxPx}
          />
        </span>
      ))}
      {overflowCount > 0 ? (
        <span
          style={{
            position: "absolute",
            insetBlockStart: 0,
            insetInlineStart: `${visibleParticipants.length * (avatarBoxPx - overlapPx)}px`,
            zIndex: 0,
            display: "inline-grid",
            placeItems: "center",
            width: `${avatarBoxPx}px`,
            height: `${avatarBoxPx}px`,
            borderRadius: "999px",
            border: "1px solid var(--workspace-border)",
            background: "var(--workspace-panel-quiet)",
            boxShadow: "0 0 0 2px var(--workspace-panel)",
            color: "var(--workspace-text)",
            fontSize: size === "lg" ? "0.75rem" : "0.68rem",
            fontWeight: 700,
            letterSpacing: "0.02em",
          }}
        >
          +{overflowCount}
        </span>
      ) : null}
    </span>
  );
}

function ChatParticipantsHeaderButton({
  participants,
  onClick,
}: {
  participants: readonly WorkspaceConversationParticipant[];
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        minWidth: 0,
        borderRadius: "999px",
        border: 0,
        background: "transparent",
        padding: 0,
        color: "var(--workspace-text)",
        cursor: "pointer",
      }}
      aria-label="Open chat participants and details"
      title="Open chat details"
    >
      <ConversationParticipantAvatarStack participants={participants} size="xs" />
    </button>
  );
}

function findMessageParticipant(
  message: WorkspaceAgentSessionMessage,
  participants: readonly WorkspaceConversationParticipant[],
): WorkspaceConversationParticipant | null {
  if (message.participantId) {
    const byId = participants.find((participant) => participant.id === message.participantId);
    if (byId) {
      return byId;
    }
  }
  if (message.participantLabel) {
    const byLabel = participants.find((participant) => participant.label === message.participantLabel);
    if (byLabel) {
      return byLabel;
    }
  }
  if (message.participantKind) {
    return participants.find((participant) => participant.kind === message.participantKind) ?? null;
  }
  if (message.role === "assistant") {
    return participants.find((participant) => participant.kind === "ai") ?? null;
  }
  if (message.role === "user") {
    return participants.find((participant) => participant.kind === "human") ?? null;
  }
  return null;
}

/**
 * Stable identity for a bubble that would show a row avatar (user / assistant), aligned with
 * `ConversationMessage` participant resolution. Used with the session roster to decide whether
 * avatars are needed (only when more than two distinct human-visible speakers).
 */
function conversationAvatarSpeakerKey(
  message: WorkspaceAgentSessionMessage,
  participants: readonly WorkspaceConversationParticipant[],
): string | null {
  if (message.role !== "user" && message.role !== "assistant") {
    return null;
  }
  if (message.role === "assistant" && getInlineToolCall(message.text)) {
    return null;
  }
  const participant = findMessageParticipant(message, participants);
  const label =
    participant?.label ??
    message.participantLabel ??
    (message.role === "assistant" ? "AI assistant" : "Workspace user");
  const kind =
    participant?.kind ?? message.participantKind ?? (message.role === "assistant" ? "ai" : "human");
  if (participant?.id) {
    return `${kind}:${participant.id}`;
  }
  const fromMessage = message.participantId?.trim();
  if (fromMessage) {
    return `${kind}:${fromMessage}`;
  }
  return `${kind}:${label.trim().toLowerCase()}`;
}

function shouldShowConversationMessageAvatars(
  messages: readonly WorkspaceAgentSessionMessage[],
  participants: readonly WorkspaceConversationParticipant[],
): boolean {
  const keys = new Set<string>();
  for (const participant of participants) {
    keys.add(`${participant.kind}:${participant.id}`);
  }
  for (const message of messages) {
    const key = conversationAvatarSpeakerKey(message, participants);
    if (key) {
      keys.add(key);
    }
  }
  return keys.size > 2;
}

function formatInteger(value: number): string {
  return Math.round(value).toLocaleString();
}

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) {
    return "$0.0000";
  }
  return `$${value.toFixed(value >= 10 ? 2 : 4)}`;
}

function formatPercent(value: number): string {
  if (!Number.isFinite(value)) {
    return "0%";
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)}%`;
}

function agentModelLabel(model: string | undefined): string {
  if (!model) {
    return "Unknown model";
  }
  return WORKSPACE_AGENT_COMPOSER_MODELS.find((entry) => entry.value === model)?.label ?? model;
}

function uniqueToolNames(tools: WorkspaceAgentSessionTool[]): string[] {
  return tools
    .map((tool) => tool.name.trim())
    .filter((name, index, names) => name !== "" && names.indexOf(name) === index);
}

function defaultWorkspaceAgentToolNames(input?: { includeSubagentTools?: boolean }): string[] {
  const names = uniqueToolNames(DEFAULT_WORKSPACE_AGENT_TOOLS);
  if (input?.includeSubagentTools) {
    return names;
  }
  return names.filter((name) => !WORKSPACE_AGENT_SUBAGENT_TOOL_NAMES.has(name));
}

function configuredToolNamesForSession(session: WorkspaceAgentSession | null): string[] {
  const inputToolNames = asRecord(session?.input)?.toolNames;
  if (Array.isArray(inputToolNames)) {
    const names = inputToolNames
      .map((name) => (typeof name === "string" ? name.trim() : ""))
      .filter((name, index, names) => name !== "" && names.indexOf(name) === index);
    if (names.length > 0) {
      return names;
    }
  }
  return session?.tools ? uniqueToolNames(session.tools) : [];
}

function toolsForPreset(
  configs: WorkspaceAgentEntryPreset[],
  presetId: WorkspaceAgentPresetId | null,
): WorkspaceAgentSessionTool[] {
  return presetId
    ? configs.find((config) => config.id === presetId)?.tools ?? DEFAULT_WORKSPACE_AGENT_TOOLS
    : DEFAULT_WORKSPACE_AGENT_TOOLS;
}

function workspaceAgentToolsWithRuntimeTools(tools: WorkspaceAgentSessionTool[]): WorkspaceAgentSessionTool[] {
  const names = new Set(uniqueToolNames(tools));
  const runtimeTools = WORKSPACE_AGENT_RUNTIME_TOOLS.filter((tool) => !names.has(tool.name));
  return runtimeTools.length ? [...tools, ...runtimeTools] : tools;
}

function nextMessageToolsForSelection(input: {
  availableTools: WorkspaceAgentSessionTool[];
  enabledToolNames: string[];
}): WorkspaceAgentSessionTool[] {
  const tools = workspaceAgentToolsWithRuntimeTools(input.availableTools);
  const requestedNames = input.enabledToolNames
    .map((name) => name.trim())
    .filter((name, index, names) => name !== "" && names.indexOf(name) === index);
  if (requestedNames.length === 0) {
    return tools;
  }
  const definitionByName = new Map(tools.map((tool) => [tool.name, tool] as const));
  const selected = requestedNames.flatMap((name) => {
    const tool = definitionByName.get(name);
    return tool ? [tool] : [];
  });
  if (selected.length === 0) {
    return tools;
  }
  for (const requiredToolName of ["read_skill"]) {
    const tool = definitionByName.get(requiredToolName);
    if (tool && !selected.some((entry) => entry.name === requiredToolName)) {
      selected.push(tool);
    }
  }
  return selected;
}

function presetIdFromSessionInput(
  session: WorkspaceAgentSession | null,
  configs: WorkspaceAgentEntryPreset[],
): WorkspaceAgentPresetId | null {
  const presetId = asRecord(session?.input)?.presetId;
  return typeof presetId === "string" && configs.some((config) => config.id === presetId)
    ? (presetId as WorkspaceAgentPresetId)
    : null;
}

function requiredToolsForToolSet(tools: WorkspaceAgentSessionTool[]): string[] {
  return uniqueToolNames(tools).filter((name) => WORKSPACE_AGENT_REQUIRED_TERMINAL_TOOLS.has(name));
}

function readStoredAgentComposerSettings(): StoredAgentComposerSettings {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_AGENT_COMPOSER_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as StoredAgentComposerSettings) : {};
  } catch {
    return {};
  }
}

function writeStoredAgentComposerSettings(settings: StoredAgentComposerSettings) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      WORKSPACE_AGENT_COMPOSER_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Storage can be unavailable in private contexts; the next send still uses in-memory settings.
  }
}

function agentComposerSettingsToolKey(input: {
  presetId: WorkspaceAgentPresetId | null;
  sessionId: string | null;
}): string {
  if (input.presetId) {
    return `preset:${input.presetId}`;
  }
  if (input.sessionId) {
    return `session:${input.sessionId}`;
  }
  return "default";
}

function extractAgentUsage(session: WorkspaceAgentSession): AgentUsageInspectability | null {
  const output = asRecord(session.output);
  const inspectability = asRecord(output?.inspectability);
  if (!inspectability) {
    return null;
  }
  return {
    model: asNonEmptyString(inspectability.model) ?? asNonEmptyString(session.model),
    provider: asNonEmptyString(inspectability.provider),
    promptTokens: asFiniteNumber(inspectability.promptTokens) ?? 0,
    cachedPromptTokens: asFiniteNumber(inspectability.cachedPromptTokens) ?? 0,
    completionTokens: asFiniteNumber(inspectability.completionTokens) ?? 0,
    totalTokens: asFiniteNumber(inspectability.totalTokens) ?? 0,
    estimatedCostUsd: asFiniteNumber(inspectability.estimatedCostUsd) ?? 0,
    cumulativeSessionCostUsd: asFiniteNumber(inspectability.cumulativeSessionCostUsd) ?? undefined,
    contextWindowTokens: asFiniteNumber(inspectability.contextWindowTokens) ?? undefined,
    contextUsedTokens: asFiniteNumber(inspectability.contextUsedTokens) ?? undefined,
    contextUsedPercent: asFiniteNumber(inspectability.contextUsedPercent) ?? undefined,
    providerCallCount: asFiniteNumber(inspectability.providerCallCount) ?? 0,
    cacheHit: typeof inspectability.cacheHit === "boolean" ? inspectability.cacheHit : undefined,
    toolCallCount: asFiniteNumber(inspectability.toolCallCount) ?? 0,
  };
}

function outputPreviewWithoutInspectability(output: unknown): unknown {
  const record = asRecord(output);
  if (!record || !("inspectability" in record)) {
    return output;
  }
  const rest = { ...record };
  delete rest.inspectability;
  return Object.keys(rest).length > 0 ? rest : null;
}

function normalizeLaunchProvenance(value: unknown): WorkspaceAgentLaunchProvenanceRecord | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const mode = asNonEmptyString(record.mode);
  if (mode !== "manual" && mode !== "helper" && mode !== "automation" && mode !== "request") {
    return null;
  }
  const source = asNonEmptyString(record.source);
  const label = asNonEmptyString(record.label);
  const launchedFrom = asNonEmptyString(record.launchedFrom);
  const purpose = asNonEmptyString(record.purpose);
  if (!source || !label || !launchedFrom || !purpose) {
    return null;
  }
  const surface = asNonEmptyString(record.surface);
  return {
    source,
    label,
    launchedFrom,
    purpose,
    mode,
    ...(surface === "chats" || surface === "agents" ? { surface } : {}),
    ...(record.transient === true ? { transient: true } : {}),
    ...(asNonEmptyString(record.templateId) ? { templateId: asNonEmptyString(record.templateId)! } : {}),
    ...(asNonEmptyString(record.detail) ? { detail: asNonEmptyString(record.detail)! } : {}),
  };
}

function normalizeAgentLocation(value: unknown): WorkspaceAgentLocation | undefined {
  const record = asRecord(value);
  const surface = asNonEmptyString(record?.surface);
  const updatedAt = asNonEmptyString(record?.updatedAt);
  if (!surface || !updatedAt) {
    return undefined;
  }
  return {
    surface,
    updatedAt,
    label: asNonEmptyString(record?.label),
    entityType: asNonEmptyString(record?.entityType),
    entityId: asNonEmptyString(record?.entityId),
    pathname: asNonEmptyString(record?.pathname),
    search: typeof record?.search === "string" ? record.search : undefined,
  };
}

function normalizeSessions(value: unknown): WorkspaceAgentSession[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof (entry as { id?: unknown }).id !== "string" ||
      typeof (entry as { title?: unknown }).title !== "string" ||
      typeof (entry as { kind?: unknown }).kind !== "string" ||
      typeof (entry as { status?: unknown }).status !== "string" ||
      typeof (entry as { createdAt?: unknown }).createdAt !== "string" ||
      typeof (entry as { updatedAt?: unknown }).updatedAt !== "string"
    ) {
      return [];
    }
    const status = (entry as { status: string }).status;
    if (status !== "idle" && status !== "running" && status !== "complete" && status !== "error") {
      return [];
    }
    const triggerRaw = (entry as { trigger?: unknown }).trigger;
    const trigger =
      triggerRaw && typeof triggerRaw === "object"
        ? {
            source:
              typeof (triggerRaw as { source?: unknown }).source === "string"
                ? (triggerRaw as { source: string }).source
                : "unknown",
            label:
              typeof (triggerRaw as { label?: unknown }).label === "string"
                ? (triggerRaw as { label: string }).label
                : undefined,
            entityType:
              typeof (triggerRaw as { entityType?: unknown }).entityType === "string"
                ? (triggerRaw as { entityType: string }).entityType
                : undefined,
            entityId:
              typeof (triggerRaw as { entityId?: unknown }).entityId === "string"
                ? (triggerRaw as { entityId: string }).entityId
                : undefined,
          }
        : { source: "unknown" };
    const rawMessages = Array.isArray((entry as { messages?: unknown[] }).messages)
      ? (entry as { messages: unknown[] }).messages
      : [];
    const messages = rawMessages.flatMap((message) => {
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
      return [
        {
          id: (message as { id: string }).id,
          role,
          text: (message as { text: string }).text,
          createdAt: (message as { createdAt: string }).createdAt,
          toolCallId:
            typeof (message as { toolCallId?: unknown }).toolCallId === "string"
              ? (message as { toolCallId: string }).toolCallId
              : undefined,
          toolName:
            typeof (message as { toolName?: unknown }).toolName === "string"
              ? (message as { toolName: string }).toolName
              : undefined,
          participantId:
            typeof (message as { participantId?: unknown }).participantId === "string"
              ? (message as { participantId: string }).participantId
              : undefined,
          participantLabel:
            typeof (message as { participantLabel?: unknown }).participantLabel === "string"
              ? (message as { participantLabel: string }).participantLabel
              : undefined,
          participantKind:
            (message as { participantKind?: unknown }).participantKind === "human" ||
            (message as { participantKind?: unknown }).participantKind === "ai"
              ? (message as { participantKind: "human" | "ai" }).participantKind
              : undefined,
          artifacts: Array.isArray((message as { artifacts?: unknown }).artifacts)
            ? (message as { artifacts: unknown[] }).artifacts
            : [],
          metadata: (message as { metadata?: unknown }).metadata,
        } satisfies WorkspaceAgentSessionMessage,
      ];
    });
    const tools = Array.isArray((entry as { tools?: unknown[] }).tools)
      ? (entry as { tools: unknown[] }).tools.flatMap((tool) => {
          if (!tool || typeof tool !== "object" || typeof (tool as { name?: unknown }).name !== "string") {
            return [];
          }
          return [
            {
              name: (tool as { name: string }).name,
              description:
                typeof (tool as { description?: unknown }).description === "string"
                  ? (tool as { description: string }).description
                  : undefined,
            } satisfies WorkspaceAgentSessionTool,
          ];
        })
      : [];
    const participants = Array.isArray((entry as { participants?: unknown[] }).participants)
      ? (entry as { participants: unknown[] }).participants.flatMap((participant) => {
          if (
            !participant ||
            typeof participant !== "object" ||
            typeof (participant as { id?: unknown }).id !== "string" ||
            typeof (participant as { kind?: unknown }).kind !== "string" ||
            typeof (participant as { label?: unknown }).label !== "string"
          ) {
            return [];
          }
          const kind = (participant as { kind: string }).kind;
          if (kind !== "human" && kind !== "ai") {
            return [];
          }
          const avatarFile = (participant as { avatarFile?: unknown }).avatarFile;
          const normalizedAvatarFile =
            avatarFile &&
            typeof avatarFile === "object" &&
            typeof (avatarFile as { id?: unknown }).id === "string" &&
            typeof (avatarFile as { fileName?: unknown }).fileName === "string" &&
            typeof (avatarFile as { contentType?: unknown }).contentType === "string" &&
            typeof (avatarFile as { size?: unknown }).size === "number"
              ? {
                  id: (avatarFile as { id: string }).id,
                  fileName: (avatarFile as { fileName: string }).fileName,
                  contentType: (avatarFile as { contentType: string }).contentType,
                  size: (avatarFile as { size: number }).size,
                }
              : undefined;
          return [
            {
              id: (participant as { id: string }).id,
              kind,
              label: (participant as { label: string }).label,
              clerkUserId:
                typeof (participant as { clerkUserId?: unknown }).clerkUserId === "string"
                  ? (participant as { clerkUserId: string }).clerkUserId
                  : undefined,
              avatarUrl:
                typeof (participant as { avatarUrl?: unknown }).avatarUrl === "string"
                  ? (participant as { avatarUrl: string }).avatarUrl
                  : undefined,
              avatarFile: normalizedAvatarFile,
            } satisfies WorkspaceConversationParticipant,
          ];
        })
      : [];
    const events = Array.isArray((entry as { events?: unknown[] }).events)
      ? (entry as { events: unknown[] }).events.flatMap((event) => {
          const record = asRecord(event);
          if (!record) {
            return [];
          }
          const id = asNonEmptyString(record.id);
          const type = asNonEmptyString(record.type);
          const createdAt = asNonEmptyString(record.createdAt);
          if (
            !id ||
            !createdAt ||
            (type !== "status" &&
              type !== "text_delta" &&
              type !== "tool_call" &&
              type !== "tool_result" &&
              type !== "complete" &&
              type !== "error")
          ) {
            return [];
          }
          return [
            {
              id,
              type,
              createdAt,
              message: asNonEmptyString(record.message),
              text: asNonEmptyString(record.text),
              callId: asNonEmptyString(record.callId),
              toolName: asNonEmptyString(record.toolName) ?? asNonEmptyString(record.name),
              input: asRecord(record.input) ?? undefined,
              output: record.output,
              isError: typeof record.isError === "boolean" ? record.isError : undefined,
            } satisfies WorkspaceAgentSessionEvent,
          ];
        })
      : [];
    const input = (entry as { input?: unknown }).input;
    const launchProvenance =
      normalizeLaunchProvenance((entry as { launchProvenance?: unknown }).launchProvenance) ??
      inferWorkspaceAgentLaunchProvenance({
        kind: (entry as { kind: string }).kind,
        trigger,
        input,
      });
    const related = Array.isArray((entry as { related?: unknown }).related)
      ? (entry as { related: unknown[] }).related.flatMap((entity) => {
          const normalized = normalizeConnectedEntity(asRecord(entity) ?? {});
          return normalized ? [normalized] : [];
        })
      : [];
    const connectedEntities = Array.isArray((entry as { connectedEntities?: unknown }).connectedEntities)
      ? (entry as { connectedEntities: unknown[] }).connectedEntities.flatMap((entity) => {
          const normalized = normalizeConnectedEntity(asRecord(entity) ?? {});
          return normalized ? [normalized] : [];
        })
      : [];
    const scratchpadRecord = asRecord((entry as { scratchpad?: unknown }).scratchpad);
    const scratchpad =
      scratchpadRecord && typeof scratchpadRecord.text === "string"
        ? {
            text: scratchpadRecord.text,
            updatedAt: asNonEmptyString(scratchpadRecord.updatedAt),
          }
        : undefined;
    return [
      {
        id: (entry as { id: string }).id,
        title: (entry as { title: string }).title,
        kind: (entry as { kind: string }).kind,
        status,
        trigger,
        location: normalizeAgentLocation((entry as { location?: unknown }).location),
        launchProvenance,
        model:
          typeof (entry as { model?: unknown }).model === "string" ||
          (entry as { model?: unknown }).model == null
            ? ((entry as { model?: string | null }).model ?? null)
            : null,
        createdAt: (entry as { createdAt: string }).createdAt,
        updatedAt: (entry as { updatedAt: string }).updatedAt,
        participants,
        related,
        connectedEntities,
        scratchpad,
        input,
        output: (entry as { output?: unknown }).output,
        tools,
        messages,
        events,
        lastError:
          typeof (entry as { lastError?: unknown }).lastError === "string" ||
          (entry as { lastError?: unknown }).lastError == null
            ? ((entry as { lastError?: string | null }).lastError ?? null)
            : null,
        lastMessagePreview:
          typeof (entry as { lastMessagePreview?: unknown }).lastMessagePreview === "string" ||
          (entry as { lastMessagePreview?: unknown }).lastMessagePreview == null
            ? ((entry as { lastMessagePreview?: string | null }).lastMessagePreview ?? null)
            : null,
        messageCount:
          typeof (entry as { messageCount?: unknown }).messageCount === "number"
            ? (entry as { messageCount: number }).messageCount
            : messages.length,
      } satisfies WorkspaceAgentSession,
    ];
  });
}

function jsonPreview(value: unknown): string {
  if (value == null) {
    return "None";
  }
  if (typeof value === "string") {
    return value;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function readComposerMessageMetadata(metadata: unknown): ComposerMessageMetadata | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }
  const candidate = metadata as {
    kind?: unknown;
    composerText?: unknown;
    attachments?: unknown;
    generatedAt?: unknown;
  };
  if (candidate.kind !== "workspaceComposerMessage" || !Array.isArray(candidate.attachments)) {
    return null;
  }
  const attachments = candidate.attachments.flatMap((attachment): ComposerMessageAttachmentMetadata[] => {
    if (!attachment || typeof attachment !== "object") {
      return [];
    }
    const item = attachment as Record<string, unknown>;
    if (item.attachmentType === "slash-command") {
      if (
        typeof item.id !== "string" ||
        typeof item.commandId !== "string" ||
        typeof item.command !== "string" ||
        typeof item.label !== "string" ||
        typeof item.path !== "string" ||
        (item.kind !== "skill" && item.kind !== "agent")
      ) {
        return [];
      }
      return [
        {
          attachmentType: "slash-command",
          id: item.id,
          commandId: item.commandId,
          command: item.command,
          label: item.label,
          description: typeof item.description === "string" ? item.description : "",
          kind: item.kind,
          path: item.path,
          contentLength: typeof item.contentLength === "number" ? item.contentLength : 0,
          addedAt: typeof item.addedAt === "string" ? item.addedAt : "",
        },
      ];
    }
    if (item.attachmentType === "file") {
      if (
        typeof item.id !== "string" ||
        typeof item.fileName !== "string" ||
        typeof item.contentType !== "string" ||
        typeof item.size !== "number" ||
        typeof item.author !== "string"
      ) {
        return [];
      }
      return [
        {
          attachmentType: "file",
          id: item.id,
          fileName: item.fileName,
          contentType: item.contentType,
          size: item.size,
          author: item.author,
          updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : undefined,
        },
      ];
    }
    if (item.attachmentType === "entity") {
      if (
        typeof item.id !== "string" ||
        typeof item.entityType !== "string" ||
        typeof item.entityId !== "string" ||
        typeof item.kind !== "string" ||
        typeof item.handle !== "string" ||
        typeof item.title !== "string"
      ) {
        return [];
      }
      return [
        {
          attachmentType: "entity",
          id: item.id,
          entityType: item.entityType,
          entityId: item.entityId,
          kind: item.kind,
          handle: item.handle,
          title: item.title,
          subtitle: typeof item.subtitle === "string" ? item.subtitle : undefined,
          path: typeof item.path === "string" ? item.path : undefined,
          transform:
            item.transform &&
            typeof item.transform === "object" &&
            typeof (item.transform as Record<string, unknown>).includeText === "boolean" &&
            typeof (item.transform as Record<string, unknown>).includeFiles === "boolean" &&
            typeof (item.transform as Record<string, unknown>).fileLimit === "number" &&
            ((item.transform as Record<string, unknown>).mode === "auto" ||
              (item.transform as Record<string, unknown>).mode === "text" ||
              (item.transform as Record<string, unknown>).mode === "files" ||
              (item.transform as Record<string, unknown>).mode === "reference")
              ? {
                  includeText: (item.transform as Record<string, boolean>).includeText,
                  includeFiles: (item.transform as Record<string, boolean>).includeFiles,
                  fileLimit: (item.transform as Record<string, number>).fileLimit,
                  mode: (item.transform as { mode: "auto" | "text" | "files" | "reference" }).mode,
                }
              : undefined,
          addedAt: typeof item.addedAt === "string" ? item.addedAt : "",
        },
      ];
    }
    return [];
  });
  return {
    kind: "workspaceComposerMessage",
    composerText: typeof candidate.composerText === "string" ? candidate.composerText : "",
    attachments,
    generatedAt: typeof candidate.generatedAt === "string" ? candidate.generatedAt : "",
  };
}

function composerMetadataSummary(metadata: unknown): string {
  const composerMetadata = readComposerMessageMetadata(metadata);
  if (!composerMetadata) {
    return "";
  }
  return composerMetadata.attachments
    .map((attachment) => {
      if (attachment.attachmentType === "slash-command") {
        return `/${attachment.command}`;
      }
      if (attachment.attachmentType === "entity") {
        return `@${attachment.handle}`;
      }
      return splitWorkspaceFilePath(attachment.fileName).base || attachment.fileName;
    })
    .filter(Boolean)
    .join(", ");
}

function isGeneratedSlashContextMessage(text: string): boolean {
  return /^Use this (skill|agent) as context for this chat:\s*--- /s.test(text.trim());
}

function conversationMessageDisplayText(message: WorkspaceAgentSessionMessage): string {
  if (message.role !== "user") {
    return message.text;
  }
  const metadata = readComposerMessageMetadata(message.metadata);
  if (!metadata) {
    return isGeneratedSlashContextMessage(message.text) ? "" : stripGeneratedAttachmentContext(message.text);
  }
  return metadata.composerText;
}

function stripGeneratedAttachmentContext(text: string): string {
  return text
    .replace(
      /(?:\n{2,}|^)Use these workspace referenceFileIds when visual references are useful: \[[^\]]*]\.\s*(?=\n{2,}|$)/g,
      "\n\n",
    )
    .replace(/(?:\n{2,}|^)Attached workspace entities:\n[\s\S]*$/g, "")
    .trim();
}

function conversationMessagePreviewText(message: WorkspaceAgentSessionMessage): string {
  const displayText = conversationMessageDisplayText(message).trim();
  if (displayText) {
    return displayText;
  }
  const attachmentSummary = composerMetadataSummary(message.metadata);
  return attachmentSummary ? `Attached ${attachmentSummary}` : "";
}

function latestVisibleConversationMessage(
  messages: readonly WorkspaceAgentSessionMessage[],
): WorkspaceAgentSessionMessage | undefined {
  return [...messages].reverse().find((message) => message.role !== "system");
}

function workspaceChatReadSnapshot(session: Pick<WorkspaceAgentSession, "id" | "updatedAt" | "messageCount" | "messages">): WorkspaceChatReadSnapshot {
  return {
    id: session.id,
    updatedAt: session.updatedAt,
    messageCount: session.messageCount ?? session.messages.length,
  };
}

function WorkspaceChatUnreadDot() {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: "0.48rem",
        height: "0.48rem",
        borderRadius: "999px",
        background: "var(--workspace-accent-cyan)",
        boxShadow: "0 0 0 2px rgba(7, 9, 12, 0.86)",
      }}
    />
  );
}

function conversationSessionDisplayTitle(
  session: WorkspaceAgentSession | null | undefined,
  fallback: string,
): string {
  const title = stripGeneratedAttachmentContext(session?.title.trim() ?? "")
    .replace(/^.*untitled schedule:\s*/i, "")
    .replace(/^.*\buntitled schedule:\s*/i, "")
    .replace(/^(?:schedule:\s*)?untitled schedule:\s*/i, "")
    .replace(/^schedule:\s*/i, "")
    .replace(/^untitled schedule:\s*/i, "")
    .replace(/\s+query run$/i, "")
    .replace(/\s+props$/i, "")
    .trim();
  if (
    title &&
    !GENERIC_LAUNCH_LABELS.has(title.toLowerCase()) &&
    !isGeneratedSlashContextMessage(title)
  ) {
    return title;
  }
  const firstUserMessage = session?.messages.find((message) => message.role === "user");
  const preview = firstUserMessage ? conversationMessagePreviewText(firstUserMessage) : "";
  return preview || fallback;
}

function getConversationAttachmentCards(artifacts?: unknown[]) {
  return (artifacts ?? []).flatMap((artifact) => {
    const normalized = normalizeWorkspaceEntityCardsArtifact(artifact);
    if (normalized) {
      return normalized.cards;
    }
    const generatedImages = normalizeGeneratedImagesArtifact(artifact);
    if (!generatedImages) {
      return [];
    }
    return generatedImages.images.map((image, index) => {
      const fileName = image.fileName?.trim() || `Generated media ${index + 1}`;
      const contentType = image.contentType?.trim() || (fileName.toLowerCase().endsWith(".mp4") ? "video/mp4" : "image/png");
      const size = typeof image.size === "number" && Number.isFinite(image.size) ? image.size : 0;
      const dimensions =
        typeof image.width === "number" &&
        typeof image.height === "number" &&
        image.width > 0 &&
        image.height > 0
          ? `${Math.round(image.width)}x${Math.round(image.height)}`
          : undefined;
      return {
        entity: {
          entityType: "center.file",
          entityId: image.fileId,
        },
        rendererId: contentType.toLowerCase().startsWith("video/")
          ? "center.workspace.file.generated-video"
          : "center.workspace.file.generated-image",
        title: fileName,
        subtitle: contentType,
        body: contentType,
        status: dimensions ?? (size > 0 ? formatWorkspaceAttachmentSize(size) : undefined),
        path: buildWorkspaceFilePath(image.fileId),
        data: {
          fileName,
          contentType,
          size,
          ...(dimensions ? { dimensions } : {}),
          thumbnailFiles: [
            {
              id: image.fileId,
              fileName,
              contentType,
              size,
            },
          ],
        },
      };
    });
  });
}

const CONVERSATION_SUBAGENT_CARD_COLUMNS = 3;

function ConversationEntityMetadataAttachmentCard({
  attachment,
  navigate,
}: {
  attachment: ComposerMessageEntityAttachmentMetadata;
  navigate?: (path: string) => void;
}) {
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const [resolvedCard, setResolvedCard] = useState<ReturnType<typeof getConversationAttachmentCards>[number] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setResolvedCard(null);
    void runAction({
      action: "center.workspace.entityReferences.renderCards",
      opts: {
        entities: [{ entityType: attachment.entityType, entityId: attachment.entityId }],
      },
    })
      .then((response) => {
        if (cancelled) {
          return;
        }
        const artifact = normalizeWorkspaceEntityCardsArtifact({
          type: "entityCards",
          cards: Array.isArray((response as { cards?: unknown }).cards)
            ? (response as { cards?: unknown[] }).cards
            : [],
        });
        setResolvedCard(artifact?.cards[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedCard(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attachment.entityType, attachment.entityId]);

  const entity = resolvedCard?.entity ?? { entityType: attachment.entityType, entityId: attachment.entityId };
  const path = resolvedCard?.path ?? attachment.path;
  const title = (resolvedCard?.title ?? attachment.title) || `@${attachment.handle}`;

  return (
    <WorkspaceEntityCardWidget
      entity={entity}
      rendererId={resolvedCard?.rendererId ?? "center.workspace.entity.attachment"}
      title={title}
      subtitle={resolvedCard?.subtitle ?? attachment.subtitle ?? `@${attachment.handle}`}
      body={resolvedCard?.body ?? attachment.path ?? ""}
      status={resolvedCard?.status ?? attachment.kind}
      path={path}
      data={resolvedCard?.data ?? { handle: attachment.handle }}
      onNavigate={(nextPath) => {
        if (navigate) {
          navigate(nextPath);
          return;
        }
        window.history.pushState({}, "", nextPath);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }}
      onOpen={() => {
        if (
          openEntityModal?.({
            entityType: attachment.entityType,
            entityId: attachment.entityId,
          })
        ) {
          return;
        }
        if (!path) {
          return;
        }
        if (navigate) {
          navigate(path);
          return;
        }
        window.history.pushState({}, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }}
    />
  );
}

function isImageContentType(value: unknown): value is string {
  return typeof value === "string" && value.toLowerCase().startsWith("image/");
}

export function WorkspaceChatEvent({
  title,
  detail,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
      style={{
        alignSelf: "stretch",
        width: "100%",
        display: "flex",
        gap: "0.7rem",
        alignItems: "flex-start",
        marginBottom: "0.35rem",
        border: "1px solid color-mix(in srgb, var(--workspace-accent-cyan) 28%, transparent)",
        borderRadius: "1.35rem",
        background:
          "linear-gradient(135deg, var(--workspace-accent-cyan-soft), color-mix(in srgb, var(--center-brand-purple-soft) 62%, transparent) 48%, var(--center-brand-jade-soft))",
        boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 16px 34px rgba(0, 0, 0, 0.18)",
        padding: "0.85rem 0.95rem",
      }}
    >
      <span
        aria-hidden
        style={{
          flex: "0 0 auto",
          width: "0.72rem",
          height: "0.72rem",
          marginTop: "0.22rem",
          borderRadius: "999px",
          background: "var(--workspace-accent-cyan)",
          boxShadow:
            "0 0 0 4px color-mix(in srgb, var(--workspace-accent-cyan) 12%, transparent), 0 0 18px color-mix(in srgb, var(--workspace-accent-cyan) 28%, transparent)",
        }}
      />
      <div style={{ minWidth: 0, display: "grid", gap: "0.55rem", flex: "1 1 auto" }}>
        <div style={{ display: "grid", gap: "0.18rem" }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.85rem", lineHeight: 1.35 }}>
            {title}
          </strong>
          {detail ? (
            <span style={{ ...mutedStyle, fontSize: "0.74rem", whiteSpace: "normal", lineHeight: 1.45 }}>
              {detail}
            </span>
          ) : null}
        </div>
        {children}
      </div>
    </article>
  );
}

function SharedRequestEntityCards({
  items,
  navigate,
}: {
  items: SharedRequestSelectionCardInput[];
  navigate: (pathname: string, search?: string) => void;
}) {
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const [resolvedCards, setResolvedCards] = useState<SharedRequestEntityCard[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const entityKey = useMemo(
    () => items.map((item) => `${item.entity.entityType}:${item.entity.entityId}:${item.entity.revisionId ?? ""}`).join("|"),
    [items],
  );

  useEffect(() => {
    let cancelled = false;
    if (items.length === 0) {
      setResolvedCards([]);
      return () => {
        cancelled = true;
      };
    }
    setResolvedCards(null);
    setExpanded(false);
    void renderSharedRequestEntityCards(items.map((item) => item.entity))
      .then((cards) => {
        if (cancelled) {
          return;
        }
        setResolvedCards(cards);
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedCards([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [entityKey, items]);

  if (items.length === 0) {
    return null;
  }

  const cards = items.map((item, index) => {
    const resolved = resolvedCards?.[index];
    return {
      entity: resolved?.entity ?? item.entity,
      rendererId: resolved?.rendererId ?? rendererIdForSharedSelectionEntity(item.entity.entityType),
      title: resolved?.title ?? item.title ?? "Shared item",
      subtitle: resolved?.subtitle ?? item.subtitle,
      body: resolved?.body ?? item.body,
      status: resolved?.status,
      path: item.path ?? resolved?.path ?? buildWorkspaceEntityPath(resolved?.entity ?? item.entity) ?? undefined,
      data: resolved?.data ?? item.data,
    };
  });

  function openCard(card: SharedRequestEntityCard) {
    if (
      openEntityModal?.({
        entityType: card.entity.entityType,
        entityId: card.entity.entityId,
        revisionId: card.entity.revisionId,
      })
    ) {
      return;
    }
    if (card.path) {
      navigate(card.path);
    }
  }

  const visibleLimit = 3;
  const canToggle = cards.length > visibleLimit;
  const rowHeight = "6.4rem";

  return (
    <div style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}>
      <div
        style={{
          overflow: expanded ? "visible" : "hidden",
          maxHeight: expanded ? undefined : rowHeight,
        }}
      >
        <div
          style={{
            display: "grid",
            width: "100%",
            minWidth: 0,
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 10.5rem), 1fr))",
            gridAutoRows: rowHeight,
            gap: "0.55rem",
          }}
        >
          {cards.map((card, index) => (
            <div
              key={`${card.entity.entityType}:${card.entity.entityId}:${card.entity.revisionId ?? ""}:${index}`}
              style={{ minWidth: 0, minHeight: 0 }}
            >
              <WorkspaceEntityCardWidget
                entity={card.entity}
                rendererId={card.rendererId}
                title={card.title}
                subtitle={card.subtitle}
                body={card.body}
                status={card.status}
                path={card.path}
                data={card.data}
                onOpen={() => openCard(card)}
                onNavigate={(nextPath) => navigate(nextPath)}
              />
            </div>
          ))}
        </div>
      </div>
      {canToggle ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse shared items" : "Expand shared items"}
          title={expanded ? "Collapse shared items" : "Expand shared items"}
          onClick={() => setExpanded((value) => !value)}
          style={{
            justifySelf: "center",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.8rem",
            height: "1.25rem",
            border: "1px solid rgba(148, 163, 184, 0.22)",
            borderRadius: "999px",
            color: "var(--workspace-text-muted)",
            background: "rgba(15, 23, 42, 0.34)",
            cursor: "pointer",
          }}
        >
          {expanded ? <FiChevronUp size={14} aria-hidden /> : <FiChevronDown size={14} aria-hidden />}
        </button>
      ) : null}
    </div>
  );
}

function ConversationAttachmentCells({
  artifacts,
  metadata,
  navigate,
  align = "left",
}: {
  artifacts?: unknown[];
  metadata?: unknown;
  navigate?: (path: string) => void;
  align?: "left" | "right";
}) {
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  const attachments = getConversationAttachmentCards(artifacts);
  const slashCommandAttachments =
    readComposerMessageMetadata(metadata)?.attachments.filter(
      (attachment): attachment is ComposerMessageSlashCommandAttachmentMetadata =>
        attachment.attachmentType === "slash-command",
    ) ?? [];
  const entityMetadataAttachments =
    readComposerMessageMetadata(metadata)?.attachments.filter(
      (attachment): attachment is ComposerMessageEntityAttachmentMetadata =>
        attachment.attachmentType === "entity" &&
        !attachments.some(
          (card) =>
            card.entity.entityType === attachment.entityType &&
            card.entity.entityId === attachment.entityId,
        ),
    ) ?? [];
  if (attachments.length === 0 && slashCommandAttachments.length === 0 && entityMetadataAttachments.length === 0) {
    return null;
  }
  const attachmentFrameStyle = {
    flex: "0 0 calc((100% - 1.8rem) / 4)",
    width: "calc((100% - 1.8rem) / 4)",
    height: "5.8rem",
  } satisfies CSSProperties;
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "right" ? "flex-end" : "flex-start",
        alignItems: "stretch",
        gap: "0.6rem",
        marginTop: "0.65rem",
        maxWidth: "100%",
        minWidth: 0,
        overflowX: "visible",
      }}
    >
      {slashCommandAttachments.map((attachment) => (
        <div
          key={`slash-command:${attachment.id}`}
          style={attachmentFrameStyle}
        >
          <WorkspaceEntityCardWidget
            rendererId={`center.workspace.${attachment.kind}.attachment`}
            title={`/${attachment.command}`}
            subtitle={attachment.label}
            status={attachment.kind}
            data={{ path: attachment.path, contentLength: attachment.contentLength }}
            interactive={false}
          />
        </div>
      ))}
      {entityMetadataAttachments.map((attachment) => (
        <div
          key={`entity:${attachment.entityType}:${attachment.entityId}`}
          style={attachmentFrameStyle}
        >
          <ConversationEntityMetadataAttachmentCard attachment={attachment} navigate={navigate} />
        </div>
      ))}
      {attachments.map((attachment) => {
        const fileName =
          typeof attachment.data?.fileName === "string" ? attachment.data.fileName : attachment.title;
        const title = splitWorkspaceFilePath(fileName).base || attachment.title;
        const path = attachment.path ?? buildWorkspaceEntityPath(attachment.entity) ?? undefined;
        const fileAttachment =
          attachment.rendererId === "center.workspace.file.attachment" ||
          attachment.entity.entityType === "file" ||
          attachment.entity.entityType === "center.file";
        const subtitle = fileAttachment ? (attachment.body ?? attachment.subtitle) : attachment.subtitle;
        const contentType =
          typeof attachment.data?.contentType === "string" ? attachment.data.contentType : attachment.body;
        const size =
          typeof attachment.data?.size === "number" && Number.isFinite(attachment.data.size)
            ? attachment.data.size
            : 0;
        const data =
          fileAttachment && isImageContentType(contentType)
            ? {
                ...(attachment.data ?? {}),
                thumbnailFiles: [
                  {
                    id: attachment.entity.entityId,
                    fileName,
                    contentType,
                    size,
                  },
                ],
              }
            : attachment.data;
        return (
          <div
            key={`${attachment.entity.entityType}:${attachment.entity.entityId}:${attachment.title}`}
            style={attachmentFrameStyle}
          >
            <WorkspaceEntityCardWidget
              entity={attachment.entity}
              rendererId={attachment.rendererId}
              title={title}
              subtitle={subtitle}
              body={attachment.body}
              status={attachment.status}
              path={path}
              data={data}
              onNavigate={(nextPath) => {
                if (navigate) {
                  navigate(nextPath);
                  return;
                }
                window.history.pushState({}, "", nextPath);
                window.dispatchEvent(new PopStateEvent("popstate"));
              }}
              onOpen={() => {
                if (
                  openEntityModal?.({
                    entityType: attachment.entity.entityType,
                    entityId: attachment.entity.entityId,
                    revisionId: attachment.entity.revisionId,
                  })
                ) {
                  return;
                }
                if (!path) {
                  return;
                }
                if (navigate) {
                  navigate(path);
                  return;
                }
                window.history.pushState({}, "", path);
                window.dispatchEvent(new PopStateEvent("popstate"));
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function ConversationArtifacts({
  artifacts,
}: {
  artifacts?: unknown[];
}) {
  const queryViews = (artifacts ?? []).flatMap((artifact) => {
    if (!artifact || typeof artifact !== "object" || (artifact as { type?: unknown }).type !== "queryViewData") {
      return [];
    }
    const viewData = normalizeCenterQueryViewData((artifact as { viewData?: unknown }).viewData);
    return viewData ? [viewData] : [];
  });
  const embeds = (artifacts ?? []).flatMap((artifact) => {
    if (!artifact || typeof artifact !== "object" || (artifact as { type?: unknown }).type !== "documentEmbed") {
      return [];
    }
    const embed = normalizeWorkspaceDocumentEmbed((artifact as { embed?: unknown }).embed);
    return embed ? [embed] : [];
  });
  if (
    queryViews.length === 0 &&
    embeds.length === 0
  ) {
    return null;
  }
  return (
    <div style={{ display: "grid", gap: "0.7rem", marginTop: "0.75rem" }}>
      {queryViews.map((viewData, index) => (
        <div
          key={`query-view:${index}`}
          style={{
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.8rem",
            background: "var(--workspace-panel-quiet)",
            padding: "0.65rem",
            minWidth: 0,
          }}
        >
          <WorkspaceQueryViewDataRenderer value={viewData} dense />
        </div>
      ))}
      {embeds.map((embed) => (
        <div
          key={embed.id}
          style={{
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.8rem",
            background: "var(--workspace-panel-quiet)",
            padding: "0.75rem",
          }}
        >
          <WorkspaceDocumentEmbedPreview embed={embed} />
        </div>
      ))}
    </div>
  );
}

function visualisationArtifactsFromConversationMessages(
  messages: WorkspaceAgentSessionMessage[],
): WorkspaceVisualisationArtifact[] {
  let lastUserMessageIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index]?.role === "user") {
      lastUserMessageIndex = index;
      break;
    }
  }
  const byId = new Map<string, WorkspaceVisualisationArtifact>();
  const candidateMessages = lastUserMessageIndex >= 0
    ? messages.slice(lastUserMessageIndex + 1)
    : messages;
  for (const message of candidateMessages) {
    if (message.role !== "assistant") {
      continue;
    }
    for (const artifact of message.artifacts ?? []) {
      const normalized = normalizeWorkspaceVisualisationArtifact(artifact);
      if (!normalized || byId.has(normalized.visualisation.id)) {
        continue;
      }
      byId.set(normalized.visualisation.id, normalized);
    }
  }
  return Array.from(byId.values());
}

function formatVisualisationAnswerForMessage(answer: WorkspaceVisualisationAnsweredQuestion): string {
  const { artifact } = answer;
  const { type, data, title } = artifact.visualisation;
  const prompt = data.prompt ?? data.label ?? title ?? "Question";
  const value =
    type === "password"
      ? "[provided]"
      : Array.isArray(answer.answer)
        ? answer.answer.join(", ")
        : typeof answer.answer === "boolean"
          ? answer.answer
            ? "Yes"
            : "No"
          : String(answer.answer);
  return `${prompt}\nAnswer: ${value}`;
}

function formatVisualisationAnswersMessage(
  answers: WorkspaceVisualisationAnsweredQuestion[],
): string {
  return [
    "Answers to your questions:",
    "",
    ...answers.map((answer, index) => `${index + 1}. ${formatVisualisationAnswerForMessage(answer)}`),
  ].join("\n");
}

export function ConversationMessage({
  message,
  participants,
  navigate,
  showAvatars,
  viewerClerkUserId,
  viewerDisplayName,
  canEdit,
  onEdit,
}: {
  message: WorkspaceAgentSessionMessage;
  participants: WorkspaceConversationParticipant[];
  navigate?: (path: string) => void;
  showAvatars: boolean;
  viewerClerkUserId?: string | null;
  viewerDisplayName?: string | null;
  canEdit?: boolean;
  onEdit?: (message: WorkspaceAgentSessionMessage) => void;
}) {
  const [toolDetailModal, setToolDetailModal] = useState<{
    title: string;
    description?: string;
    label: string;
    value: unknown;
  } | null>(null);
  const [messageActionsVisible, setMessageActionsVisible] = useState(false);
  const openedToolDetailOnPointerDownRef = useRef(false);
  const editOnPointerDownRef = useRef(false);
  const userMessageArticleRef = useRef<HTMLElement | null>(null);
  const participant = findMessageParticipant(message, participants);
  const label = participant?.label ?? message.participantLabel ?? (message.role === "assistant" ? "AI assistant" : "Workspace user");
  const kind = participant?.kind ?? message.participantKind ?? (message.role === "assistant" ? "ai" : "human");
  const isOwnUser = conversationMessageIsFromViewer({
    message,
    participant,
    participants,
    viewerClerkUserId,
    viewerDisplayName,
  });
  const isOtherHumanMessage = message.role === "user" && !isOwnUser && kind === "human";
  const displayText = conversationMessageDisplayText(message);
  const hasDisplayText = displayText.trim() !== "";
  const avatarParticipant: WorkspaceConversationParticipant =
    participant ?? {
      id: `${kind}:${label}`,
      kind,
      label,
    };

  const showRowAvatar = !isOwnUser && (showAvatars || kind === "human");
  const avatar = showRowAvatar ? (
    <span style={{ display: "inline-flex", flex: "0 0 auto", transform: "translateY(8px)" }}>
      <ConversationParticipantAvatar participant={avatarParticipant} size="sm" />
    </span>
  ) : null;
  const rowGap = showRowAvatar ? "0.75rem" : 0;
  const hideMessageActionsIfUnfocused = () => {
    if (typeof document !== "undefined" && userMessageArticleRef.current?.contains(document.activeElement)) {
      return;
    }
    setMessageActionsVisible(false);
  };

  const toolDetailModalElement = (
    <WorkspaceModalDialog
      open={toolDetailModal != null}
      onClose={() => setToolDetailModal(null)}
      title={toolDetailModal?.title ?? "Tool details"}
      description={toolDetailModal?.description}
      panelStyle={{
        maxWidth: "min(54rem, calc(100vw - 2rem))",
        maxHeight: "min(42rem, calc(100vh - 2rem))",
        overflow: "hidden",
        gridTemplateRows: "auto auto minmax(0, 1fr)",
      }}
    >
      {toolDetailModal ? (
        <div style={{ display: "grid", gap: "0.25rem", minHeight: 0, overflow: "auto", paddingRight: "0.15rem" }}>
          <span style={{ ...conversationMetaStyle, fontSize: "0.62rem" }}>{toolDetailModal.label}</span>
          <pre
            style={{
              margin: 0,
              color: "var(--workspace-text-muted)",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: "0.72rem",
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {formatToolPayloadPreview(toolDetailModal.value) || "-"}
          </pre>
        </div>
      ) : null}
    </WorkspaceModalDialog>
  );

  if (isOwnUser) {
    return (
      <article
        ref={userMessageArticleRef}
        onPointerEnter={() => setMessageActionsVisible(true)}
        onPointerLeave={hideMessageActionsIfUnfocused}
        onFocusCapture={() => setMessageActionsVisible(true)}
        onBlurCapture={(event) => {
          const nextTarget = event.relatedTarget;
          if (nextTarget instanceof Node && userMessageArticleRef.current?.contains(nextTarget)) {
            return;
          }
          setMessageActionsVisible(false);
        }}
        style={{
          display: "flex",
          width: "100%",
          justifyContent: "flex-end",
          gap: rowGap,
        }}
      >
        <div
          style={{
            maxWidth: "min(42rem, 85%)",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
          }}
        >
          {hasDisplayText ? (
            <div
              style={{
                width: "fit-content",
                maxWidth: "100%",
                borderRadius: "0.95rem",
                border: "1px solid var(--workspace-border)",
                background: "var(--workspace-panel)",
                color: "var(--workspace-text-soft)",
                padding: "0.65rem 0.9rem",
                boxShadow:
                  "0 1px 2px rgba(0, 0, 0, 0.38), 0 6px 18px rgba(0, 0, 0, 0.16)",
              }}
            >
              <ConversationMarkdownBody
                text={displayText}
                user
                typographyStyle={conversationUserBubbleTextStyle}
              />
            </div>
          ) : null}
          <ConversationAttachmentCells
            artifacts={message.artifacts}
            metadata={message.metadata}
            navigate={navigate}
            align="right"
          />
          <ConversationArtifacts artifacts={message.artifacts} />
          {canEdit && onEdit ? (
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "0.35rem",
                opacity: messageActionsVisible ? 1 : 0,
                pointerEvents: messageActionsVisible ? "auto" : "none",
                transform: messageActionsVisible ? "translateY(0)" : "translateY(-2px)",
                transition: "opacity 120ms ease, transform 120ms ease",
              }}
            >
              <WorkspaceButton
                appearance="chrome"
                size="sm"
                type="button"
                aria-label="Edit and resend from this message"
                title="Edit and resend"
                icon={<FiEdit2 size={13} aria-hidden />}
                data-selection-ignore="true"
                style={{ minWidth: "3.4rem", justifyContent: "center" }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  editOnPointerDownRef.current = true;
                  onEdit(message);
                }}
                onClick={(event) => {
                  if (editOnPointerDownRef.current) {
                    editOnPointerDownRef.current = false;
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  onEdit(message);
                }}
              >
                Edit
              </WorkspaceButton>
            </div>
          ) : null}
        </div>
      </article>
    );
  }

  if (message.role === "tool") {
    const toolName = message.toolName?.trim() || "tool";
    const title = compactToolStatusLabel(toolName, "completed");
    return (
      <>
        <article
          style={{
            display: "flex",
            width: "100%",
            justifyContent: "flex-start",
            paddingRight: "0.5rem",
          }}
        >
          <WorkspaceButton
            appearance="custom"
            type="button"
            icon={
              <span
                aria-hidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "1.1rem",
                  height: "1.1rem",
                  color: "var(--workspace-text-subtle)",
                }}
              >
                <FiCheck size={14} />
              </span>
            }
            aria-label={`${title}. Inspect output.`}
            data-selection-ignore="true"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              openedToolDetailOnPointerDownRef.current = true;
              setToolDetailModal({
                title,
                description: `Full output for ${toolName}.`,
                label: "Output",
                value: message.text,
              });
            }}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (openedToolDetailOnPointerDownRef.current) {
                openedToolDetailOnPointerDownRef.current = false;
                return;
              }
              setToolDetailModal({
                title,
                description: `Full output for ${toolName}.`,
                label: "Output",
                value: message.text,
              });
            }}
            style={{
              display: "grid",
              width: "100%",
              gridTemplateColumns: "auto minmax(0, 1fr)",
              border: 0,
              cursor: "pointer",
              alignItems: "center",
              gap: "0.5rem",
              background: "transparent",
              padding: "0.05rem 0",
              color: "var(--workspace-text-muted)",
              textAlign: "left",
            }}
          >
            <span style={{ minWidth: 0, display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <span
                style={{
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.73rem",
                  fontWeight: 600,
                }}
              >
                {title}
              </span>
              <span style={{ color: "var(--workspace-text-subtle)", fontSize: "0.66rem" }}>
                {formatTime(message.createdAt)}
              </span>
            </span>
          </WorkspaceButton>
        </article>
        {toolDetailModalElement}
      </>
    );
  }

  const inlineToolCall = message.role === "assistant" ? getInlineToolCall(message.text) : null;
  if (inlineToolCall) {
    return (
      <>
        <article
          style={{
            display: "flex",
            width: "100%",
            justifyContent: "flex-start",
            paddingRight: "0.5rem",
          }}
        >
          <WorkspaceButton
            appearance="custom"
            type="button"
            icon={
              <span
                aria-hidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "1.1rem",
                  height: "1.1rem",
                  color: "var(--workspace-text-subtle)",
                }}
              >
                <FiTool size={14} />
              </span>
            }
            aria-label={`${inlineToolCall.label}. Inspect input.`}
            data-selection-ignore="true"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              openedToolDetailOnPointerDownRef.current = true;
              setToolDetailModal({
                title: inlineToolCall.label,
                description: `Full input for ${inlineToolCall.name}.`,
                label: "Input",
                value: inlineToolCall.detail,
              });
            }}
            onMouseDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (openedToolDetailOnPointerDownRef.current) {
                openedToolDetailOnPointerDownRef.current = false;
                return;
              }
              setToolDetailModal({
                title: inlineToolCall.label,
                description: `Full input for ${inlineToolCall.name}.`,
                label: "Input",
                value: inlineToolCall.detail,
              });
            }}
            style={{
              display: "grid",
              width: "100%",
              gridTemplateColumns: "auto minmax(0, 1fr)",
              border: 0,
              cursor: "pointer",
              alignItems: "center",
              gap: "0.5rem",
              background: "transparent",
              padding: "0.05rem 0",
              color: "var(--workspace-text-muted)",
              textAlign: "left",
            }}
          >
            <span
              style={{
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                color: "var(--workspace-text-muted)",
                fontSize: "0.73rem",
                fontWeight: 600,
              }}
            >
              {inlineToolCall.label}
            </span>
          </WorkspaceButton>
        </article>
        {toolDetailModalElement}
      </>
    );
  }

  return (
    <article
      style={{
        display: "flex",
        width: "100%",
        justifyContent: "flex-start",
        gap: rowGap,
      }}
    >
      {avatar}
      <div
        style={{
          display: "flex",
          width: isOtherHumanMessage ? "auto" : "100%",
          maxWidth: isOtherHumanMessage ? "min(42rem, 85%)" : undefined,
          minWidth: 0,
          flexDirection: "column",
          alignItems: isOtherHumanMessage ? "flex-start" : undefined,
          padding: isOtherHumanMessage ? "0" : "0.2rem 0.5rem 0.35rem 0",
        }}
      >
        {isOtherHumanMessage ? (
          <div
            style={{
              width: "fit-content",
              maxWidth: "100%",
              borderRadius: "0.95rem",
              border: "1px solid rgba(74, 222, 128, 0.28)",
              background: "var(--workspace-accent-green-soft, rgba(34, 197, 94, 0.13))",
              color: "var(--workspace-text-soft)",
              padding: "0.65rem 0.9rem",
              boxShadow:
                "0 1px 2px rgba(0, 0, 0, 0.36), 0 6px 18px rgba(0, 0, 0, 0.14)",
            }}
          >
            <ConversationMarkdownBody
              text={displayText}
              user
              typographyStyle={conversationUserBubbleTextStyle}
            />
          </div>
        ) : (
          <ConversationMarkdownBody
            text={message.text}
            user={false}
            typographyStyle={conversationTextStyle}
          />
        )}
        <ConversationAttachmentCells
          artifacts={message.artifacts}
          metadata={message.metadata}
          navigate={navigate}
        />
        <ConversationArtifacts artifacts={message.artifacts} />
      </div>
    </article>
  );
}

function ConversationThinkingIndicator() {
  return (
    <article
      aria-live="polite"
      style={{
        display: "flex",
        width: "100%",
        justifyContent: "flex-start",
        padding: "0.05rem 0.5rem 0.2rem 0",
      }}
    >
      <span className="agent-chat__thinking-gradient">Thinking</span>
    </article>
  );
}

function ConversationToolCallsBlock({
  toolCalls,
  streaming = false,
  agentMapCanvasEntity,
  navigate,
}: {
  toolCalls: ConversationToolCall[];
  streaming?: boolean;
  agentMapCanvasEntity?: { entityType: string; entityId: string; revisionId?: string } | null;
  navigate?: (pathname: string, search?: string) => void;
}) {
  const [selectedToolCallId, setSelectedToolCallId] = useState<string | null>(null);
  const [expandedErrorToolCallIds, setExpandedErrorToolCallIds] = useState<Set<string>>(() => new Set());
  const [ellipsisFrameIndex, setEllipsisFrameIndex] = useState(0);
  const selectedToolCallOnPointerDownRef = useRef(false);
  const summary = useMemo(() => toolCallsSummary(toolCalls, streaming), [streaming, toolCalls]);
  const agentMapGraph = useMemo(() => buildAgentMapGraph(toolCalls), [toolCalls]);
  const hasSubagentMap = agentMapGraph.subagents.length > 0;
  const agentMapCanvasPath = agentMapCanvasEntity ? buildWorkspaceEntityPath(agentMapCanvasEntity) : null;
  const hasAgentMapCanvas = Boolean(agentMapCanvasPath && navigate);
  const openAgentMap = useCallback((event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (agentMapCanvasPath && navigate) {
      navigate(agentMapCanvasPath);
    }
  }, [agentMapCanvasPath, navigate]);
  const selectedToolCall = useMemo(
    () => toolCalls.find((toolCall) => toolCall.requestId === selectedToolCallId) ?? null,
    [selectedToolCallId, toolCalls],
  );
  const selectedOutputValue =
    selectedToolCall?.status === "error"
      ? (selectedToolCall.error ?? selectedToolCall.output)
      : selectedToolCall?.output;
  const selectedQueryViewData = useMemo(
    () =>
      selectedToolCall && selectedToolCall.status !== "error"
        ? queryViewDataFromPayload(selectedToolCall.output)
        : null,
    [selectedToolCall],
  );
  const toggleErrorDetails = useCallback((requestId: string) => {
    setExpandedErrorToolCallIds((current) => {
      const next = new Set(current);
      if (next.has(requestId)) {
        next.delete(requestId);
      } else {
        next.add(requestId);
      }
      return next;
    });
  }, []);
  const ellipsis = summary.active ? TOOL_CALL_ELLIPSIS_FRAMES[ellipsisFrameIndex] : "";
  const mono: CSSProperties = {
    margin: 0,
    color: "var(--workspace-text-muted)",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: "0.72rem",
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  };

  useEffect(() => {
    if (!summary.active) {
      setEllipsisFrameIndex(0);
      return;
    }
    const intervalId = window.setInterval(() => {
      setEllipsisFrameIndex((current) => (current + 1) % TOOL_CALL_ELLIPSIS_FRAMES.length);
    }, 380);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [summary.active]);

  if (toolCalls.length === 0) {
    return null;
  }
  return (
    <>
      <article
        style={{
          display: "flex",
          width: "100%",
          justifyContent: "flex-start",
          paddingRight: "0.5rem",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "100%",
            display: "flex",
            flexDirection: "column",
            gap: "0.32rem",
            padding: "0.1rem 0.5rem 0.35rem 0",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
              minHeight: "1.15rem",
              color: summary.active ? "var(--workspace-text-soft)" : "var(--workspace-text-muted)",
              fontSize: "0.72rem",
              fontWeight: 650,
            }}
          >
            <span
              aria-hidden
              style={{
                width: "0.42rem",
                height: "0.42rem",
                borderRadius: "999px",
                background: summary.active ? "var(--workspace-accent-cyan)" : "var(--workspace-text-subtle)",
                boxShadow: summary.active ? "0 0 14px rgba(34, 211, 238, 0.42)" : "none",
                flex: "0 0 auto",
              }}
            />
            <span>
              {summary.label}
              {summary.active ? (
                <span style={{ display: "inline-block", minWidth: "1.4rem", textAlign: "left" }}>
                  {ellipsis}
                </span>
              ) : null}
            </span>
            {hasSubagentMap && hasAgentMapCanvas ? (
              <WorkspaceButton
                type="button"
                appearance="chrome"
                data-testid="workspace-agent-map-button"
                onClick={(event) => {
                  openAgentMap(event);
                }}
                style={{
                  marginLeft: "auto",
                  minHeight: "1.45rem",
                  padding: "0.12rem 0.48rem",
                  fontSize: "0.68rem",
                }}
              >
                View on map
              </WorkspaceButton>
            ) : null}
          </div>
          <div
            style={{
              display: "grid",
              gap: "0.28rem",
            }}
          >
            {hasSubagentMap ? (
              <div
                style={{
                  display: "grid",
                  gap: "0.45rem",
                  gridTemplateColumns: `repeat(${CONVERSATION_SUBAGENT_CARD_COLUMNS}, minmax(0, 1fr))`,
                  width: "100%",
                  maxWidth: "100%",
                  marginBottom: "0.25rem",
                }}
              >
                {agentMapGraph.subagents.map((summary) => (
                  <SubagentToolCallPanel key={summary.entity.entityId} summary={summary} />
                ))}
              </div>
            ) : null}
            {toolCalls.map((toolCall) => {
              const Icon = toolCallIcon(toolCall);
              const subagent = subagentToolCallSummary(toolCall);
              const failureText = toolCallFailureText(toolCall);
              const isError = failureText != null;
              const isRunning = toolCall.status === "running";
              const errorDetailsExpanded = isError && expandedErrorToolCallIds.has(toolCall.requestId);
              const errorDetailsId = `workspace-tool-error-${toolCall.requestId}`;
              const detailText = subagent
                ? `${subagent.entity.entityId} · ${subagent.status}`
                : isError ? "Error" : isRunning ? "Running" : "Completed";
              return (
                <div key={toolCall.requestId} style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
                  <WorkspaceButton
                    appearance="custom"
                    type="button"
                    icon={
                      <span
                        aria-hidden
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "1.1rem",
                          height: "1.1rem",
                          color: isError
                            ? "var(--workspace-accent-red)"
                            : isRunning
                              ? "var(--workspace-accent-cyan)"
                              : "var(--workspace-text-subtle)",
                        }}
                      >
                        <Icon size={14} />
                      </span>
                    }
                    aria-label={
                      isError
                        ? `${compactToolCallActionLabel(toolCall)}. ${
                          errorDetailsExpanded ? "Hide" : "Show"
                        } error details.`
                        : `${compactToolCallActionLabel(toolCall)}. Inspect details.`
                    }
                    aria-expanded={isError ? errorDetailsExpanded : undefined}
                    aria-controls={isError && errorDetailsExpanded ? errorDetailsId : undefined}
                    data-selection-ignore="true"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      selectedToolCallOnPointerDownRef.current = true;
                      if (isError) {
                        toggleErrorDetails(toolCall.requestId);
                      } else {
                        setSelectedToolCallId(toolCall.requestId);
                      }
                    }}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      if (selectedToolCallOnPointerDownRef.current) {
                        selectedToolCallOnPointerDownRef.current = false;
                        return;
                      }
                      if (isError) {
                        toggleErrorDetails(toolCall.requestId);
                      } else {
                        setSelectedToolCallId(toolCall.requestId);
                      }
                    }}
                    style={{
                      display: "grid",
                      width: "100%",
                      gridTemplateColumns: "auto minmax(0, 1fr)",
                      border: 0,
                      cursor: "pointer",
                      alignItems: "center",
                      gap: "0.5rem",
                      background: "transparent",
                      padding: "0.05rem 0",
                      color: "var(--workspace-text-muted)",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ minWidth: 0, display: "flex", alignItems: "center", gap: "0.35rem" }}>
                      <span
                        style={{
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          color: isError ? "var(--workspace-accent-red)" : "var(--workspace-text-muted)",
                          fontSize: "0.73rem",
                          fontWeight: 600,
                        }}
                      >
                        {compactToolCallActionLabel(toolCall)}
                      </span>
                      <span
                        style={{
                          minWidth: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          color: isError ? "var(--workspace-accent-red)" : "var(--workspace-text-subtle)",
                          fontSize: "0.66rem",
                        }}
                      >
                        {detailText}
                      </span>
                    </span>
                  </WorkspaceButton>
                  {failureText && errorDetailsExpanded ? (
                    <ConversationInlineErrorNotice id={errorDetailsId} errorText={failureText} />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </article>
      <WorkspaceModalDialog
        open={selectedToolCall != null}
        onClose={() => setSelectedToolCallId(null)}
        title={selectedToolCall ? compactToolCallActionLabel(selectedToolCall) : "Tool call"}
        description={selectedToolCall ? `Full input and output for ${selectedToolCall.name}.` : undefined}
        panelStyle={{
          maxWidth: "min(54rem, calc(100vw - 2rem))",
          maxHeight: "min(42rem, calc(100vh - 2rem))",
          overflow: "hidden",
          gridTemplateRows: "auto auto minmax(0, 1fr)",
        }}
      >
        {selectedToolCall ? (
          <div style={{ display: "grid", gap: "0.75rem", minHeight: 0, overflow: "auto", paddingRight: "0.15rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
              <code
                style={{
                  borderRadius: "0.35rem",
                  background: "var(--workspace-panel-quiet)",
                  border: "1px solid var(--workspace-border-soft)",
                  padding: "0.08rem 0.34rem",
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.7rem",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                }}
              >
                {selectedToolCall.name}
              </code>
              <span style={{ ...conversationMetaStyle, fontSize: "0.68rem" }}>
                {selectedToolCall.status} · {formatTime(selectedToolCall.createdAt)}
              </span>
            </div>
            {subagentToolCallSummary(selectedToolCall) ? (
              <SubagentToolCallPanel summary={subagentToolCallSummary(selectedToolCall)!} />
            ) : null}
            <div style={{ display: "grid", gap: "0.25rem" }}>
              <span style={{ ...conversationMetaStyle, fontSize: "0.62rem" }}>Input</span>
              <pre style={mono}>{formatToolPayloadPreview(selectedToolCall.input) || "-"}</pre>
            </div>
            <div style={{ display: "grid", gap: "0.25rem" }}>
              <span style={{ ...conversationMetaStyle, fontSize: "0.62rem" }}>
                {selectedToolCall.status === "error" ? "Error" : "Output"}
              </span>
              {selectedQueryViewData ? (
                <div
                  style={{
                    border: "1px solid var(--workspace-border-soft)",
                    borderRadius: "0.55rem",
                    background: "var(--workspace-panel-quiet)",
                    padding: "0.55rem",
                  }}
                >
                  <WorkspaceQueryViewDataRenderer value={selectedQueryViewData} dense />
                </div>
              ) : null}
              <pre style={mono}>
                {formatToolPayloadPreview(selectedOutputValue) || "-"}
              </pre>
            </div>
          </div>
        ) : null}
      </WorkspaceModalDialog>
    </>
  );
}

const MemoConversationMessage = memo(ConversationMessage);
const MemoConversationToolCallsBlock = memo(ConversationToolCallsBlock);

function InlineConversationMessageEditor({
  value,
  isSubmitting,
  onChange,
  onSubmit,
  onCancel,
}: {
  value: string;
  isSubmitting: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const submitOnPointerDownRef = useRef(false);
  const cancelOnPointerDownRef = useRef(false);
  return (
    <article
      style={{
        display: "flex",
        width: "100%",
        justifyContent: "flex-end",
      }}
    >
      <div
        style={{
          width: "min(42rem, 85%)",
          display: "grid",
          gap: "0.45rem",
        }}
      >
        <AgentConversationComposer
          value={value}
          mode="human"
          placeholder="Edit message..."
          isSubmitting={isSubmitting}
          isStreaming={false}
          clearOnSubmit={false}
          submitAriaLabel="Resend from this message"
          enableEntityMentions={false}
          enableSlashCommands={false}
          onChange={onChange}
          onSubmit={onSubmit}
        />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
          <WorkspaceButton
            appearance="chrome"
            size="sm"
            type="button"
            disabled={isSubmitting}
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              cancelOnPointerDownRef.current = true;
              onCancel();
            }}
            onClick={(event) => {
              if (cancelOnPointerDownRef.current) {
                cancelOnPointerDownRef.current = false;
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              onCancel();
            }}
            icon={<FiX size={13} aria-hidden />}
          >
            Cancel
          </WorkspaceButton>
          <WorkspaceButton
            appearance="secondaryOutline"
            size="sm"
            type="button"
            disabled={isSubmitting || value.trim() === ""}
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              submitOnPointerDownRef.current = true;
              onSubmit();
            }}
            onClick={(event) => {
              if (submitOnPointerDownRef.current) {
                submitOnPointerDownRef.current = false;
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              onSubmit();
            }}
            icon={<FiRefreshCw size={13} aria-hidden />}
          >
            Resend
          </WorkspaceButton>
        </div>
      </div>
    </article>
  );
}

function ConversationSendFailureNotice({
  message,
  errorText,
  retryLabel = "Retry",
  onRetry,
  onDismiss,
}: {
  message: string;
  errorText: string;
  retryLabel?: string;
  onRetry: () => void;
  onDismiss?: () => void;
}) {
  const retryOnPointerDownRef = useRef(false);
  const dismissOnPointerDownRef = useRef(false);
  return (
    <div
      role="status"
      style={{
        display: "grid",
        gap: "0.55rem",
        border: "1px solid rgba(248, 113, 113, 0.36)",
        borderRadius: "0.65rem",
        background: "color-mix(in oklab, var(--workspace-panel) 82%, rgba(127, 29, 29, 0.45))",
        padding: "0.65rem 0.75rem",
      }}
    >
      <div style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
        <strong style={{ color: "var(--workspace-text)", fontSize: "0.76rem" }}>
          Message was not sent
        </strong>
        <span style={{ color: "var(--workspace-accent-red)", fontSize: "0.7rem" }}>
          {errorText}
        </span>
        <span
          title={message}
          style={{
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: "var(--workspace-text-muted)",
            fontSize: "0.68rem",
          }}
        >
          {message}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
        {onDismiss ? (
          <WorkspaceButton
            appearance="chrome"
            size="sm"
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              dismissOnPointerDownRef.current = true;
              onDismiss();
            }}
            onClick={(event) => {
              if (dismissOnPointerDownRef.current) {
                dismissOnPointerDownRef.current = false;
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              onDismiss();
            }}
            icon={<FiX size={13} aria-hidden />}
          >
            Dismiss
          </WorkspaceButton>
        ) : null}
        <WorkspaceButton
          appearance="secondaryOutline"
          size="sm"
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            retryOnPointerDownRef.current = true;
            onRetry();
          }}
          onClick={(event) => {
            if (retryOnPointerDownRef.current) {
              retryOnPointerDownRef.current = false;
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            onRetry();
          }}
          icon={<FiRefreshCw size={13} aria-hidden />}
        >
          {retryLabel}
        </WorkspaceButton>
      </div>
    </div>
  );
}

function ConversationInlineStatus({
  text,
  tone = "muted",
}: {
  text: string;
  tone?: "muted" | "active" | "error";
}) {
  const color =
    tone === "error"
      ? "var(--workspace-accent-red)"
      : tone === "active"
        ? "var(--workspace-text-soft)"
        : "var(--workspace-text-muted)";
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        alignSelf: "stretch",
        display: "flex",
        justifyContent: "center",
        padding: "0 0.4rem",
      }}
    >
      <span
        style={{
          maxWidth: "min(42rem, 100%)",
          color,
          fontSize: "0.72rem",
          lineHeight: 1.45,
          textAlign: "center",
          overflowWrap: "anywhere",
        }}
      >
        {text}
      </span>
    </div>
  );
}

function SystemPromptDisclosure({
  message,
}: {
  message: WorkspaceAgentSessionMessage;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const toggledOnPointerDownRef = useRef(false);
  const toggleOpen = useCallback(() => {
    setIsOpen((current) => !current);
  }, []);
  return (
    <article
      style={{
        display: "flex",
        width: "100%",
        flexDirection: "column",
        gap: isOpen ? "0.35rem" : 0,
        padding: "0.2rem 0.5rem 0.35rem 0",
      }}
    >
      <WorkspaceButton
        appearance="custom"
        type="button"
        aria-expanded={isOpen}
        data-selection-ignore="true"
        onPointerDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
          toggledOnPointerDownRef.current = true;
          toggleOpen();
        }}
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (toggledOnPointerDownRef.current) {
            toggledOnPointerDownRef.current = false;
            return;
          }
          toggleOpen();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          toggleOpen();
        }}
        style={{
          display: "flex",
          width: "100%",
          minHeight: "2rem",
          border: "1px solid var(--workspace-border)",
          borderRadius: "0.5rem",
          cursor: "pointer",
          alignItems: "center",
          justifyContent: "flex-start",
          gap: "0.45rem",
          background: "var(--workspace-panel, rgba(20, 23, 26, 0.96))",
          padding: "0.35rem 0.55rem",
          color: "var(--workspace-text-muted)",
          fontSize: "0.7rem",
          fontWeight: 500,
          letterSpacing: "0.02em",
          textTransform: "none",
          textAlign: "left",
        }}
      >
        <span style={{ color: "var(--workspace-text-muted)" }}>System</span>
        <span style={{ opacity: 0.55 }} aria-hidden>
          {isOpen ? "▾" : "▸"}
        </span>
        <span>{formatTime(message.createdAt)}</span>
        <span style={{ marginLeft: "auto", color: "var(--workspace-text-muted)" }}>
          {isOpen ? "Hide" : "Show"}
        </span>
      </WorkspaceButton>
      {isOpen ? (
        <pre
          style={{
            maxHeight: "24rem",
            margin: 0,
            overflow: "auto",
            color: "var(--workspace-text-soft)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "0.72rem",
            lineHeight: 1.55,
            padding: "0.7rem 0.75rem",
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.5rem",
            background: "var(--workspace-panel-soft)",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {message.text}
        </pre>
      ) : null}
    </article>
  );
}

function AgentPresetStrip({
  presets,
  selectedPresetId,
  isBusy,
  demoStatusText,
  onSelectPreset,
  onRunQueryShowcase,
  containerStyle,
  stacked,
}: {
  presets: WorkspaceAgentEntryPreset[];
  selectedPresetId: WorkspaceAgentPresetId | null;
  isBusy: boolean;
  demoStatusText: string | null;
  onSelectPreset: (preset: WorkspaceAgentEntryPreset) => void;
  onRunQueryShowcase: () => void | Promise<void>;
  containerStyle?: CSSProperties;
  /** Modal / narrow layout: full-width control column instead of a wrapping toolbar row. */
  stacked?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexShrink: 0,
        flexWrap: stacked ? "nowrap" : "wrap",
        flexDirection: stacked ? "column" : "row",
        alignItems: stacked ? "stretch" : "center",
        gap: "0.5rem",
        borderBottom: "1px solid var(--workspace-border)",
        padding: "0.55rem 1rem",
        ...containerStyle,
      }}
    >
      <span
        style={{
          color: "var(--workspace-text-muted)",
          fontSize: "0.68rem",
          fontWeight: 700,
          textTransform: "uppercase",
        }}
      >
        Start
      </span>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem",
          alignItems: "center",
          ...(stacked ? { width: "100%" } : {}),
        }}
      >
        {presets.map((preset) => {
          const selected = preset.id === selectedPresetId;
          return (
            <WorkspaceButton
              key={preset.id}
              appearance={selected ? "primary" : "secondaryOutline"}
              type="button"
              disabled={isBusy}
              title={`${preset.description} Tools: ${preset.tools.map((tool) => tool.name).join(", ")}`}
              onClick={() => onSelectPreset(preset)}
              style={{
                minWidth: stacked ? undefined : "6.4rem",
                flex: stacked ? "1 1 auto" : undefined,
                borderRadius: "0.5rem",
                padding: "0.38rem 0.55rem",
                fontSize: "0.72rem",
                fontWeight: 700,
              }}
            >
              {preset.label}
            </WorkspaceButton>
          );
        })}
      </div>
      <WorkspaceButton
        appearance="secondaryOutline"
        type="button"
        disabled={isBusy}
        onClick={() => void onRunQueryShowcase()}
        style={{
          marginLeft: stacked ? 0 : "auto",
          alignSelf: stacked ? "stretch" : undefined,
          minWidth: stacked ? undefined : "7rem",
          borderRadius: "0.5rem",
          padding: "0.38rem 0.55rem",
          fontSize: "0.72rem",
          fontWeight: 700,
        }}
      >
        Query demo
      </WorkspaceButton>
      {demoStatusText ? (
        <span
          style={{
            flex: "1 1 12rem",
            minWidth: 0,
            maxWidth: "100%",
            color: "var(--workspace-text-muted)",
            fontSize: "0.68rem",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {demoStatusText}
        </span>
      ) : null}
    </div>
  );
}

const newAgentModalShellStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 4000,
  display: "grid",
  placeItems: "center",
  background: "rgba(0, 0, 0, 0.72)",
  padding: "1rem",
};

const newAgentModalPanelStyle: CSSProperties = {
  ...(workspaceThemeVars as CSSProperties),
  width: "min(36rem, 100%)",
  maxHeight: "min(85vh, 32rem)",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  border: `1px solid ${WORKSPACE_PORTAL_THEME.borderStrong}`,
  borderRadius: "0.5rem",
  background: WORKSPACE_PORTAL_THEME.panelBg,
  boxShadow: "0 28px 80px rgba(0, 0, 0, 0.45)",
  color: WORKSPACE_PORTAL_THEME.text,
  fontFamily: "var(--workspace-ui-font)",
};

function AgentNewAgentModal({
  open,
  onClose,
  presets,
  selectedPresetId,
  isBusy,
  demoStatusText,
  onSelectPreset,
  onRunQueryShowcase,
  onStartBlank,
  showSubagentToolsOption = false,
  title,
}: {
  open: boolean;
  onClose: () => void;
  presets: WorkspaceAgentEntryPreset[];
  selectedPresetId: WorkspaceAgentPresetId | null;
  isBusy: boolean;
  demoStatusText: string | null;
  onSelectPreset: (preset: WorkspaceAgentEntryPreset) => void;
  onRunQueryShowcase: () => void | Promise<void>;
  onStartBlank: (options?: { includeSubagentTools?: boolean }) => void;
  showSubagentToolsOption?: boolean;
  title: string;
}) {
  const [includeSubagentTools, setIncludeSubagentTools] = useState(false);

  useEffect(() => {
    if (open) {
      setIncludeSubagentTools(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      style={newAgentModalShellStyle}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={newAgentModalPanelStyle}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            borderBottom: "1px solid var(--workspace-border)",
            padding: "0.75rem 1rem",
            flexShrink: 0,
          }}
        >
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.95rem" }}>{title}</strong>
          <WorkspaceButton type="button" appearance="chrome" onClick={onClose} aria-label="Close">
            Close
          </WorkspaceButton>
        </header>
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
          <AgentPresetStrip
            presets={presets}
            selectedPresetId={selectedPresetId}
            isBusy={isBusy}
            demoStatusText={demoStatusText}
            onSelectPreset={onSelectPreset}
            onRunQueryShowcase={onRunQueryShowcase}
            stacked
            containerStyle={{
              borderBottom: "none",
              padding: "0.85rem 1rem 0.65rem",
            }}
          />
          <div style={{ padding: "0 1rem 1rem", flexShrink: 0 }}>
            {showSubagentToolsOption ? (
              <label
                style={{
                  display: "grid",
                  gridTemplateColumns: "auto minmax(0, 1fr)",
                  gap: "0.6rem",
                  alignItems: "start",
                  border: "1px solid var(--workspace-border-soft)",
                  borderRadius: "0.5rem",
                  background: "var(--workspace-panel-soft)",
                  color: "var(--workspace-text-soft)",
                  cursor: isBusy ? "not-allowed" : "pointer",
                  marginBottom: "0.75rem",
                  padding: "0.62rem 0.68rem",
                  opacity: isBusy ? 0.62 : 1,
                }}
              >
                <input
                  type="checkbox"
                  checked={includeSubagentTools}
                  disabled={isBusy}
                  onChange={(event) => setIncludeSubagentTools(event.currentTarget.checked)}
                  style={{ marginTop: "0.18rem" }}
                />
                <span style={{ display: "grid", gap: "0.12rem", minWidth: 0 }}>
                  <span style={{ color: "var(--workspace-text)", fontSize: "0.78rem", fontWeight: 700 }}>
                    Subagent tools
                  </span>
                  <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.68rem", lineHeight: 1.35 }}>
                    Enable spawn, start, status, and messaging tools.
                  </span>
                </span>
              </label>
            ) : null}
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              disabled={isBusy}
              onClick={() => {
                onStartBlank({ includeSubagentTools: showSubagentToolsOption && includeSubagentTools });
                onClose();
              }}
              style={{ width: "100%", justifyContent: "center", padding: "0.45rem 0.65rem", fontSize: "0.8rem" }}
            >
              Start blank
            </WorkspaceButton>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Full-width chat column wash behind centered content (`maxWidth` inner stays transparent); theme-aware via workspace CSS vars. */
const AGENT_CHAT_TRANSCRIPT_BACKGROUND =
  "linear-gradient(178deg, rgba(0, 0, 0, 0.26) 0%, rgba(0, 0, 0, 0.08) 42%, rgba(0, 0, 0, 0.24) 100%), linear-gradient(175deg, color-mix(in oklab, var(--workspace-bg) 68%, black) 0%, color-mix(in oklab, var(--workspace-bg-wash) 62%, black) 52%, color-mix(in oklab, var(--workspace-bg) 66%, black) 100%)";

type WorkspaceConversationEntityContext = {
  session: WorkspaceAgentSession | null;
  surface: "agents" | "chats";
  onOpenDetails: () => void;
};

const WORKSPACE_CONVERSATION_ENTITY_CONTEXT_VIEWS: WorkspaceEntityContextView<WorkspaceConversationEntityContext>[] = [
  {
    id: "conversation.launch-provenance",
    entityTypes: ["center.chat"],
    order: 1,
    render: ({ session, onOpenDetails }) => {
      if (isHumanCollaborationSession(session)) {
        return null;
      }
      const trigger = conversationTriggerDisplay(session);
      if (!trigger) {
        return null;
      }
      return (
        <ContentContext>
          <ConversationTriggerChip trigger={trigger} onOpenDetails={onOpenDetails} />
        </ContentContext>
      );
    },
  },
];

function ConversationInlineErrorNotice({ id, errorText }: { id?: string; errorText: string }) {
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      style={{
        alignSelf: "flex-start",
        maxWidth: "100%",
        border: "1px solid rgba(248, 113, 113, 0.32)",
        borderRadius: "0.58rem",
        background: "rgba(127, 29, 29, 0.18)",
        color: "var(--workspace-text-soft)",
        padding: "0.58rem 0.68rem",
        fontSize: "0.75rem",
        fontWeight: 560,
        lineHeight: 1.42,
        overflowWrap: "anywhere",
        boxShadow: "inset 0 0 0 1px rgba(15, 23, 42, 0.18)",
      }}
    >
      {errorText}
    </div>
  );
}

export function WorkspaceAgentConversationPreview({
  session,
  navigate,
  inlineError,
  presentation = "default",
}: {
  session: WorkspaceAgentSession | null;
  navigate: (pathname: string, search?: string) => void;
  inlineError?: string | null;
  presentation?: "default" | "canvas";
}) {
  const { clerkUserId, viewerProfile } = useCenterSession();
  const conversationParticipants = useMemo(
    () => resolveConversationParticipants(session),
    [session],
  );
  const messages = useMemo(
    () => session?.messages.filter((message) => message.role !== "system") ?? [],
    [session?.messages],
  );
  const conversationRenderItems = useMemo(
    () =>
      buildConversationRenderItemsWithSessionEvents({
        messages,
        events: session?.events,
        sessionId: session?.id,
      }),
    [messages, session?.events, session?.id],
  );
  const showAvatars = useMemo(
    () => shouldShowConversationMessageAvatars(messages, conversationParticipants),
    [conversationParticipants, messages],
  );
  const inlineErrorText =
    typeof inlineError === "string" && inlineError.trim()
      ? inlineError.trim()
      : typeof session?.lastError === "string" && session.lastError.trim()
        ? session.lastError.trim()
        : "";
  const previewSurfaceStyle = useMemo<CSSProperties>(
    () =>
      presentation === "canvas"
        ? {
            display: "flex",
            flexDirection: "column",
            gap: "0.78rem",
            padding: "0.72rem",
            minHeight: "100%",
            background: "transparent",
          }
        : {
            display: "flex",
            flexDirection: "column",
            gap: "1.05rem",
            padding: "0.85rem",
            minHeight: "100%",
            background: AGENT_CHAT_TRANSCRIPT_BACKGROUND,
          },
    [presentation],
  );

  if (!session && inlineErrorText) {
    return (
      <div style={previewSurfaceStyle}>
        <ConversationInlineErrorNotice errorText={inlineErrorText} />
      </div>
    );
  }

  if (!session) {
    return (
      <div
        aria-label="Loading conversation"
        aria-live="polite"
        aria-busy="true"
        style={{
          display: "grid",
          placeItems: "center",
          minHeight: "100%",
          width: "100%",
          background:
            presentation === "canvas"
              ? "transparent"
              : AGENT_CHAT_TRANSCRIPT_BACKGROUND,
        }}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          width="20"
          height="20"
          style={{ color: "var(--workspace-accent-cyan)", opacity: 0.86 }}
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="2.4"
          />
          <path
            d="M21 12a9 9 0 0 0-9-9"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2.4"
          >
            <animateTransform
              attributeName="transform"
              dur="0.9s"
              from="0 12 12"
              repeatCount="indefinite"
              to="360 12 12"
              type="rotate"
            />
          </path>
        </svg>
      </div>
    );
  }

  return (
    <div style={previewSurfaceStyle}>
      {conversationRenderItems.length > 0 ? (
        conversationRenderItems.map((item) =>
          item.kind === "message" ? (
            <MemoConversationMessage
              key={item.message.id}
              message={item.message}
              participants={conversationParticipants}
              navigate={navigate}
              showAvatars={showAvatars}
              viewerClerkUserId={clerkUserId}
              viewerDisplayName={viewerProfile?.displayName}
              canEdit={false}
            />
          ) : (
            <MemoConversationToolCallsBlock
              key={item.id}
              toolCalls={item.toolCalls}
              streaming={item.streaming}
            />
          ),
        )
      ) : inlineErrorText ? null : (
        <div style={{ color: "var(--workspace-muted)", fontSize: "0.78rem" }}>
          No messages yet.
        </div>
      )}
      {inlineErrorText ? <ConversationInlineErrorNotice errorText={inlineErrorText} /> : null}
    </div>
  );
}

function AgentConversation({
  session,
  workspaceAgentConfigs,
  selectedPresetId,
  headerActions,
  hideHeader = false,
  pendingUserMessage,
  streamingAssistantText,
  streamingArtifacts,
  streamingToolCalls,
  isStreaming,
  isSubmitting,
  composerValue,
  composerModel,
  composerAttachments,
  composerUploadQueue,
  composerErrorText,
  failedSend,
  onComposerChange,
  onComposerModelChange,
  onComposerSubmit,
  onComposerStop,
  onRetryFailedSend,
  onDismissFailedSend,
  onRetryLastUserMessage,
  onComposerCycleModel,
  onOpenSettings,
  onOpenDetails,
  onComposerAddAttachment,
  onComposerUpdateAttachment,
  onComposerRemoveAttachment,
  onComposerAttachmentFiles,
  onComposerAttachmentFileIds,
  onLatestMessageViewed,
  navigate,
  surface = "agents",
  composerFocusKey,
  focusComposerInsideModal = false,
}: {
  session: WorkspaceAgentSession | null;
  workspaceAgentConfigs: WorkspaceAgentEntryPreset[];
  selectedPresetId: WorkspaceAgentPresetId | null;
  headerActions?: ReactNode;
  hideHeader?: boolean;
  pendingUserMessage: WorkspaceAgentSessionMessage | null;
  streamingAssistantText: string;
  streamingArtifacts: unknown[];
  streamingToolCalls: ConversationToolCall[];
  isStreaming: boolean;
  isSubmitting: boolean;
  composerValue: string;
  composerModel: string;
  composerAttachments: ComposerAttachment[];
  composerUploadQueue: UploadQueueItem[];
  composerErrorText: string | null;
  failedSend: FailedSendState | null;
  onComposerChange: (value: string) => void;
  onComposerModelChange: (value: string) => void;
  onComposerSubmit: (request?: string | AgentComposerSubmitRequest) => void;
  onComposerStop: () => void;
  onRetryFailedSend: () => void;
  onDismissFailedSend: () => void;
  onRetryLastUserMessage: (message: WorkspaceAgentSessionMessage) => void;
  onComposerCycleModel: () => void;
  onOpenSettings: () => void;
  onOpenDetails: () => void;
  onComposerAddAttachment: (attachment: ComposerAttachment) => void;
  onComposerUpdateAttachment: (attachment: ComposerAttachment) => void;
  onComposerRemoveAttachment: (attachmentId: string) => void;
  onComposerAttachmentFiles: (files: File[]) => void;
  onComposerAttachmentFileIds: (fileIds: string[]) => void;
  onLatestMessageViewed?: (snapshot: WorkspaceChatReadSnapshot) => void;
  navigate: (pathname: string, search?: string) => void;
  surface?: "agents" | "chats";
  composerFocusKey?: string | null;
  focusComposerInsideModal?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const splitControls = useWorkspaceColumnSplitControls();
  const { clerkUserId, viewerProfile } = useCenterSession();
  const [branchActionErrorText, setBranchActionErrorText] = useState<string | null>(null);
  const [metaHeld, setMetaHeld] = useState(false);
  const [isPreparingDocumentBranch, setIsPreparingDocumentBranch] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingMessageText, setEditingMessageText] = useState("");
  const systemMessage = session?.messages.find((message) => message.role === "system") ?? null;
  const conversationParticipants = useMemo(
    () => resolveConversationParticipants(session),
    [session],
  );
  const visibleConversationParticipants = useMemo(
    () => conversationParticipantsExcludingViewer(conversationParticipants, clerkUserId),
    [clerkUserId, conversationParticipants],
  );
  const sharedSelectionCardInputs = useMemo(() => collaborationSharedSelectionCardInputs(session), [session]);
  const sharedDocumentIds = useMemo(() => collaborationDocumentIds(session), [session]);
  const requesterClerkUserId = useMemo(() => collaborationRequesterClerkUserId(session), [session]);
  const sharedEntitySummary = useMemo(() => collaborationSharedEntitySummary(session), [session]);
  const audience = useMemo(() => collaborationAudience(session), [session]);
  const isHumanConversation = isHumanCollaborationSession(session);
  const isEmptyHumanConversation = isEmptyHumanCollaborationSession(session);
  const conversationTitle = conversationSessionDisplayTitle(session, "New conversation");
  const retryableSessionUserMessage = useMemo(() => {
    if (!session || isHumanConversation || session.status !== "error" || !session.lastError) {
      return null;
    }
    const lastUserMessage = session.messages
      .slice()
      .reverse()
      .find((message) => message.role === "user" && message.text.trim() !== "");
    return lastUserMessage ?? null;
  }, [isHumanConversation, session]);
  const composerErrorValue = composerErrorText?.trim() ?? "";
  const hasInlineSendFailure =
    !isHumanConversation &&
    (failedSend != null || (retryableSessionUserMessage != null && Boolean(session?.lastError)));
  const composerInlineStatusText =
    hasInlineSendFailure
      ? null
      : composerErrorValue || null;
  const composerInlineStatusTone =
    composerErrorValue !== ""
      ? "error"
      : isStreaming || isSubmitting
        ? "active"
        : "muted";
  const composerContextUsage = useMemo(() => {
    if (!session) {
      return null;
    }
    const usage = extractAgentUsage(session);
    if (!usage) {
      return null;
    }
    return {
      usedTokens: usage.contextUsedTokens,
      totalTokens: usage.contextWindowTokens,
      percent: usage.contextUsedPercent,
    };
  }, [session]);
  const canPrepareDocumentBranches =
    !!session &&
    sharedDocumentIds.length > 0 &&
    !!clerkUserId &&
    requesterClerkUserId !== null &&
    requesterClerkUserId !== clerkUserId &&
    (session.kind === "workspace_request" || audience === "friend" || audience === "everyone");
  const canViewSharedDocuments =
    !!session &&
    !isEmptyHumanConversation &&
    (sharedSelectionCardInputs.length > 0 ||
      sharedDocumentIds.length > 0 ||
      hasContractPreview(session));
  const assistantParticipant = useMemo(
    () => conversationParticipants.find((participant) => participant.kind === "ai"),
    [conversationParticipants],
  );
  const baseConversationMessages = useMemo(() => {
    const base = session?.messages.filter((message) => message.role !== "system") ?? [];
    return (
      pendingUserMessage && !hasEquivalentConversationMessage(base, pendingUserMessage)
        ? [...base, pendingUserMessage]
        : [...base]
    );
  }, [pendingUserMessage, session?.messages]);
  const streamingAssistantVisible = streamingAssistantText.trim() !== "" || streamingArtifacts.length > 0;
  const streamingAssistantMessage = useMemo<WorkspaceAgentSessionMessage | null>(
    () =>
      streamingAssistantVisible
        ? {
            id: "streaming-assistant",
            role: "assistant",
            text: streamingAssistantText,
            createdAt: "streaming",
            participantId: assistantParticipant?.id,
            participantLabel: assistantParticipant?.label,
            participantKind: "ai",
            artifacts: streamingArtifacts,
          }
        : null,
    [assistantParticipant?.id, assistantParticipant?.label, streamingArtifacts, streamingAssistantText, streamingAssistantVisible],
  );
  const streamingToolCallsMessage = useMemo<WorkspaceAgentSessionMessage | null>(
    () =>
      streamingToolCalls.length > 0
        ? {
            id: "streaming-tool-calls",
            role: "assistant",
            text: "",
            createdAt: "streaming",
            participantId: assistantParticipant?.id,
            participantLabel: assistantParticipant?.label,
            participantKind: "ai",
          }
        : null,
    [assistantParticipant?.id, assistantParticipant?.label, streamingToolCalls.length],
  );
  const conversationMessages = useMemo(() => {
    const next = [...baseConversationMessages];
    if (
      streamingAssistantMessage &&
      !hasEquivalentConversationMessage(next, streamingAssistantMessage)
    ) {
      next.push(streamingAssistantMessage);
    }
    if (streamingToolCalls.length > 0) {
      next.push(streamingToolCallsMessage!);
    }
    return next;
  }, [baseConversationMessages, streamingAssistantMessage, streamingToolCalls.length, streamingToolCallsMessage]);
  const avatarConversationMessages = useMemo(() => {
    if (!streamingAssistantVisible && streamingToolCalls.length === 0) {
      return baseConversationMessages;
    }
    const next = [...baseConversationMessages];
    if (streamingAssistantVisible) {
      next.push({
        id: "streaming-assistant-avatar",
        role: "assistant",
        text: "streaming",
        createdAt: "streaming",
        participantId: assistantParticipant?.id,
        participantLabel: assistantParticipant?.label,
        participantKind: "ai",
      });
    }
    if (streamingToolCalls.length > 0) {
      next.push({
        id: "streaming-tool-calls-avatar",
        role: "assistant",
        text: "",
        createdAt: "streaming",
        participantId: assistantParticipant?.id,
        participantLabel: assistantParticipant?.label,
        participantKind: "ai",
      });
    }
    return next;
  }, [
    assistantParticipant?.id,
    assistantParticipant?.label,
    baseConversationMessages,
    streamingAssistantVisible,
    streamingToolCalls.length,
  ]);
  const showConversationAvatars = useMemo(
    () => shouldShowConversationMessageAvatars(avatarConversationMessages, conversationParticipants),
    [avatarConversationMessages, conversationParticipants],
  );
  const agentMapCanvasEntity = useMemo(() => conversationAgentMapCanvasEntity(session), [session]);
  const visualisationQueue = useMemo(
    () => visualisationArtifactsFromConversationMessages(conversationMessages),
    [conversationMessages],
  );
  const visualisationTurnKey = useMemo(() => {
    const lastUserMessage = [...conversationMessages].reverse().find((message) => message.role === "user");
    return `${session?.id ?? "draft"}:${lastUserMessage?.id ?? "no-user"}`;
  }, [conversationMessages, session?.id]);
  const latestReadSnapshot = useMemo(
    () => (session ? workspaceChatReadSnapshot(session) : null),
    [session],
  );
  const [answeredVisualisationIds, setAnsweredVisualisationIds] = useState<Set<string>>(() => new Set());
  const [pendingVisualisationAnswersMessage, setPendingVisualisationAnswersMessage] = useState<string | null>(null);

  useEffect(() => {
    setAnsweredVisualisationIds(new Set());
    setPendingVisualisationAnswersMessage(null);
  }, [visualisationTurnKey]);

  useEffect(() => {
    setEditingMessageId(null);
    setEditingMessageText("");
  }, [session?.id]);

  useEffect(() => {
    if (!isStreaming && !isSubmitting) {
      return;
    }
    setEditingMessageId(null);
    setEditingMessageText("");
  }, [isStreaming, isSubmitting]);

  useEffect(() => {
    if (!pendingVisualisationAnswersMessage || isStreaming || isSubmitting) {
      return;
    }
    const message = pendingVisualisationAnswersMessage;
    setPendingVisualisationAnswersMessage(null);
    onComposerSubmit(message);
  }, [isStreaming, isSubmitting, onComposerSubmit, pendingVisualisationAnswersMessage]);

  const handleVisualisationAnswered = useCallback((artifactId: string) => {
    setAnsweredVisualisationIds((current) => {
      if (current.has(artifactId)) {
        return current;
      }
      const next = new Set(current);
      next.add(artifactId);
      return next;
    });
  }, []);

  const handleVisualisationAnswersComplete = useCallback(
    (answers: WorkspaceVisualisationAnsweredQuestion[]) => {
      const message = formatVisualisationAnswersMessage(answers);
      if (isStreaming || isSubmitting) {
        setPendingVisualisationAnswersMessage(message);
        return;
      }
      onComposerSubmit(message);
    },
    [isStreaming, isSubmitting, onComposerSubmit],
  );

  const handleStartEditingMessage = useCallback((message: WorkspaceAgentSessionMessage) => {
    setEditingMessageId(message.id);
    setEditingMessageText(conversationMessageDisplayText(message));
  }, []);

  const handleCancelEditingMessage = useCallback(() => {
    setEditingMessageId(null);
    setEditingMessageText("");
  }, []);

  const handleSubmitEditingMessage = useCallback(() => {
    const messageId = editingMessageId;
    const messageText = editingMessageText.trim();
    if (!messageId || messageText === "" || isStreaming || isSubmitting) {
      return;
    }
    setEditingMessageId(null);
    setEditingMessageText("");
    onComposerSubmit({
      messageOverride: messageText,
      editFromMessageId: messageId,
    });
  }, [editingMessageId, editingMessageText, isStreaming, isSubmitting, onComposerSubmit]);

  const baseConversationRenderItems = useMemo(
    () =>
      buildConversationRenderItemsWithSessionEvents({
        messages: baseConversationMessages,
        events: session?.events,
        sessionId: session?.id,
      }),
    [baseConversationMessages, session?.events, session?.id],
  );
  const conversationRenderItems = useMemo(() => {
    let items = baseConversationRenderItems;
    if (
      streamingAssistantMessage &&
      !hasEquivalentConversationMessage(baseConversationMessages, streamingAssistantMessage)
    ) {
      items = [...items, { kind: "message", message: streamingAssistantMessage }];
    }
    if (streamingToolCallsMessage) {
      items = [...items, { kind: "message", message: streamingToolCallsMessage }];
    }
    if (streamingToolCalls.length === 0) {
      return items;
    }
    const streamingIndex = items.findIndex(
      (item) => item.kind === "message" && item.message.id === "streaming-tool-calls",
    );
    const streamingItem: ConversationRenderItem = {
      kind: "toolCalls",
      id: "streaming-tool-calls",
      toolCalls: streamingToolCalls,
      streaming: isStreaming,
    };
    if (streamingIndex === -1) {
      return [...items, streamingItem];
    }
    return [
      ...items.slice(0, streamingIndex),
      streamingItem,
      ...items.slice(streamingIndex + 1),
    ];
  }, [
    baseConversationMessages,
    baseConversationRenderItems,
    isStreaming,
    streamingAssistantMessage,
    streamingToolCalls,
    streamingToolCallsMessage,
  ]);

  const markLatestMessageViewedIfAtBottom = useCallback(() => {
    if (surface !== "chats" || !latestReadSnapshot) {
      return;
    }
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    const distanceFromBottom = node.scrollHeight - node.clientHeight - node.scrollTop;
    if (distanceFromBottom <= 40) {
      onLatestMessageViewed?.(latestReadSnapshot);
    }
  }, [latestReadSnapshot, onLatestMessageViewed, surface]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    node.scrollTop = node.scrollHeight;
    const frame = window.requestAnimationFrame(markLatestMessageViewedIfAtBottom);
    return () => window.cancelAnimationFrame(frame);
  }, [
    conversationMessages.length,
    markLatestMessageViewedIfAtBottom,
    streamingArtifacts.length,
    streamingAssistantText,
    streamingToolCalls.length,
  ]);

  useEffect(() => subscribeWorkspaceMetaHeld(setMetaHeld), []);

  const handleOpenDetails = useCallback(() => {
    onOpenDetails();
    splitControls?.expandRight();
  }, [onOpenDetails, splitControls]);

  async function openDocumentBranch() {
    if (!session) {
      return;
    }
    setBranchActionErrorText(null);
    setIsPreparingDocumentBranch(true);
    try {
      const result = (await runAction({
        action: "center.workspace.collaboration.prepareDocumentBranches",
        opts: {
          sessionId: session.id,
        },
      })) as {
        documentBranches?: PreparedDocumentBranchLink[];
      };
      const preparedBranches = result.documentBranches ?? [];
      rememberPreparedDocumentBranches(preparedBranches);
      const firstBranch = preparedBranches[0];
      if (!firstBranch?.documentId || !firstBranch.branchId) {
        throw new Error("No safe copy was prepared for this request.");
      }
      navigate(
        buildWorkspaceDocumentsPath(firstBranch.documentId),
        replaceWorkspaceDocumentsBranchSearch(window.location.search, firstBranch.branchId),
      );
    } catch (error) {
      setBranchActionErrorText(error instanceof Error ? error.message : String(error));
    } finally {
      setIsPreparingDocumentBranch(false);
    }
  }

  return (
    <DocumentView isActive style={{ height: "100%" }}>
      <ContentView>
        {!hideHeader ? (
          <WorkspaceColumnHeader
            title={conversationTitle}
            splitColumnSide="left"
            leading={
              surface === "chats" ? (
                <LuMessageSquare size={17} aria-hidden />
              ) : (
                <LuBot size={17} aria-hidden />
              )
            }
            actions={
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexShrink: 0, minWidth: 0 }}>
              {surface === "chats" && visibleConversationParticipants.length > 0 ? (
                <ChatParticipantsHeaderButton
                  participants={visibleConversationParticipants}
                  onClick={handleOpenDetails}
                />
              ) : null}
              {surface !== "chats" ? (
                <span style={{ ...mutedStyle, whiteSpace: "nowrap" }}>
                  {isStreaming ? "running" : (session?.status ?? "ready")}
                </span>
              ) : null}
              {headerActions}
              </div>
            }
          />
        ) : null}
        <WorkspaceEntityContextRows
          entityType="center.chat"
          context={{
            session,
            surface,
            onOpenDetails: handleOpenDetails,
          }}
          views={WORKSPACE_CONVERSATION_ENTITY_CONTEXT_VIEWS}
        />
        <ContentInnerContent
          style={{
            padding: 0,
            // Allow slash menu (above composer) to paint over the message list; `overflow: hidden` clips it.
            overflow: "visible",
          }}
        >
          <div
            style={{
              flex: 1,
              minHeight: 0,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              background: AGENT_CHAT_TRANSCRIPT_BACKGROUND,
            }}
          >
              <div
                style={{
                  width: "100%",
                  maxWidth: `${WORKSPACE_AGENT_CHAT_CONTENT_MAX_WIDTH_PX}px`,
                  flex: 1,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  boxSizing: "border-box",
                  position: "relative",
                }}
              >
                {metaHeld && systemMessage ? (
                  <div
                    style={{
                      position: "absolute",
                      top: "0.75rem",
                      left: "var(--workspace-column-content-x-inset)",
                      right: "var(--workspace-column-content-x-inset)",
                      zIndex: 10,
                      pointerEvents: "auto",
                      background:
                        "linear-gradient(180deg, var(--workspace-bg) 0%, var(--workspace-bg) 86%, transparent 100%)",
                      padding: "0 0 0.5rem",
                    }}
                  >
                    <SystemPromptDisclosure message={systemMessage} />
                  </div>
                ) : null}
                <div
                  ref={scrollRef}
                  onScroll={markLatestMessageViewedIfAtBottom}
                  style={{
                    flex: 1,
                    minHeight: 0,
                  overflowY: "auto",
                  padding:
                    "1rem var(--workspace-column-content-x-inset) 1.15rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    flexDirection: "column",
                    gap: "2.65rem",
                    padding: "0.25rem 0 0",
                    minHeight: "100%",
                  }}
                >
              {canViewSharedDocuments || canPrepareDocumentBranches ? (
                <WorkspaceChatEvent
                  title="Shared for this request"
                  detail={
                    <>
                      {sharedEntitySummary ?? "These items have been attached for this request."}
                      {canPrepareDocumentBranches
                        ? ", then open a safe copy before you make changes and send them back."
                        : "."}
                    </>
                  }
                >
                  {branchActionErrorText ? (
                    <span style={{ color: "var(--workspace-accent-red)", fontSize: "0.76rem" }}>
                      {branchActionErrorText}
                    </span>
                  ) : null}
                  <div style={{ display: "grid", gap: "0.7rem", minWidth: 0 }}>
                    <SharedRequestEntityCards
                      items={sharedSelectionCardInputs}
                      navigate={(pathname, search) => navigate(pathname, search)}
                    />
                    {sharedSelectionCardInputs.length === 0 && (sharedDocumentIds.length > 0 || hasContractPreview(session)) ? (
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <WorkspaceButton
                          type="button"
                          appearance="chrome"
                          onClick={() =>
                            navigate(
                              buildWorkspaceDocumentsPath(),
                              session
                                ? replaceWorkspaceContractSessionSearch(window.location.search, session.id)
                                : "",
                            )
                          }
                        >
                          Open shared docs
                        </WorkspaceButton>
                      </div>
                    ) : null}
                    {canPrepareDocumentBranches ? (
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <WorkspaceButton
                          type="button"
                          appearance="chrome"
                          disabled={isPreparingDocumentBranch}
                          onClick={() => void openDocumentBranch()}
                        >
                          {sharedDocumentIds.length === 1 ? "Open safe copy" : `Open ${sharedDocumentIds.length} safe copies`}
                        </WorkspaceButton>
                      </div>
                    ) : null}
                  </div>
                </WorkspaceChatEvent>
              ) : null}
              {conversationRenderItems.length ? (
                conversationRenderItems.map((item) =>
                  item.kind === "message" ? (
                    item.message.id === editingMessageId ? (
                      <InlineConversationMessageEditor
                        key={item.message.id}
                        value={editingMessageText}
                        isSubmitting={isSubmitting}
                        onChange={setEditingMessageText}
                        onSubmit={handleSubmitEditingMessage}
                        onCancel={handleCancelEditingMessage}
                      />
                    ) : (
                      <MemoConversationMessage
                        key={item.message.id}
                        message={item.message}
                        participants={conversationParticipants}
                        navigate={navigate}
                        showAvatars={showConversationAvatars}
                        viewerClerkUserId={clerkUserId}
                        viewerDisplayName={viewerProfile?.displayName}
                        canEdit={
                          !isHumanConversation &&
                          !isStreaming &&
                          !isSubmitting &&
                          item.message.role === "user" &&
                          !item.message.id.startsWith("pending-user-") &&
                          item.message.createdAt !== "streaming"
                        }
                        onEdit={handleStartEditingMessage}
                      />
                    )
                  ) : (
                    <MemoConversationToolCallsBlock
                      key={item.id}
                      toolCalls={item.toolCalls}
                      streaming={item.streaming}
                      agentMapCanvasEntity={agentMapCanvasEntity}
                      navigate={navigate}
                    />
                  ),
                )
              ) : null}
              {!isHumanConversation && isStreaming && !streamingAssistantVisible ? (
                <ConversationThinkingIndicator />
              ) : null}
              {!isHumanConversation && failedSend ? (
                <ConversationSendFailureNotice
                  message={failedSend.message}
                  errorText={failedSend.errorText}
                  onRetry={onRetryFailedSend}
                  onDismiss={onDismissFailedSend}
                />
              ) : !isHumanConversation && retryableSessionUserMessage && session?.lastError ? (
                <ConversationSendFailureNotice
                  message={conversationMessageDisplayText(retryableSessionUserMessage)}
                  errorText={session.lastError}
                  retryLabel="Retry turn"
                  onRetry={() => onRetryLastUserMessage(retryableSessionUserMessage)}
                />
              ) : composerInlineStatusText ? (
                <ConversationInlineStatus
                  text={composerInlineStatusText}
                  tone={composerInlineStatusTone}
                />
              ) : null}
                </div>
              </div>
              <div
                style={{
                  flexShrink: 0,
                  padding:
                    "0.85rem var(--workspace-column-content-x-inset) 1.1rem",
                }}
              >
                <div style={{ width: "100%", position: "relative", overflow: "visible" }}>
              {!isHumanConversation ? (
                <WorkspaceVisualisationQuestionQueue
                  key={visualisationTurnKey}
                  artifacts={visualisationQueue}
                  answeredIds={answeredVisualisationIds}
                  canComplete={!isStreaming && !isSubmitting}
                  onAnswered={handleVisualisationAnswered}
                  onComplete={handleVisualisationAnswersComplete}
                />
              ) : null}
              <AgentConversationComposer
                value={composerValue}
                model={composerModel}
                contextUsage={composerContextUsage}
                attachments={composerAttachments}
                uploadQueue={composerUploadQueue}
                mode={isHumanConversation ? "human" : "assistant"}
                placeholder={
                  isHumanConversation
                    ? "Reply to the people in this thread..."
                    : surface === "chats"
                      ? "Message this chat..."
                      : "Message this agent..."
                }
                isStreaming={isStreaming}
                isSubmitting={isSubmitting}
                isUploadingAttachments={composerUploadQueue.some((item) => item.status === "uploading")}
                errorText={composerErrorText}
                onChange={onComposerChange}
                onModelChange={onComposerModelChange}
                onSubmit={onComposerSubmit}
                onStop={onComposerStop}
                onCycleModel={onComposerCycleModel}
                onOpenSettings={onOpenSettings}
                settingsLabel={surface === "chats" ? "Chat settings" : "Agent settings"}
                onAddAttachment={onComposerAddAttachment}
                onUpdateAttachment={onComposerUpdateAttachment}
                onRemoveAttachment={onComposerRemoveAttachment}
                onAttachmentFiles={onComposerAttachmentFiles}
                onAttachmentFileIds={onComposerAttachmentFileIds}
                composerFocusKey={composerFocusKey}
                focusInsideModal={focusComposerInsideModal}
              />
              {!isHumanConversation ? (
                <p
                  style={{
                    margin: "0.65rem 0 0",
                    color: "var(--workspace-text-muted)",
                    fontSize: "0.68rem",
                    textAlign: "center",
                  }}
                >
                  AI can make mistakes. Check important info.
                </p>
              ) : null}
                </div>
              </div>
            </div>
          </div>
        </ContentInnerContent>
      </ContentView>
    </DocumentView>
  );
}

const agentInspectorPreClass =
  "m-0 max-h-32 overflow-auto whitespace-pre-wrap break-words font-mono text-[0.62rem] leading-snug text-[var(--workspace-text-soft)]";

const agentInspectorLabelClass = "!text-[0.58rem] !tracking-[0.09em]";

function CollapseAgentSidebarButton() {
  const controls = useWorkspaceColumnSplitControls();
  if (controls == null) return null;
  return (
    <WorkspaceButton
      type="button"
      appearance="secondaryOutline"
      size="sm"
      aria-label="Collapse details column"
      title="Collapse details"
      onClick={controls.collapseRight}
    >
      <FiChevronRight size={14} />
    </WorkspaceButton>
  );
}

function AgentSidebarHeader({
  title = "Details",
  onBack,
  leadingIcon,
  showCollapseAction = true,
}: {
  title?: string;
  onBack?: () => void;
  leadingIcon?: ReactNode;
  showCollapseAction?: boolean;
}) {
  const showLeadingRow = leadingIcon != null || onBack != null;
  return (
    <WorkspaceColumnHeader
      title={title}
      splitColumnSide="right"
      leading={
        showLeadingRow ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.45rem",
              flexShrink: 0,
            }}
          >
            {leadingIcon}
            {onBack ? (
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                onClick={onBack}
                aria-label="Back to agent details"
              >
                Details
              </WorkspaceButton>
            ) : null}
          </span>
        ) : null
      }
      actions={showCollapseAction ? <CollapseAgentSidebarButton /> : null}
    />
  );
}

function AgentUsageMetricRow({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2 py-0.5 text-[0.62rem] leading-snug">
      <span className="shrink-0 text-[var(--workspace-text-muted)]">{label}</span>
      <span
        className={
          muted
            ? "min-w-0 break-words text-right tabular-nums text-[var(--workspace-text-muted)]"
            : "min-w-0 break-words text-right tabular-nums font-semibold text-[var(--workspace-text)]"
        }
      >
        {value}
      </span>
    </div>
  );
}

function AgentUsagePanel({ session }: { session: WorkspaceAgentSession }) {
  const usage = extractAgentUsage(session);
  const newInputTokens = usage
    ? Math.max(usage.promptTokens - usage.cachedPromptTokens, 0)
    : 0;
  const showSessionTotal =
    usage?.cumulativeSessionCostUsd != null &&
    Math.abs(usage.cumulativeSessionCostUsd - usage.estimatedCostUsd) > 0.000001;
  return (
    <WorkspaceInspectorSection className="!pt-2 first:!pt-0">
      <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Usage</WorkspaceInspectorLabel>
      <WorkspaceInspectorSectionContent className="!mt-1">
        {usage ? (
          <div className="grid gap-1">
            <div className="flex min-w-0 items-baseline justify-between gap-2 border-b border-[var(--workspace-border)] pb-1">
              <span className="text-[0.62rem] text-[var(--workspace-text-muted)]">Estimated</span>
              <span className="min-w-0 break-words text-right text-[0.78rem] font-bold tabular-nums text-[var(--workspace-text)]">
                {formatUsd(usage.estimatedCostUsd)}
              </span>
            </div>
            {showSessionTotal ? (
              <AgentUsageMetricRow
                label="Session total"
                value={formatUsd(usage.cumulativeSessionCostUsd ?? 0)}
              />
            ) : null}
            <AgentUsageMetricRow label="Model" value={agentModelLabel(usage.model)} muted />
            {usage.provider ? (
              <AgentUsageMetricRow label="Provider" value={usage.provider} muted />
            ) : null}
            <AgentUsageMetricRow label="Total tokens" value={formatInteger(usage.totalTokens)} />
            <AgentUsageMetricRow label="New input" value={formatInteger(newInputTokens)} />
            <AgentUsageMetricRow label="Cached input" value={formatInteger(usage.cachedPromptTokens)} />
            <AgentUsageMetricRow label="Output" value={formatInteger(usage.completionTokens)} />
            <AgentUsageMetricRow label="Tool calls" value={formatInteger(usage.toolCallCount)} />
            <AgentUsageMetricRow label="Provider calls" value={formatInteger(usage.providerCallCount)} />
            {usage.cacheHit != null ? (
              <AgentUsageMetricRow label="Cache" value={usage.cacheHit ? "Hit" : "Miss"} muted />
            ) : null}
            {usage.contextUsedTokens != null && usage.contextWindowTokens != null ? (
              <AgentUsageMetricRow
                label="Context"
                value={`${formatInteger(usage.contextUsedTokens)} / ${formatInteger(usage.contextWindowTokens)}`}
                muted
              />
            ) : null}
            {usage.contextUsedPercent != null ? (
              <AgentUsageMetricRow
                label="Context used"
                value={formatPercent(usage.contextUsedPercent)}
                muted
              />
            ) : null}
          </div>
        ) : (
          <span className="text-[0.62rem] leading-snug text-[var(--workspace-text-muted)]">
            Usage appears after a completed assistant response.
          </span>
        )}
      </WorkspaceInspectorSectionContent>
    </WorkspaceInspectorSection>
  );
}

function chatAudienceLabel(audience: "ai" | "friend" | "everyone" | null): string | null {
  if (audience === "friend") {
    return "Friends only";
  }
  if (audience === "everyone") {
    return "Anyone here";
  }
  if (audience === "ai") {
    return "Helper";
  }
  return null;
}

function launchModeLabel(mode: WorkspaceAgentLaunchMode, transient?: boolean): string {
  if (transient || mode === "helper") {
    return "Helper";
  }
  if (mode === "automation") {
    return "Automation";
  }
  if (mode === "request") {
    return "Request";
  }
  return "Manual";
}

type ConversationTriggerDisplay = {
  label: string;
  title: string;
  rows: Array<{ label: string; value: ReactNode }>;
};

const GENERIC_LAUNCH_LABELS = new Set([
  "ai helper chat",
  "ai helper conversation for the selected workspace context.",
  "conversation",
  "general workspace assistant conversation.",
  "manual",
  "new chat modal",
  "query helper",
  "query run",
  "search helper",
  "workspace assistant",
  "workspace assistant conversation.",
  "workspace api assistant",
  "workspace web search",
  "widget helper",
  "widget view props",
  "untitled",
  "untitled schedule",
]);

function normalizedLaunchText(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? "";
}

function meaningfulLaunchText(value: string | null | undefined): string | null {
  const trimmed = value
    ?.trim()
    .replace(/^.*untitled schedule:\s*/i, "")
    .replace(/^.*\buntitled schedule:\s*/i, "")
    .replace(/^(?:schedule:\s*)?untitled schedule:\s*/i, "")
    .replace(/^schedule:\s*/i, "")
    .replace(/^untitled schedule:\s*/i, "")
    .trim();
  if (!trimmed || GENERIC_LAUNCH_LABELS.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

function compactSessionTitle(session: WorkspaceAgentSession): string {
  return conversationSessionDisplayTitle(session, "Conversation")
    .replace(/^schedule:\s*/i, "")
    .replace(/\s+query run$/i, "")
    .replace(/\s+props$/i, "")
    .trim();
}

function sourceKindLabel(source: string, kind: string): string | null {
  if (source === "workspace-request" || kind === "workspace_request") {
    return "Request";
  }
  if (source === "workspace-query" || kind === "query_run") {
    return "Query";
  }
  if (
    source === "workspace-widget-view" ||
    source.startsWith("workspace-widget-") ||
    source.startsWith("workspace-dashboard-") ||
    kind.startsWith("widget_")
  ) {
    return "Widget";
  }
  if (source === "workspace.agents.preset" || kind === "workspace_agent_preset") {
    return "Template";
  }
  if (source === "document-slash-search") {
    return "Document search";
  }
  if (source === "workspace-search-panel" || kind === "web_search") {
    return "Search";
  }
  if (source === "schedule") {
    return "Schedule";
  }
  return null;
}

function conversationTriggerDisplay(
  session: WorkspaceAgentSession | null | undefined,
): ConversationTriggerDisplay | null {
  if (!session) {
    return null;
  }
  const launch = sessionLaunchProvenance(session);
  const source = launch?.source ?? session.trigger.source;
  const kindLabel = sourceKindLabel(source, session.kind);
  const title = compactSessionTitle(session);
  const prefersSessionTitle =
    kindLabel === "Request" ||
    kindLabel === "Query" ||
    kindLabel === "Widget" ||
    kindLabel === "Document search" ||
    kindLabel === "Search" ||
    kindLabel === "Schedule";
  const specificLabel =
    (prefersSessionTitle ? meaningfulLaunchText(title) : null) ??
    meaningfulLaunchText(session.trigger.label) ??
    meaningfulLaunchText(launch?.label);
  const label = kindLabel
    ? specificLabel
      ? [kindLabel, normalizedLaunchText(specificLabel) !== normalizedLaunchText(kindLabel) ? specificLabel : null]
          .filter(Boolean)
          .join(": ")
      : null
    : specificLabel;

  if (!label) {
    return null;
  }

  const rows: Array<{ label: string; value: ReactNode }> = [];
  if (launch) {
    const modeLabel = launchModeLabel(launch.mode, launch.transient);
    if (launch.mode !== "manual" || launch.transient === true) {
      rows.push({ label: "Type", value: modeLabel });
    }
    const origin = meaningfulLaunchText(launch.launchedFrom);
    if (origin && normalizedLaunchText(origin) !== normalizedLaunchText(label)) {
      rows.push({ label: "Opened from", value: origin });
    }
    const purpose = meaningfulLaunchText(launch.purpose);
    if (purpose) {
      rows.push({ label: "Purpose", value: purpose });
    }
    if (launch.templateId) {
      rows.push({ label: "Template", value: launch.templateId });
    }
    if (launch.detail) {
      rows.push({ label: "Notes", value: launch.detail });
    }
  }
  if (session.trigger.entityType && session.trigger.entityId && session.trigger.entityId !== session.id) {
    rows.push({
      label: "Entity",
      value: `${session.trigger.entityType} / ${session.trigger.entityId}`,
    });
  }

  return {
    label,
    title: rows.length > 0
      ? rows.map((row) => `${row.label}: ${String(row.value)}`).join("\n")
      : label,
    rows,
  };
}

function ConversationTriggerChip({
  trigger,
  onOpenDetails,
}: {
  trigger: ConversationTriggerDisplay;
  onOpenDetails: () => void;
}) {
  return (
    <button
      type="button"
      title={trigger.title}
      onClick={onOpenDetails}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.32rem",
        minHeight: "1.75rem",
        maxWidth: "min(100%, 28rem)",
        padding: "0.22rem 0.55rem",
        border: "1px solid var(--workspace-border)",
        borderRadius: "999px",
        background: "var(--workspace-panel-quiet)",
        color: "var(--workspace-text-soft)",
        fontSize: "0.76rem",
        cursor: "pointer",
      }}
    >
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {trigger.label}
      </span>
      <FiInfo size={12} aria-hidden style={{ flexShrink: 0, color: "var(--workspace-text-muted)" }} />
    </button>
  );
}

function conversationListMetaText(input: {
  trigger: ConversationTriggerDisplay | null;
  title: string;
  fallback: string;
}): string {
  if (!input.trigger) {
    return input.fallback;
  }
  const triggerLabel = normalizedLaunchText(input.trigger.label);
  const title = normalizedLaunchText(input.title);
  if (triggerLabel.startsWith("schedule:") && title && triggerLabel.includes(title)) {
    return input.fallback;
  }
  return `${input.trigger.label} · ${input.fallback}`;
}

function sessionLaunchProvenance(
  session: WorkspaceAgentSession | null | undefined,
): WorkspaceAgentLaunchProvenanceRecord | null {
  return session ? inferWorkspaceAgentLaunchProvenance(session) : null;
}

function normalizeConnectedEntity(entity: {
  entityType?: string;
  entityId?: string;
  revisionId?: string;
}): { entityType: string; entityId: string; revisionId?: string } | null {
  const entityType = entity.entityType?.trim();
  const entityId = entity.entityId?.trim();
  const revisionId = entity.revisionId?.trim();
  if (!entityType || !entityId) {
    return null;
  }
  return {
    entityType,
    entityId,
    ...(revisionId ? { revisionId } : {}),
  };
}

function conversationConnectedEntities(
  session: WorkspaceAgentSession | null | undefined,
): Array<{ entityType: string; entityId: string; revisionId?: string }> {
  const seen = new Set<string>();
  const out: Array<{ entityType: string; entityId: string; revisionId?: string }> = [];
  for (const raw of [...(session?.connectedEntities ?? []), ...(session?.related ?? [])]) {
    const entity = normalizeConnectedEntity(raw);
    if (
      !entity ||
      (entity.entityType === "center.chat" && entity.entityId === session?.id) ||
      (entity.entityType === "center.chat" && entity.entityId === session?.id) ||
      entity.entityId.startsWith("call_")
    ) {
      continue;
    }
    const key = `${entity.entityType}:${entity.entityId}:${entity.revisionId ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(entity);
  }
  return out;
}

function conversationAgentMapCanvasEntity(
  session: WorkspaceAgentSession | null | undefined,
): { entityType: string; entityId: string; revisionId?: string } | null {
  return (
    conversationConnectedEntities(session).find(
      (entity) => entity.entityType === "center.canvas" && /agent|subagent|map/i.test(entity.entityId),
    ) ??
    conversationConnectedEntities(session).find((entity) => entity.entityType === "center.canvas") ??
    null
  );
}

function ChatMetadataRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2 py-0.5 text-[0.68rem] leading-snug">
      <span className="shrink-0 text-[var(--workspace-text-muted)]">{label}</span>
      <span className="min-w-0 break-words text-right text-[var(--workspace-text)]">{value}</span>
    </div>
  );
}

function ConnectedEntityRows({
  entities,
  navigate,
}: {
  entities: Array<{ entityType: string; entityId: string; revisionId?: string }>;
  navigate: (pathname: string, search?: string) => void;
}) {
  const onNavigate = (nextPath: string) => navigate(nextPath);
  const [resolvedCards, setResolvedCards] = useState<SharedRequestEntityCard[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const entityKey = useMemo(
    () => entities.map((entity) => `${entity.entityType}:${entity.entityId}:${entity.revisionId ?? ""}`).join("|"),
    [entities],
  );
  useEffect(() => {
    let cancelled = false;
    if (entities.length === 0) {
      setResolvedCards([]);
      return () => {
        cancelled = true;
      };
    }
    setResolvedCards(null);
    setExpanded(false);
    void renderSharedRequestEntityCards(entities)
      .then((cards) => {
        if (!cancelled) {
          setResolvedCards(cards);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedCards([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [entities, entityKey]);
  if (entities.length === 0) {
    return (
      <span className="text-[0.62rem] text-[var(--workspace-text-muted)]">
        No connected entities yet.
      </span>
    );
  }
  const cards = entities.map((entity, index) => {
    const resolved = resolvedCards?.[index];
    return {
      entity: resolved?.entity ?? entity,
      rendererId: resolved?.rendererId ?? rendererIdForSharedSelectionEntity(entity.entityType),
      title: resolved?.title ?? entity.entityId,
      subtitle: resolved?.subtitle ?? entity.entityType,
      body: resolved?.body,
      status: resolved?.status ?? (entity.entityType === "center.chat" ? "chat" : undefined),
      path: resolved?.path ?? buildWorkspaceEntityPath(resolved?.entity ?? entity) ?? undefined,
      data: resolved?.data ?? {
        chatStatus: entity.entityType === "center.chat" ? "chat" : undefined,
      },
    };
  });
  const visibleLimit = 6;
  const columnCount = 3;
  const rowHeight = "4.35rem";
  const gridGap = "0.5rem";
  const collapsedRows = Math.ceil(Math.min(cards.length, visibleLimit) / columnCount);
  const collapsedMaxHeight = `calc(${rowHeight} * ${collapsedRows} + ${gridGap} * ${Math.max(0, collapsedRows - 1)})`;
  const canToggle = cards.length > visibleLimit;
  return (
    <div className="grid min-w-0 gap-[0.4rem] pb-px" data-testid="workspace-chat-connected-entities">
      <div
        style={{
          overflow: expanded ? "visible" : "hidden",
          maxHeight: expanded ? undefined : collapsedMaxHeight,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gridAutoRows: rowHeight,
            gap: gridGap,
            minWidth: 0,
            width: "100%",
          }}
        >
          {cards.map((card) => {
            return (
              <div
                key={`${card.entity.entityType}:${card.entity.entityId}:${card.entity.revisionId ?? ""}`}
                className="min-w-0 overflow-visible"
              >
                <WorkspaceEntityCardWidget
                  entity={card.entity}
                  rendererId={card.rendererId}
                  title={card.title}
                  subtitle={card.subtitle}
                  body={card.body}
                  status={card.status}
                  path={card.path}
                  data={card.data}
                  onNavigate={onNavigate}
                />
              </div>
            );
          })}
        </div>
      </div>
      {canToggle ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? "Collapse connected items" : "Expand connected items"}
          title={expanded ? "Collapse connected items" : "Expand connected items"}
          onClick={() => setExpanded((value) => !value)}
          style={{
            justifySelf: "center",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.8rem",
            height: "1.25rem",
            border: "1px solid rgba(148, 163, 184, 0.22)",
            borderRadius: "999px",
            color: "var(--workspace-text-muted)",
            background: "rgba(15, 23, 42, 0.34)",
            cursor: "pointer",
          }}
        >
          {expanded ? <FiChevronUp size={14} aria-hidden /> : <FiChevronDown size={14} aria-hidden />}
        </button>
      ) : null}
    </div>
  );
}

const agentSidebarPanelClassName = "flex h-full min-h-0 flex-col overflow-hidden";
const agentSidebarPanelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 0,
  background: "transparent",
};

function ChatMetadataPanel({
  session,
  navigate,
}: {
  session: WorkspaceAgentSession;
  nextMessageTools: WorkspaceAgentSessionTool[];
  navigate: (pathname: string, search?: string) => void;
}) {
  const { clerkUserId } = useCenterSession();
  const humanConversation = isHumanCollaborationSession(session);
  const participants = resolveConversationParticipants(session).filter((participant) =>
    humanConversation ? participant.kind === "human" : true,
  );
  const requesterClerkUserId = collaborationRequesterClerkUserId(session);
  const trigger = humanConversation ? null : conversationTriggerDisplay(session);
  const connectedEntities = useMemo(
    () => (humanConversation ? [] : conversationConnectedEntities(session)),
    [humanConversation, session],
  );

  return (
    <aside
      className={agentSidebarPanelClassName}
      style={agentSidebarPanelStyle}
    >
      <AgentSidebarHeader title="Chat details" leadingIcon={<FiInfo size={17} aria-hidden />} showCollapseAction={false} />
      <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-column-content-x-inset)] py-2">
        <div className="grid gap-0">
          {trigger ? (
            <WorkspaceInspectorSection className="!pt-2 first:!pt-0">
              <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Source</WorkspaceInspectorLabel>
              <WorkspaceInspectorSectionContent className="!mt-1">
                <div className="grid gap-0.5">
                  <div className="text-[0.72rem] font-semibold leading-tight text-[var(--workspace-text)]">
                    {trigger.label}
                  </div>
                  {trigger.rows.map((row) => (
                    <ChatMetadataRow key={row.label} label={row.label} value={row.value} />
                  ))}
                </div>
              </WorkspaceInspectorSectionContent>
            </WorkspaceInspectorSection>
          ) : null}

          <WorkspaceInspectorSection className="!pt-2 first:!pt-0">
            <WorkspaceInspectorSectionContent className="!mt-0">
              <div style={{ display: "grid", gap: "0.5rem" }}>
              {participants.map((participant) => (
                <div
                  key={participant.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.7rem",
                    borderRadius: "0.8rem",
                    border: "1px solid var(--workspace-border)",
                    background: "var(--workspace-panel-soft)",
                    padding: "0.7rem 0.75rem",
                  }}
                >
                  <ConversationParticipantAvatar participant={participant} size="md" />
                  <div style={{ display: "grid", gap: "0.12rem", minWidth: 0 }}>
                    <span
                      style={{
                        color: "var(--workspace-text)",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {participant.label}
                    </span>
                    <span
                      style={{
                        color: "var(--workspace-text-muted)",
                        fontSize: "0.64rem",
                        lineHeight: 1.4,
                      }}
                    >
                      {conversationParticipantContextLabel({
                        participant,
                        requesterClerkUserId,
                        viewerClerkUserId: clerkUserId,
                      })}
                    </span>
                  </div>
                </div>
              ))}
              </div>
            </WorkspaceInspectorSectionContent>
          </WorkspaceInspectorSection>

          {connectedEntities.length > 0 ? (
            <WorkspaceInspectorSection className="!pt-4">
              <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Connected items</WorkspaceInspectorLabel>
              <WorkspaceInspectorSectionContent className="!mt-1">
                <ConnectedEntityRows entities={connectedEntities} navigate={navigate} />
              </WorkspaceInspectorSectionContent>
            </WorkspaceInspectorSection>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

export type AgentSettingsPanelProps = {
  model: string;
  creditLimitUsd: string;
  availableTools: WorkspaceAgentSessionTool[];
  enabledToolNames: string[];
  isBusy: boolean;
  onModelChange: (value: string) => void;
  onCreditLimitChange: (value: string) => void;
  onToggleTool: (name: string, enabled: boolean) => void;
  onBackToDetails?: () => void;
};

export function hasAgentSettingsPanelContext(
  context: WorkspaceEntityRoleViewRenderContext<Partial<AgentSettingsPanelProps>>,
): context is WorkspaceEntityRoleViewRenderContext<AgentSettingsPanelProps> {
  return (
    typeof context.model === "string" &&
    typeof context.creditLimitUsd === "string" &&
    Array.isArray(context.availableTools) &&
    Array.isArray(context.enabledToolNames) &&
    typeof context.isBusy === "boolean" &&
    typeof context.onModelChange === "function" &&
    typeof context.onCreditLimitChange === "function" &&
    typeof context.onToggleTool === "function"
  );
}

function AgentSettingsField({
  helper,
  children,
}: {
  helper?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 rounded-[0.9rem] border border-[rgba(148,163,184,0.14)] bg-[linear-gradient(180deg,rgba(35,37,42,0.42),rgba(11,12,15,0.58))] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      {children}
      {helper ? (
        <p className="m-0 text-[0.62rem] leading-snug text-[var(--workspace-text-muted)]">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

function AgentSettingsInput({
  value,
  disabled,
  placeholder,
  onChange,
}: {
  value: string;
  disabled: boolean;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="number"
      min="0"
      step="0.01"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      disabled={disabled}
      placeholder={placeholder}
      className="min-h-[2.35rem] w-full rounded-[0.78rem] border border-[rgba(148,163,184,0.18)] bg-[linear-gradient(180deg,rgba(35,37,42,0.72),rgba(16,17,20,0.9))] px-3 py-2 text-[0.82rem] font-semibold text-[var(--workspace-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.045),0_10px_22px_rgba(0,0,0,0.16)] outline-none transition placeholder:text-[var(--workspace-text-subtle)] focus:border-[rgba(148,163,184,0.44)] focus:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_2px_rgba(120,140,150,0.14)] disabled:cursor-not-allowed disabled:opacity-55"
    />
  );
}

function AgentSettingsToolRow({
  name,
  description,
  checked,
  disabled,
  required,
  onToggle,
}: {
  name: string;
  description?: string | null;
  checked: boolean;
  disabled: boolean;
  required: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <label
      className={`group grid gap-1 rounded-[0.86rem] border border-[rgba(148,163,184,0.12)] bg-[linear-gradient(180deg,rgba(24,25,29,0.6),rgba(11,12,15,0.64))] px-2.5 py-2 text-[0.68rem] leading-snug text-[var(--workspace-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)] transition ${
        disabled
          ? "cursor-not-allowed opacity-65"
          : "cursor-pointer hover:border-[rgba(148,163,184,0.22)] hover:bg-[linear-gradient(180deg,rgba(36,38,44,0.66),rgba(14,15,18,0.7))]"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onToggle(event.currentTarget.checked)}
          className="sr-only"
        />
        <span
          aria-hidden
          className="flex h-[1.05rem] w-[1.05rem] shrink-0 items-center justify-center rounded-[0.34rem] border text-[0.72rem] transition"
          style={{
            borderColor: checked ? "rgba(203,213,225,0.5)" : "rgba(148,163,184,0.26)",
            background: checked
              ? "linear-gradient(180deg, rgba(203,213,225,0.28), rgba(100,116,139,0.2))"
              : "rgba(10,11,14,0.48)",
            color: "var(--workspace-text)",
            boxShadow: checked ? "0 0 18px rgba(148,163,184,0.16)" : "inset 0 1px 0 rgba(255,255,255,0.035)",
          }}
        >
          {checked ? <FiCheck size={11} strokeWidth={3} /> : null}
        </span>
        <span className="min-w-0 truncate font-semibold tracking-[0.005em]">{name}</span>
        {required ? (
          <span className="ml-auto shrink-0 rounded-full border border-[rgba(148,163,184,0.16)] bg-[rgba(148,163,184,0.08)] px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.08em] text-[var(--workspace-text-muted)]">
            required
          </span>
        ) : null}
      </span>
      {description ? (
        <span className="pl-[1.7rem] text-[0.62rem] leading-snug text-[var(--workspace-text-muted)]">
          {description}
        </span>
      ) : null}
    </label>
  );
}

export function AgentSettingsPanel({
  model,
  creditLimitUsd,
  availableTools,
  enabledToolNames,
  isBusy,
  onModelChange,
  onCreditLimitChange,
  onToggleTool,
  onBackToDetails,
}: AgentSettingsPanelProps) {
  const requiredToolNames = new Set(requiredToolsForToolSet(availableTools));
  const enabled = new Set(enabledToolNames);
  return (
    <aside
      className={agentSidebarPanelClassName}
      style={agentSidebarPanelStyle}
    >
      <AgentSidebarHeader
        title="Settings"
        onBack={onBackToDetails}
        leadingIcon={<FiSettings size={17} aria-hidden />}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-column-content-x-inset)] py-2">
        <WorkspaceInspectorSection className="!pt-2 first:!pt-0">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Model</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            <AgentSettingsField helper="This only changes the selected conversation run. Backend defaults stay unchanged.">
              <CenterSelect
                value={model}
                onChange={onModelChange}
                disabled={isBusy}
                ariaLabel="Model"
                options={WORKSPACE_AGENT_COMPOSER_MODELS}
                fullWidth
              />
            </AgentSettingsField>
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>

        <WorkspaceInspectorSection className="!pt-2">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Credit limit</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            <AgentSettingsField
              helper={
                <>
                  <span className="block">Override for this run, USD</span>
                  <span className="block">
                    Autosaves in this browser. Leave blank to use the workspace and conversation defaults.
                  </span>
                </>
              }
            >
              <AgentSettingsInput
                value={creditLimitUsd}
                disabled={isBusy}
                placeholder="Workspace default"
                onChange={onCreditLimitChange}
              />
            </AgentSettingsField>
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>

        <WorkspaceInspectorSection className="!pt-2">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Tools</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            <div className="grid gap-2">
              {availableTools.map((tool) => {
                const required = requiredToolNames.has(tool.name);
                return (
                  <AgentSettingsToolRow
                    key={tool.name}
                    name={tool.name}
                    description={tool.description}
                    checked={enabled.has(tool.name)}
                    disabled={isBusy || required}
                    required={required}
                    onToggle={(checked) => onToggleTool(tool.name, checked)}
                  />
                );
              })}
            </div>
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>
      </div>
    </aside>
  );
}

function AgentMetadataPanel({
  session,
  nextMessageTools,
  navigate,
  surface = "agents",
}: {
  session: WorkspaceAgentSession;
  nextMessageTools: WorkspaceAgentSessionTool[];
  navigate: (pathname: string, search?: string) => void;
  surface?: "agents" | "chats";
}) {
  if (surface === "chats") {
    return <ChatMetadataPanel session={session} nextMessageTools={nextMessageTools} navigate={navigate} />;
  }
  const trigger = conversationTriggerDisplay(session);

  return (
    <aside
      className={agentSidebarPanelClassName}
      style={agentSidebarPanelStyle}
    >
      <AgentSidebarHeader leadingIcon={<FiInfo size={17} aria-hidden />} />
      <div className="min-h-0 flex-1 overflow-y-auto px-[var(--workspace-column-content-x-inset)] py-2">
        <AgentUsagePanel session={session} />

        {trigger ? (
          <WorkspaceInspectorSection className="!pt-2">
            <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Source</WorkspaceInspectorLabel>
            <WorkspaceInspectorSectionContent className="!mt-1">
              <div className="grid gap-0.5">
                <div className="text-[0.72rem] font-semibold leading-tight text-[var(--workspace-text)]">
                  {trigger.label}
                </div>
                {trigger.rows.map((row) => (
                  <ChatMetadataRow key={row.label} label={row.label} value={row.value} />
                ))}
              </div>
            </WorkspaceInspectorSectionContent>
          </WorkspaceInspectorSection>
        ) : null}

        <WorkspaceInspectorSection className="!pt-2">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Output</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            <pre className={agentInspectorPreClass}>
              {jsonPreview(outputPreviewWithoutInspectability(session.output))}
            </pre>
            {session.lastError ? (
              <p className="mt-1 mb-0 text-[0.62rem] leading-snug text-[var(--workspace-accent-red)]">
                {session.lastError}
              </p>
            ) : null}
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>

        <WorkspaceInspectorSection className="!pt-2">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Tools</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            {session.tools?.length ? (
              <div className="grid gap-1.5">
                {session.tools.map((tool) => (
                  <div key={tool.name} className="grid gap-0">
                    <div className="text-[0.68rem] font-semibold leading-tight text-[var(--workspace-text)]">
                      {tool.name}
                    </div>
                    {tool.description ? (
                      <div className="text-[0.62rem] leading-snug text-[var(--workspace-text-muted)]">
                        {tool.description}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[0.62rem] text-[var(--workspace-text-muted)]">No tools registered.</span>
            )}
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>

        <WorkspaceInspectorSection className="!pt-2">
          <WorkspaceInspectorLabel className={agentInspectorLabelClass}>Input</WorkspaceInspectorLabel>
          <WorkspaceInspectorSectionContent className="!mt-1">
            <pre className={agentInspectorPreClass}>{jsonPreview(session.input)}</pre>
          </WorkspaceInspectorSectionContent>
        </WorkspaceInspectorSection>
      </div>
    </aside>
  );
}

function AgentMetadataEmptyPanel({ surface = "agents" }: { surface?: "agents" | "chats" }) {
  return (
    <aside className={agentSidebarPanelClassName} style={agentSidebarPanelStyle}>
      <AgentSidebarHeader
        title={surface === "chats" ? "Chat details" : "Details"}
        leadingIcon={<FiInfo size={17} aria-hidden />}
      />
      <WorkspaceColumnEmptyState
        icon={
          surface === "chats" ? (
            <LuMessageSquare size={22} aria-hidden />
          ) : (
            <LuBot size={22} aria-hidden />
          )
        }
      >
        {surface === "chats"
          ? "Open or start a chat to see who's helping, what's shared, and the latest updates here."
          : "Send a message to create a workspace assistant session. Session metadata will appear here."}
      </WorkspaceColumnEmptyState>
    </aside>
  );
}

function AgentConversationSidebarSplit({
  children,
  sidebar,
  surface = "agents",
}: {
  children: ReactNode;
  sidebar: ReactNode;
  surface?: "agents" | "chats";
}) {
  const initialSizes =
    surface === "chats"
      ? ([62, 38] as [number, number])
      : AGENT_CONVERSATION_SIDEBAR_INITIAL_SIZES;
  const fallbackExpandedPct =
    surface === "chats" ? 38 : AGENT_CONVERSATION_SIDEBAR_EXPANDED_FALLBACK_PCT;

  return (
    <WorkspacePersistedColumnSplit
      storageKey={
        surface === "chats"
          ? "center-chats-conversation-sidebar"
          : "center-agents-conversation-sidebar"
      }
      initialSizes={initialSizes}
      minWidths={[360, AGENT_CONVERSATION_SIDEBAR_RAIL_WIDTH_PX]}
      leftPadding="0"
      rightPadding="0"
      leftPanelOverflow="hidden"
      rightPanelOverflow="hidden"
      panelGap="0"
      contentPanel="left"
      primaryPanel="left"
      collapseSupportingBelowPx={720}
      leftPanel={
        <WorkspaceColumnView grow scroll="hidden" padding="none">
          {children}
        </WorkspaceColumnView>
      }
      rightPanel={
        <WorkspaceColumnView grow scroll="hidden" padding="none">
          {sidebar}
        </WorkspaceColumnView>
      }
      rightEmpty={null}
      rightRail={{
        widthPx: AGENT_CONVERSATION_SIDEBAR_RAIL_WIDTH_PX,
        snapTriggerPx: AGENT_CONVERSATION_SIDEBAR_RAIL_SNAP_TRIGGER_PX,
        defaultExpandedPct: fallbackExpandedPct,
        render: (expand) => (
          <WorkspaceGridColumn
            side="right"
            label={surface === "chats" ? "Chat details" : "Details"}
            onExpand={expand}
            expandAriaLabel="Expand details column"
            expandTitle="Expand details"
          />
        ),
      }}
    />
  );
}

export function CenterWorkspaceAgents({
  sessionId,
  navigate,
  search,
  assistantSid,
  assistantWsPath,
  surface = "agents",
  variant = "full",
  headerActions,
  hideConversationHeader = false,
  newConversationKey,
  initialComposerFocusKey,
  forceDefaultComposerModelOnMount = false,
  onActiveChatChange,
}: {
  sessionId?: string;
  navigate: (pathname: string, search?: string) => void;
  search?: string;
  assistantSid?: string;
  assistantWsPath?: string;
  surface?: "agents" | "chats";
  variant?: "full" | "compact";
  headerActions?: ReactNode;
  hideConversationHeader?: boolean;
  newConversationKey?: string | null;
  initialComposerFocusKey?: string | null;
  forceDefaultComposerModelOnMount?: boolean;
  onActiveChatChange?: (chatId: string | null) => void;
}) {
  const { clerkUserId } = useCenterSession();
  const assistantContext = useOptionalWorkspaceAssistantContext();
  const workspaceContext = assistantContext?.workspaceContext ?? null;
  const listQuery = useActionQuery<
    "center.workspace.chats.list",
    undefined,
    WorkspaceChatsListResponse
  >("center.workspace.chats.list", undefined);
  const requestsRouteQuery = useMemo(() => {
    const params = new URLSearchParams(search ?? "");
    const requestId = params.get(WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM)?.trim() ?? "";
    const workspaceId = params.get("workspaceId")?.trim() ?? "";
    return {
      ...(requestId !== "" ? { requestId } : {}),
      ...(workspaceId !== "" ? { workspaceId } : {}),
    };
  }, [search]);
  const requestedRequestId = requestsRouteQuery.requestId ?? "";
  const requestsListQuery = useMemo<RequestsQuery>(
    () => ({
      ...(requestsRouteQuery.workspaceId ? { workspaceId: requestsRouteQuery.workspaceId } : {}),
    }),
    [requestsRouteQuery.workspaceId],
  );
  const requestsQuery = useActionQuery<
    "center.workspace.requests.list",
    RequestsQuery,
    RequestsPayload
  >("center.workspace.requests.list", requestsListQuery, { enabled: surface === "chats" });
  const agentConfigsQuery = useActionQuery<
    "center.workspace.agentConfigs.list",
    undefined,
    WorkspaceAgentConfigsListResponse
  >("center.workspace.agentConfigs.list", undefined);
  const sessions = useMemo(() => {
    const next = normalizeSessions(listQuery.data?.chats);
    return [...next].sort((left, right) => {
      const r = new Date(right.createdAt).getTime();
      const l = new Date(left.createdAt).getTime();
      if (Number.isNaN(r) || Number.isNaN(l)) {
        return 0;
      }
      if (r !== l) {
        return r - l;
      }
      return right.id.localeCompare(left.id);
    });
  }, [listQuery.data?.chats]);
  const [, setChatReadStateVersion] = useState(0);
  const chatReadBaselineAppliedRef = useRef(false);
  const viewerClerkUserId = requestsQuery.data?.viewer?.clerkUserId ?? clerkUserId;
  const requests = useMemo(() => {
    if (surface !== "chats") {
      return [];
    }
    const rows = (requestsQuery.data?.requests ?? []).filter(
      (request) => typeof request.id === "string" && request.id.trim() !== "",
    );
    return [...rows].sort((left, right) => {
      const leftTime = Date.parse(left.createdAt ?? "");
      const rightTime = Date.parse(right.createdAt ?? "");
      const leftHasTime = Number.isFinite(leftTime);
      const rightHasTime = Number.isFinite(rightTime);
      if (leftHasTime !== rightHasTime) {
        return leftHasTime ? -1 : 1;
      }
      if (leftHasTime && rightHasTime && leftTime !== rightTime) {
        return rightTime - leftTime;
      }
      return right.id.localeCompare(left.id);
    });
  }, [requestsQuery.data?.requests, surface]);
  const sessionsById = useMemo(() => new Map(sessions.map((session) => [session.id, session] as const)), [sessions]);
  const sessionIds = useMemo(() => new Set(sessionsById.keys()), [sessionsById]);
  const requestsById = useMemo(() => new Map(requests.map((request) => [request.id, request] as const)), [requests]);
  const requestIds = useMemo(() => new Set(requestsById.keys()), [requestsById]);
  const workspaceAgentConfigs = useMemo(() => {
    const configs = agentConfigsQuery.data?.configs;
    if (!Array.isArray(configs) || configs.length === 0) {
      return WORKSPACE_AGENT_ENTRY_PRESETS;
    }
    return configs;
  }, [agentConfigsQuery.data?.configs]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [requestBusyAction, setRequestBusyAction] = useState<string | null>(null);
  const [requestActionError, setRequestActionError] = useState<string | null>(null);
  const [isDraftSession, setIsDraftSession] = useState(false);
  const [activePresetId, setActivePresetId] = useState<WorkspaceAgentPresetId | null>(null);
  const [presetDemoStatusText, setPresetDemoStatusText] = useState<string | null>(null);
  const [isRunningPresetDemo, setIsRunningPresetDemo] = useState(false);
  const [isCreatingBlankChat, setIsCreatingBlankChat] = useState(false);
  const [composerValue, setComposerValue] = useState("");
  const composerValueRef = useRef(composerValue);
  composerValueRef.current = composerValue;
  const prevChatsSessionForDraft = useRef<string | null | undefined>(undefined);
  const [composerModel, setComposerModel] = useState<string>(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
  const [composerCreditLimitUsd, setComposerCreditLimitUsd] = useState("");
  const [enabledToolNames, setEnabledToolNames] = useState<string[]>(() =>
    defaultWorkspaceAgentToolNames(),
  );
  const [agentSidebarMode, setAgentSidebarMode] = useState<"details" | "settings">("details");
  const [composerSettingsHydrated, setComposerSettingsHydrated] = useState(false);
  const [, setComposerStatusText] = useState<string | null>(null);
  const [composerErrorText, setComposerErrorText] = useState<string | null>(null);
  const [composerAttachments, setComposerAttachments] = useState<ComposerAttachment[]>([]);
  const [attachmentUploadQueue, setAttachmentUploadQueue] = useState<UploadQueueItem[]>([]);
  const [composerAttachmentDraftId, setComposerAttachmentDraftId] = useState<string>(() => crypto.randomUUID());
  const [pendingUserMessage, setPendingUserMessage] =
    useState<WorkspaceAgentSessionMessage | null>(null);
  const [failedSend, setFailedSend] = useState<FailedSendState | null>(null);
  const [streamingAssistantText, setStreamingAssistantText] = useState("");
  const [streamingArtifacts, setStreamingArtifacts] = useState<unknown[]>([]);
  const [streamingToolCalls, setStreamingToolCalls] = useState<ConversationToolCall[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const newAgentModalId =
    variant === "compact" ? "workspace.agents.new.compact" : "workspace.agents.new";
  const newAgentModal = useModal(newAgentModalId);
  const [liveThreadId, setLiveThreadId] = useState<string | null>(null);
  const activeStreamControlRef = useRef<ClientStream<WorkspaceAssistantStreamFrame, WorkspaceAssistantStreamInput> | null>(null);
  const activeSidRef = useRef<string | null>(null);
  const activeAssistantRetryRef = useRef<FailedSendState | null>(null);
  const streamFlushRafRef = useRef<number | null>(null);
  const streamFlushTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bufferedStreamingTextRef = useRef("");
  const committedStreamingTextRef = useRef("");
  const consumedAssistantSidRef = useRef<string | null>(null);
  const consumedAutoStartSessionRef = useRef<string | null>(null);
  const consumedNewConversationKeyRef = useRef<string | null>(null);
  const restoredSettingsToolKeyRef = useRef<string | null>(null);
  const routeSessionId = sessionId?.trim() || null;
  const assistantAutoStart = useMemo(() => {
    const params = new URLSearchParams(search ?? "");
    return params.get("assistantAutoStart") === "1";
  }, [search]);
  const surfaceLabels = useMemo(
    () => ({
      singular: surface === "chats" ? "chat" : "agent",
      plural: "chats",
      untitled: surface === "chats" ? "Untitled chat" : "Untitled agent",
      newTitle: surface === "chats" ? "New chat" : "New agent",
      empty: "No chats yet.",
      select: "Select a chat.",
    }),
    [surface],
  );
  const buildSurfacePath = useCallback((id?: string) => buildWorkspaceChatsPath(id), []);
  const surfaceSessionSearch = surface === "chats" ? "" : undefined;
  const routeBacked = variant === "full";
  const navigateToSurface = useCallback(
    (pathname: string, nextSearch?: string) => {
      if (routeBacked) {
        navigate(pathname, nextSearch);
      }
    },
    [navigate, routeBacked],
  );
  const assistantStreamSearch = useCallback(
    (sid: string | null, wsPath?: string | null) => {
      const params = new URLSearchParams(search ?? "");
      params.delete("assistantAutoStart");
      if (sid?.trim()) {
        params.set("assistantSid", sid.trim());
        if (wsPath?.trim()) {
          params.set("assistantWsPath", wsPath.trim());
        } else {
          params.delete("assistantWsPath");
        }
      } else {
        params.delete("assistantSid");
        params.delete("assistantWsPath");
      }
      return params.toString();
    },
    [search],
  );
  const clearAssistantStreamRoute = useCallback(
    (threadId?: string | null) => {
      const resolvedThreadId = threadId ?? routeSessionId ?? selectedSessionId ?? liveThreadId ?? undefined;
      navigateToSurface(buildSurfacePath(resolvedThreadId ?? undefined), assistantStreamSearch(null));
    },
    [
      assistantStreamSearch,
      buildSurfacePath,
      liveThreadId,
      navigateToSurface,
      routeSessionId,
      selectedSessionId,
    ],
  );

  useEffect(
    () => subscribeWorkspaceChatReadState(() => setChatReadStateVersion((version) => version + 1)),
    [],
  );

  useEffect(() => {
    if (surface !== "chats" || chatReadBaselineAppliedRef.current || !listQuery.data?.chats) {
      return;
    }
    chatReadBaselineAppliedRef.current = true;
    baselineWorkspaceChatReadMarkers(sessions.map(workspaceChatReadSnapshot));
  }, [listQuery.data?.chats, sessions, surface]);

  const handleLatestMessageViewed = useCallback((snapshot: WorkspaceChatReadSnapshot) => {
    markWorkspaceChatRead(snapshot);
  }, []);

  useEffect(() => {
    if (surface !== "chats" || !selectedSessionId) {
      return;
    }
    const id = selectedSessionId;
    const t = window.setTimeout(() => {
      writeChatComposerDraftToStorage(id, composerValue);
    }, 300);
    return () => {
      window.clearTimeout(t);
    };
  }, [composerValue, selectedSessionId, surface]);

  useEffect(() => {
    if (surface !== "chats") {
      const last = prevChatsSessionForDraft.current;
      if (last != null) {
        writeChatComposerDraftToStorage(last, composerValueRef.current);
      }
      prevChatsSessionForDraft.current = undefined;
      return;
    }
    const prev = prevChatsSessionForDraft.current;
    if (prev !== undefined && prev !== selectedSessionId) {
      if (prev != null) {
        writeChatComposerDraftToStorage(prev, composerValueRef.current);
      }
    }
    prevChatsSessionForDraft.current = selectedSessionId;
    if (selectedSessionId) {
      setComposerValue(readChatComposerDraftFromStorage(selectedSessionId));
    } else {
      setComposerValue("");
    }
  }, [selectedSessionId, surface]);

  useEffect(() => {
    if (surface !== "chats") {
      setSelectedRequestId(null);
      return;
    }
    if (routeSessionId) {
      setSelectedRequestId(null);
      return;
    }
    if (requestedRequestId !== "" && requestIds.has(requestedRequestId)) {
      setSelectedRequestId(requestedRequestId);
      return;
    }
    setSelectedRequestId((current) =>
      current && requestIds.has(current) ? current : null,
    );
  }, [requestIds, requestedRequestId, routeSessionId, surface]);

  useEffect(() => {
    setSelectedSessionId((current) => {
      if (surface === "chats" && requestedRequestId !== "") {
        return null;
      }
      if (routeSessionId) {
        return routeSessionId;
      }
      if (isDraftSession) {
        return null;
      }
      if (current && sessionIds.has(current)) {
        return current;
      }
      if (current && liveThreadId === current) {
        return current;
      }
      return sessions[0]?.id ?? null;
    });
  }, [isDraftSession, liveThreadId, requestedRequestId, routeSessionId, sessionIds, sessions, surface]);

  useEffect(() => {
    if (
      isDraftSession ||
      selectedRequestId != null ||
      (surface === "chats" && requestedRequestId !== "") ||
      sessions.length === 0
    ) {
      return;
    }
    const canonicalSessionId =
      routeSessionId && sessionIds.has(routeSessionId)
        ? routeSessionId
        : routeSessionId
          ? null
        : selectedSessionId && sessionIds.has(selectedSessionId)
          ? selectedSessionId
          : sessions[0]?.id ?? null;
    if (routeBacked && canonicalSessionId && canonicalSessionId !== routeSessionId) {
      navigate(buildSurfacePath(canonicalSessionId), surfaceSessionSearch);
    }
  }, [
    buildSurfacePath,
    isDraftSession,
    navigate,
    requestedRequestId,
    routeSessionId,
    selectedRequestId,
    selectedSessionId,
    sessionIds,
    sessions,
    surface,
    surfaceSessionSearch,
    routeBacked,
  ]);

  useEffect(() => {
    if (liveThreadId && sessionIds.has(liveThreadId)) {
      setLiveThreadId(null);
    }
  }, [liveThreadId, sessionIds]);

  const selectedSessionSummary = useMemo(
    () => (selectedSessionId ? sessionsById.get(selectedSessionId) ?? null : null),
    [selectedSessionId, sessionsById],
  );
  const selectedSessionEntityQuery = useEntity<WorkspaceAgentSession>(
    selectedSessionId
      ? {
          type: "center.chat",
          id: selectedSessionId,
        }
      : null,
  );
  const {
    data: selectedSessionEntityData,
    isFetching: selectedSessionEntityFetching,
    refetch: refetchSelectedSessionEntity,
  } = selectedSessionEntityQuery;
  const selectedSession = useMemo(
    () => normalizeSessions([selectedSessionEntityData?.entity?.content])[0] ?? null,
    [selectedSessionEntityData?.entity?.content],
  );

  useEffect(() => {
    if (!selectedSessionId || selectedSessionEntityFetching) {
      return;
    }
    void refetchSelectedSessionEntity();
  }, [listQuery.data?.updatedAt, refetchSelectedSessionEntity, selectedSessionEntityFetching, selectedSessionId]);

  useEffect(() => {
    if (surface === "chats") {
      onActiveChatChange?.(selectedSessionSummary?.id ?? selectedSessionId ?? null);
    }
  }, [onActiveChatChange, selectedSessionSummary?.id, selectedSessionId, surface]);

  const selectedRequest = useMemo(
    () =>
      (selectedRequestId ? requestsById.get(selectedRequestId) : undefined) ??
      (requestedRequestId !== ""
        ? requestsById.get(requestedRequestId)
        : null) ??
      null,
    [requestsById, requestedRequestId, selectedRequestId],
  );
  const selectedRequestBranchQuery = useMemo<CollaborationBranchesQuery>(
    () => ({
      sourceType: "request",
      sourceId: selectedRequest?.id ?? "__none__",
      workspaceId: selectedRequest?.workspaceId,
    }),
    [selectedRequest?.id, selectedRequest?.workspaceId],
  );
  const selectedRequestBranchesQuery = useActionQuery<
    "center.workspace.collaboration.branches.list",
    CollaborationBranchesQuery,
    CollaborationBranchesPayload
  >("center.workspace.collaboration.branches.list", selectedRequestBranchQuery, {
    enabled:
      surface === "chats" &&
      selectedRequest != null &&
      (selectedRequest.status === "claimed" || selectedRequest.status === "completed"),
  });
  const selectedRequestReviewBranches = selectedRequestBranchesQuery.data?.branches ?? [];
  const selectedSessionPresetId = useMemo(
    () => presetIdFromSessionInput(selectedSession, workspaceAgentConfigs),
    [selectedSession, workspaceAgentConfigs],
  );
  const composerAttachmentScopeId = selectedSession?.id ?? liveThreadId ?? composerAttachmentDraftId;
  const composerAttachmentFolder = useMemo(
    () => buildWorkspaceChatAttachmentsFolderPath(composerAttachmentScopeId),
    [composerAttachmentScopeId],
  );
  const effectivePresetId = activePresetId ?? selectedSessionPresetId;
  const activeAvailableTools = useMemo(
    () => toolsForPreset(workspaceAgentConfigs, effectivePresetId),
    [effectivePresetId, workspaceAgentConfigs],
  );
  const selectedSessionConfiguredToolNames = useMemo(
    () => configuredToolNamesForSession(selectedSession),
    [selectedSession],
  );
  const activeNextMessageTools = useMemo(
    () =>
      nextMessageToolsForSelection({
        availableTools: activeAvailableTools,
        enabledToolNames,
      }),
    [activeAvailableTools, enabledToolNames],
  );
  const settingsToolKey = useMemo(
    () =>
      agentComposerSettingsToolKey({
        presetId: effectivePresetId,
        sessionId: selectedSessionId,
      }),
    [effectivePresetId, selectedSessionId],
  );

  useEffect(() => {
    const stored = readStoredAgentComposerSettings();
    if (forceDefaultComposerModelOnMount) {
      setComposerModel(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
    } else if (
      typeof stored.model === "string" &&
      WORKSPACE_AGENT_COMPOSER_MODELS.some((option) => option.value === stored.model)
    ) {
      setComposerModel(stored.model);
    }
    if (typeof stored.creditLimitUsd === "string") {
      setComposerCreditLimitUsd(stored.creditLimitUsd);
    }
    setComposerSettingsHydrated(true);
  }, [forceDefaultComposerModelOnMount]);

  useEffect(() => {
    const availableNames = uniqueToolNames(activeAvailableTools);
    const requiredNames = requiredToolsForToolSet(activeAvailableTools);
    setEnabledToolNames((current) => {
      const next = current.filter((name) => availableNames.includes(name));
      for (const requiredName of requiredNames) {
        if (!next.includes(requiredName)) {
          next.push(requiredName);
        }
      }
      return next.length > 0 ? next : availableNames;
    });
  }, [activeAvailableTools]);

  useEffect(() => {
    if (!composerSettingsHydrated) {
      return;
    }
    const storedToolNames = readStoredAgentComposerSettings().toolNamesByKey?.[settingsToolKey];
    restoredSettingsToolKeyRef.current = settingsToolKey;
    const availableNames = uniqueToolNames(activeAvailableTools);
    const requiredNames = requiredToolsForToolSet(activeAvailableTools);
    const configuredNames = selectedSessionConfiguredToolNames.filter((name) => availableNames.includes(name));
    const restored = (Array.isArray(storedToolNames) ? storedToolNames : configuredNames)
      .filter((name) => availableNames.includes(name));
    for (const configuredName of configuredNames) {
      if (WORKSPACE_AGENT_SUBAGENT_TOOL_NAMES.has(configuredName) && !restored.includes(configuredName)) {
        restored.push(configuredName);
      }
    }
    if (availableNames.includes("generate_image") && !restored.includes("generate_image")) {
      restored.push("generate_image");
    }
    if (availableNames.includes("display_visualisation") && !restored.includes("display_visualisation")) {
      restored.push("display_visualisation");
    }
    if (availableNames.includes("read_skill") && !restored.includes("read_skill")) {
      restored.push("read_skill");
    }
    for (const requiredName of requiredNames) {
      if (!restored.includes(requiredName)) {
        restored.push(requiredName);
      }
    }
    if (restored.length > 0) {
      setEnabledToolNames(restored);
    }
  }, [activeAvailableTools, composerSettingsHydrated, selectedSessionConfiguredToolNames, settingsToolKey]);

  useEffect(() => {
    if (!composerSettingsHydrated) {
      return;
    }
    if (restoredSettingsToolKeyRef.current !== settingsToolKey) {
      return;
    }
    const stored = readStoredAgentComposerSettings();
    writeStoredAgentComposerSettings({
      ...stored,
      model: composerModel,
      creditLimitUsd: composerCreditLimitUsd,
      toolNamesByKey: {
        ...(stored.toolNamesByKey ?? {}),
        [settingsToolKey]: enabledToolNames,
      },
    });
  }, [
    composerCreditLimitUsd,
    composerModel,
    composerSettingsHydrated,
    enabledToolNames,
    settingsToolKey,
  ]);

  useEffect(() => {
    if (!selectedSession?.model) {
      return;
    }
    if (WORKSPACE_AGENT_COMPOSER_MODELS.some((option) => option.value === selectedSession.model)) {
      setComposerModel(selectedSession.model);
    }
  }, [selectedSession?.id, selectedSession?.model]);

  const clearScheduledStreamFlush = useCallback(() => {
    if (streamFlushRafRef.current != null && typeof window !== "undefined") {
      window.cancelAnimationFrame(streamFlushRafRef.current);
      streamFlushRafRef.current = null;
    }
    if (streamFlushTimeoutRef.current != null) {
      clearTimeout(streamFlushTimeoutRef.current);
      streamFlushTimeoutRef.current = null;
    }
  }, []);

  const commitStreamingText = useCallback(
    (nextText: string) => {
      clearScheduledStreamFlush();
      bufferedStreamingTextRef.current = nextText;
      committedStreamingTextRef.current = nextText;
      setStreamingAssistantText(nextText);
    },
    [clearScheduledStreamFlush],
  );

  const flushBufferedStreamingText = useCallback(() => {
    streamFlushRafRef.current = null;
    streamFlushTimeoutRef.current = null;
    const nextText = bufferedStreamingTextRef.current;
    if (nextText === committedStreamingTextRef.current) {
      return;
    }
    committedStreamingTextRef.current = nextText;
    setStreamingAssistantText(nextText);
  }, []);

  const scheduleBufferedStreamingTextFlush = useCallback(() => {
    if (streamFlushRafRef.current != null || streamFlushTimeoutRef.current != null) {
      return;
    }
    streamFlushTimeoutRef.current = setTimeout(() => {
      streamFlushTimeoutRef.current = null;
      if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
        streamFlushRafRef.current = window.requestAnimationFrame(() => {
          flushBufferedStreamingText();
        });
        return;
      }
      flushBufferedStreamingText();
    }, STREAM_TEXT_FLUSH_MS);
  }, [flushBufferedStreamingText]);

  const queueStreamingText = useCallback(
    (nextText: string) => {
      bufferedStreamingTextRef.current = nextText;
      scheduleBufferedStreamingTextFlush();
    },
    [scheduleBufferedStreamingTextFlush],
  );

  const clearStreamingTextState = useCallback(() => {
    clearScheduledStreamFlush();
    bufferedStreamingTextRef.current = "";
    committedStreamingTextRef.current = "";
    setStreamingAssistantText("");
  }, [clearScheduledStreamFlush]);

  const clearStreamingToolCalls = useCallback(() => {
    setStreamingToolCalls([]);
  }, []);

  const clearStreamingArtifacts = useCallback(() => {
    setStreamingArtifacts([]);
  }, []);

  const upsertStreamingToolCall = useCallback(
    (requestId: string, patch: Partial<ConversationToolCall>) => {
      const normalizedRequestId = requestId.trim();
      if (!normalizedRequestId) {
        return;
      }
      setStreamingToolCalls((current) => {
        const index = current.findIndex((toolCall) => toolCall.requestId === normalizedRequestId);
        const now = new Date().toISOString();
        if (index === -1) {
          return [
            ...current,
            {
              requestId: normalizedRequestId,
              name: patch.name ?? "tool",
              status: patch.status ?? "running",
              createdAt: patch.createdAt ?? now,
              input: patch.input,
              output: patch.output,
              error: patch.error,
            },
          ];
        }
        const next = [...current];
        next[index] = {
          ...next[index],
          ...patch,
          requestId: normalizedRequestId,
          name: patch.name ?? next[index].name,
          status: patch.status ?? next[index].status,
          createdAt: next[index].createdAt || patch.createdAt || now,
        };
        return next;
      });
    },
    [],
  );

  const closeActiveStream = useCallback((notifyServer: boolean) => {
    const sid = activeSidRef.current;
    const activeStream = activeStreamControlRef.current;
    if (notifyServer && sid && activeStream) {
      try {
        if (typeof activeStream.helpers?.abort === "function") {
          activeStream.helpers.abort(undefined);
        } else {
          activeStream.send({ type: "abort" });
        }
      } catch {
        // ignore abort signalling failures
      }
    }
    try {
      activeStream?.close();
    } catch {
      // ignore
    }
    activeSidRef.current = null;
    activeStreamControlRef.current = null;
    setIsStreaming(false);
  }, []);

  const handleStopComposer = useCallback(() => {
    const threadId = routeSessionId ?? selectedSessionId ?? liveThreadId;
    closeActiveStream(true);
    activeAssistantRetryRef.current = null;
    setLiveThreadId(null);
    setPendingUserMessage(null);
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    setComposerStatusText("Stopped.");
    clearAssistantStreamRoute(threadId);
  }, [
    clearAssistantStreamRoute,
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    closeActiveStream,
    liveThreadId,
    routeSessionId,
    selectedSessionId,
  ]);

  const syncAssistantSessionAfterStreamLoss = useCallback(
    (sid: string) => {
      if (activeSidRef.current !== sid) {
        return;
      }
      const activeStream = activeStreamControlRef.current;
      activeSidRef.current = null;
      activeStreamControlRef.current = null;
      setIsStreaming(false);
      const retryState = activeAssistantRetryRef.current;
      setComposerStatusText("Response stream disconnected.");
      setComposerErrorText("Response stream disconnected before the assistant finished.");
      if (retryState) {
        setFailedSend({
          ...retryState,
          errorText: "Response stream disconnected before the assistant finished.",
        });
      }
      try {
        activeStream?.close();
      } catch {
        // ignore
      }
      void listQuery.refetch().finally(() => {
        setPendingUserMessage(null);
        clearStreamingTextState();
        clearStreamingArtifacts();
        clearStreamingToolCalls();
      });
    },
    [clearStreamingArtifacts, clearStreamingTextState, clearStreamingToolCalls, listQuery],
  );

  const attachAssistantStream = useCallback(
    (sid: string, _wsPath?: string) => {
      closeActiveStream(false);
      activeSidRef.current = sid;
      commitStreamingText("");
      clearStreamingArtifacts();
      clearStreamingToolCalls();
      setIsStreaming(true);
      setComposerStatusText("Thinking...");
      const stream = attachClientStream<WorkspaceAssistantStreamFrame, WorkspaceAssistantStreamInput>(
        { sid },
        resolvePhase1ActionEndpointUrl(),
      );
      activeStreamControlRef.current = stream;
      let accumulatedText = "";
      let sawTerminalFrame = false;

      const unsubscribeMessage = stream.onMessage((payload) => {
        try {
          if (payload.type === "status") {
            setComposerStatusText(payload.message);
            return;
          }
          if (payload.type === "stream_status") {
            sawTerminalFrame = true;
            const message = payload.message || statusLabelForWorkspaceAssistant(payload.status);
            setComposerStatusText(message);
            setComposerErrorText(payload.status === "stopped" ? null : message);
            setIsStreaming(false);
            clearStreamingTextState();
            clearStreamingArtifacts();
            clearStreamingToolCalls();
            if (payload.status !== "stopped" && activeAssistantRetryRef.current) {
              setFailedSend({
                ...activeAssistantRetryRef.current,
                errorText: message,
              });
            }
            void listQuery.refetch().finally(() => {
              setPendingUserMessage(null);
            });
            clearAssistantStreamRoute(routeSessionId ?? selectedSessionId ?? liveThreadId);
            activeSidRef.current = null;
            activeStreamControlRef.current = null;
            if (payload.status === "stopped") {
              activeAssistantRetryRef.current = null;
            }
            try {
              stream.close();
            } catch {
              // ignore
            }
            return;
          }
          if (payload.type === "text_delta") {
            accumulatedText += payload.text;
            queueStreamingText(accumulatedText);
            return;
          }
          if (payload.type === "artifact") {
            setStreamingArtifacts((current) => [...current, payload.artifact]);
            setComposerStatusText("Displaying question.");
            return;
          }
          if (payload.type === "tool_call") {
            upsertStreamingToolCall(payload.callId, {
              name: payload.name,
              status: "running",
              input: payload.input,
            });
            setComposerStatusText(`Using ${payload.name}...`);
            return;
          }
          if (payload.type === "tool_result") {
            upsertStreamingToolCall(payload.callId, {
              name: payload.name,
              status: payload.isError ? "error" : "completed",
              output: payload.output,
              error: payload.isError ? payload.output : undefined,
            });
            setComposerStatusText(
              payload.isError ? `${payload.name} returned an error.` : `${payload.name} finished.`,
            );
            return;
          }
          if (payload.type === "complete") {
            sawTerminalFrame = true;
            setIsDraftSession(false);
            setSelectedSessionId(payload.thread.id);
            navigateToSurface(buildSurfacePath(payload.thread.id), assistantStreamSearch(null));
            setPendingUserMessage(null);
            setComposerValue("");
            setComposerStatusText(null);
            setComposerErrorText(null);
            commitStreamingText(accumulatedText);
            activeSidRef.current = null;
            activeStreamControlRef.current = null;
            activeAssistantRetryRef.current = null;
            setIsStreaming(false);
            try {
              stream.close();
            } catch {
              // ignore
            }
            void listQuery.refetch().finally(() => {
              clearStreamingTextState();
              clearStreamingArtifacts();
              clearStreamingToolCalls();
            });
            return;
          }
          if (payload.type === "error") {
            sawTerminalFrame = true;
            const message = payload.message || "Unable to complete the assistant turn.";
            setComposerErrorText(message);
            setComposerStatusText(message);
            setIsStreaming(false);
            clearStreamingTextState();
            clearStreamingArtifacts();
            clearStreamingToolCalls();
            void listQuery.refetch().finally(() => {
              setPendingUserMessage(null);
            });
            clearAssistantStreamRoute(routeSessionId ?? selectedSessionId ?? liveThreadId);
            if (activeAssistantRetryRef.current) {
              setFailedSend({
                ...activeAssistantRetryRef.current,
                errorText: message,
              });
            }
            try {
              stream.close();
            } catch {
              // ignore
            }
            activeSidRef.current = null;
            activeStreamControlRef.current = null;
            return;
          }
        } catch {
          // ignore invalid stream frames
        }
      });

      const unsubscribeError = stream.onError(() => {
        setComposerStatusText("Syncing assistant response...");
        setIsStreaming(false);
      });

      const unsubscribeClose = stream.onClose(() => {
        unsubscribeMessage();
        unsubscribeError();
        unsubscribeClose();
        if (activeSidRef.current !== sid) {
          return;
        }
        if (sawTerminalFrame) {
          activeSidRef.current = null;
          activeStreamControlRef.current = null;
          setIsStreaming(false);
          return;
        }
        syncAssistantSessionAfterStreamLoss(sid);
      });
    },
    [
      buildSurfacePath,
      assistantStreamSearch,
      clearAssistantStreamRoute,
      clearStreamingArtifacts,
      clearStreamingTextState,
      clearStreamingToolCalls,
      closeActiveStream,
      commitStreamingText,
      listQuery,
      liveThreadId,
      navigateToSurface,
      queueStreamingText,
      routeSessionId,
      selectedSessionId,
      syncAssistantSessionAfterStreamLoss,
      upsertStreamingToolCall,
    ],
  );

  useEffect(() => {
    const sid = assistantSid?.trim() ?? "";
    if (sid === "" || consumedAssistantSidRef.current === sid) {
      return;
    }
    consumedAssistantSidRef.current = sid;
    const threadId = routeSessionId ?? selectedSessionId;
    if (threadId) {
      setLiveThreadId(threadId);
      setSelectedSessionId(threadId);
    }
    setIsDraftSession(false);
    setPendingUserMessage(null);
    setComposerErrorText(null);
    attachAssistantStream(sid, assistantWsPath);
  }, [assistantSid, assistantWsPath, attachAssistantStream, routeSessionId, selectedSessionId]);

  useEffect(() => {
    if (!assistantAutoStart || assistantSid?.trim()) {
      return;
    }
    if (!selectedSession || selectedSession.status !== "idle" || isHumanCollaborationSession(selectedSession)) {
      return;
    }
    if (isStreaming || isSubmitting || consumedAutoStartSessionRef.current === selectedSession.id) {
      return;
    }
    const lastUserMessage = selectedSession.messages
      .slice()
      .reverse()
      .find((message) => message.role === "user");
    const message = lastUserMessage?.text.trim() ?? "";
    if (message === "") {
      return;
    }
    consumedAutoStartSessionRef.current = selectedSession.id;
    setComposerErrorText(null);
    setComposerStatusText("Starting...");
    setIsSubmitting(true);
    void (async () => {
      try {
        await warmSharedActionStreamWs(resolvePhase1ActionEndpointUrl());
        const raw = (await runAction({
          action: "center.workspace.assistant.send",
          opts: {
            threadId: selectedSession.id,
            message,
            model: selectedSession.model?.trim() || composerModel,
            presetId: effectivePresetId ?? undefined,
            toolNames: enabledToolNames,
            resumeExistingLastUserMessage: true,
            workspaceContext: workspaceContext ?? undefined,
          },
        })) as WorkspaceAssistantSendResponse;
        if (!raw.thread?.id || !raw.sid || raw.sid.trim() === "") {
          throw new Error("Assistant did not return a live stream id.");
        }
        setIsDraftSession(false);
        setActivePresetId(null);
        setLiveThreadId(raw.thread.id);
        setSelectedSessionId(raw.thread.id);
        navigateToSurface(buildSurfacePath(raw.thread.id), assistantStreamSearch(raw.sid, raw.wsPath));
        attachAssistantStream(raw.sid, raw.wsPath);
        void listQuery.refetch();
      } catch (error) {
        const messageText =
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to start the assistant turn.";
        setComposerErrorText(messageText);
        setComposerStatusText(messageText);
        setIsStreaming(false);
      } finally {
        setIsSubmitting(false);
      }
    })();
  }, [
    assistantAutoStart,
    assistantSid,
    assistantStreamSearch,
    attachAssistantStream,
    buildSurfacePath,
    composerModel,
    effectivePresetId,
    enabledToolNames,
    isStreaming,
    isSubmitting,
    listQuery,
    navigateToSurface,
    selectedSession,
    workspaceContext,
  ]);

  useEffect(() => {
    return () => {
      clearScheduledStreamFlush();
      closeActiveStream(false);
      clearStreamingArtifacts();
      clearStreamingToolCalls();
    };
  }, [
    clearScheduledStreamFlush,
    clearStreamingArtifacts,
    clearStreamingToolCalls,
    closeActiveStream,
  ]);

  useEffect(() => {
    if (!selectedSession || pendingUserMessage == null) {
      return;
    }
    if (hasEquivalentConversationMessage(selectedSession.messages, pendingUserMessage)) {
      setPendingUserMessage(null);
    }
  }, [pendingUserMessage, selectedSession]);

  useEffect(() => {
    if (!selectedSession || streamingAssistantText.trim() === "") {
      return;
    }
    if (
      hasEquivalentConversationMessage(selectedSession.messages, {
        id: "streaming-assistant",
        role: "assistant",
        text: streamingAssistantText,
        createdAt: new Date().toISOString(),
      })
    ) {
      closeActiveStream(false);
      activeAssistantRetryRef.current = null;
      setPendingUserMessage(null);
      setComposerStatusText(null);
      setComposerErrorText(null);
      clearAssistantStreamRoute(selectedSession.id);
      clearStreamingTextState();
      clearStreamingArtifacts();
      clearStreamingToolCalls();
    }
  }, [
    clearAssistantStreamRoute,
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    closeActiveStream,
    selectedSession,
    streamingAssistantText,
  ]);

  const handleCycleComposerModel = useCallback(() => {
    setComposerModel((current) => {
      const index = WORKSPACE_AGENT_COMPOSER_MODELS.findIndex((option) => option.value === current);
      const nextIndex = index >= 0 ? (index + 1) % WORKSPACE_AGENT_COMPOSER_MODELS.length : 0;
      return WORKSPACE_AGENT_COMPOSER_MODELS[nextIndex].value;
    });
  }, []);

  const handleToggleTool = useCallback(
    (name: string, enabled: boolean) => {
      const requiredNames = new Set(requiredToolsForToolSet(activeAvailableTools));
      if (requiredNames.has(name) && !enabled) {
        return;
      }
      setEnabledToolNames((current) => {
        if (enabled) {
          return current.includes(name) ? current : [...current, name];
        }
        return current.filter((entry) => entry !== name);
      });
    },
    [activeAvailableTools],
  );

  const handleSelectSession = useCallback((id: string) => {
    setIsDraftSession(false);
    setSelectedRequestId(null);
    setRequestActionError(null);
    setActivePresetId(null);
    setLiveThreadId(null);
    setComposerAttachments([]);
    setAttachmentUploadQueue([]);
    setPendingUserMessage(null);
    setFailedSend(null);
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    setComposerErrorText(null);
    setComposerStatusText(null);
    setSelectedSessionId(id);
    setAgentSidebarMode("details");
    navigateToSurface(buildSurfacePath(id), surfaceSessionSearch);
  }, [buildSurfacePath, clearStreamingArtifacts, clearStreamingTextState, clearStreamingToolCalls, navigateToSurface, surfaceSessionSearch]);

  const handleSelectRequest = useCallback((request: WorkspaceRequest) => {
    if (canViewerClaimAndOpenRequest(request, viewerClerkUserId)) {
      claimRequest(request);
      return;
    }
    setIsDraftSession(false);
    setActivePresetId(null);
    setLiveThreadId(null);
    setPendingUserMessage(null);
    setFailedSend(null);
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    setComposerErrorText(null);
    setComposerStatusText(null);
    setSelectedSessionId(null);
    setSelectedRequestId(request.id);
    setRequestActionError(null);
    setAgentSidebarMode("details");
    const params = new URLSearchParams(requestWorkspaceSearch(request));
    params.set(WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM, request.id);
    navigate(buildWorkspaceChatsPath(), params.toString());
  }, [clearStreamingArtifacts, clearStreamingTextState, clearStreamingToolCalls, navigate, viewerClerkUserId]);

  const handleClearSelectedRequest = useCallback(
    (request?: WorkspaceRequest | null) => {
      setSelectedRequestId(null);
      setRequestActionError(null);
      const params = new URLSearchParams(search ?? "");
      params.delete(WORKSPACE_REQUESTS_REQUEST_SEARCH_PARAM);
      if (!params.has("workspaceId") && request) {
        const requestSearch = requestWorkspaceSearch(request);
        if (requestSearch) {
          navigate(buildWorkspaceChatsPath(), requestSearch);
          return;
        }
      }
      navigate(buildWorkspaceChatsPath(), params.toString() || undefined);
    },
    [navigate, search],
  );

  async function runRequestAction(label: string, action: () => Promise<void>) {
    setRequestBusyAction(label);
    setRequestActionError(null);
    try {
      await action();
      await requestsQuery.refetch();
    } catch (error) {
      setRequestActionError(error instanceof Error ? error.message : String(error));
    } finally {
      setRequestBusyAction(null);
    }
  }

  function claimRequest(request: WorkspaceRequest) {
    void runRequestAction("Claiming request and opening chat...", async () => {
      await runAction({
        action: "center.workspace.requests.claim",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      });
      const result = (await runAction({
        action: "center.workspace.requests.open",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { sessionId?: string };
      if (!result.sessionId || result.sessionId.trim() === "") {
        throw new Error("Couldn't open the collaboration chat for this request.");
      }
      setSelectedRequestId(null);
      setSelectedSessionId(result.sessionId);
      navigate(buildWorkspaceChatsPath(result.sessionId), requestWorkspaceSearch(request));
    });
  }

  function openRequestChat(request: WorkspaceRequest) {
    void runRequestAction("Opening chat...", async () => {
      const result = (await runAction({
        action: "center.workspace.requests.open",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { sessionId?: string };
      if (!result.sessionId || result.sessionId.trim() === "") {
        throw new Error("Couldn't open the collaboration chat for this request.");
      }
      setSelectedRequestId(null);
      setSelectedSessionId(result.sessionId);
      navigate(buildWorkspaceChatsPath(result.sessionId), requestWorkspaceSearch(request));
    });
  }

  function openRequestDocumentCopy(request: WorkspaceRequest) {
    void runRequestAction("Preparing editable copy...", async () => {
      const result = (await runAction({
        action: "center.workspace.collaboration.prepareDocumentBranches",
        opts: { requestId: request.id, workspaceId: request.workspaceId },
      })) as { documentBranches?: PreparedDocumentBranchLink[] };
      const preparedBranches = result.documentBranches ?? [];
      rememberPreparedDocumentBranches(preparedBranches);
      const branch = preparedBranches[0];
      if (!branch?.documentId || !branch.branchId) {
        throw new Error("No editable document copy was prepared for this request.");
      }
      navigate(
        buildWorkspaceDocumentsPath(branch.documentId),
        replaceWorkspaceDocumentsBranchSearch(requestWorkspaceSearch(request), branch.branchId),
      );
    });
  }

  function openRequestReviewBranch(branch: WorkspaceDocumentBranch) {
    navigate(
      buildWorkspaceDocumentsPath(branch.documentId),
      replaceWorkspaceDocumentsBranchSearch(
        selectedRequest ? requestWorkspaceSearch(selectedRequest) : "",
        branch.id,
      ),
    );
  }

  const handleStartNewConversation = useCallback(() => {
    closeActiveStream(true);
    setIsDraftSession(true);
    setSelectedRequestId(null);
    setRequestActionError(null);
    setActivePresetId(null);
    setPresetDemoStatusText(null);
    setLiveThreadId(null);
    setSelectedSessionId(null);
    setComposerAttachments([]);
    setAttachmentUploadQueue([]);
    setComposerAttachmentDraftId(crypto.randomUUID());
    setPendingUserMessage(null);
    setFailedSend(null);
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    setComposerValue("");
    setComposerErrorText(null);
    setComposerStatusText(null);
    setComposerModel(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
    setEnabledToolNames(defaultWorkspaceAgentToolNames());
    setAgentSidebarMode("details");
    navigateToSurface(buildSurfacePath(), surfaceSessionSearch);
  }, [
    buildSurfacePath,
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    closeActiveStream,
    navigateToSurface,
    surfaceSessionSearch,
  ]);

  useEffect(() => {
    if (
      surface !== "chats" ||
      !newConversationKey ||
      consumedNewConversationKeyRef.current === newConversationKey
    ) {
      return;
    }
    consumedNewConversationKeyRef.current = newConversationKey;
    handleStartNewConversation();
  }, [handleStartNewConversation, newConversationKey, surface]);

  const handleCreateBlankChat = useCallback(async (options?: { includeSubagentTools?: boolean }) => {
    if (isCreatingBlankChat) {
      return;
    }
    closeActiveStream(true);
    setIsCreatingBlankChat(true);
    setIsDraftSession(false);
    setSelectedRequestId(null);
    setRequestActionError(null);
    setActivePresetId(null);
    setPresetDemoStatusText(null);
    setLiveThreadId(null);
    setPendingUserMessage(null);
    setFailedSend(null);
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    setComposerValue("");
    setComposerAttachments([]);
    setAttachmentUploadQueue([]);
    setComposerAttachmentDraftId(crypto.randomUUID());
    setComposerErrorText(null);
    setComposerStatusText(null);
    setAgentSidebarMode("details");
    const nextToolNames = defaultWorkspaceAgentToolNames({
      includeSubagentTools: options?.includeSubagentTools === true,
    });
    setEnabledToolNames(nextToolNames);
    try {
      const response = (await runAction({
        action: "center.workspace.assistant.create",
        opts: {
          title: "New chat",
          model: composerModel,
          toolNames: nextToolNames,
          launchSurface: "chat",
          workspaceContext: workspaceContext ?? undefined,
        },
      })) as WorkspaceAssistantCreateResponse;
      await listQuery.refetch();
      const threadId = response.threads?.[0]?.id?.trim();
      if (!threadId) {
        throw new Error("New chat was created, but no chat id was returned.");
      }
      setSelectedSessionId(threadId);
      const storedSettings = readStoredAgentComposerSettings();
      writeStoredAgentComposerSettings({
        ...storedSettings,
        toolNamesByKey: {
          ...(storedSettings.toolNamesByKey ?? {}),
          [agentComposerSettingsToolKey({ presetId: null, sessionId: threadId })]: nextToolNames,
        },
      });
      navigateToSurface(buildWorkspaceChatsPath(threadId), "");
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to create a new chat.";
      setComposerErrorText(message);
      setComposerStatusText(message);
    } finally {
      setIsCreatingBlankChat(false);
    }
  }, [
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    closeActiveStream,
    composerModel,
    isCreatingBlankChat,
    listQuery,
    navigateToSurface,
    workspaceContext,
  ]);

  const handleSelectPreset = useCallback(
    (preset: WorkspaceAgentEntryPreset) => {
      closeActiveStream(true);
      setIsDraftSession(true);
      setSelectedRequestId(null);
      setRequestActionError(null);
      setActivePresetId(preset.id);
      setPresetDemoStatusText(
        `${preset.label} loaded. Tools: ${preset.tools.map((tool) => tool.name).join(", ")}.`,
      );
      setLiveThreadId(null);
      setSelectedSessionId(null);
      setComposerAttachments([]);
      setAttachmentUploadQueue([]);
      setComposerAttachmentDraftId(crypto.randomUUID());
      setPendingUserMessage(null);
      setFailedSend(null);
      clearStreamingTextState();
      clearStreamingArtifacts();
      clearStreamingToolCalls();
      setComposerValue(preset.composerPrompt);
      setComposerErrorText(null);
      setComposerStatusText("Configuration loaded.");
      setComposerModel(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
      setEnabledToolNames(uniqueToolNames(preset.tools));
      setAgentSidebarMode("settings");
      navigateToSurface(buildSurfacePath(), surfaceSessionSearch);
    },
    [
      buildSurfacePath,
      clearStreamingArtifacts,
      clearStreamingTextState,
      clearStreamingToolCalls,
      closeActiveStream,
      navigateToSurface,
      surfaceSessionSearch,
    ],
  );

  const handleRunQueryShowcase = useCallback(async (): Promise<boolean> => {
    if (isSubmitting || isStreaming || isRunningPresetDemo) {
      return false;
    }
    setIsRunningPresetDemo(true);
    setPresetDemoStatusText("Creating query demo...");
    setComposerErrorText(null);
    try {
      const response = (await runAction({
        action: "center.workspace.agentPresets.queryShowcase",
        opts: {
          presetId: "dashboard-query",
          force: true,
        },
      })) as WorkspaceAgentPresetShowcaseResponse;
      setIsDraftSession(false);
      setActivePresetId(null);
      setComposerAttachments([]);
      setAttachmentUploadQueue([]);
      setComposerAttachmentDraftId(crypto.randomUUID());
      setPendingUserMessage(null);
      clearStreamingTextState();
      clearStreamingArtifacts();
      clearStreamingToolCalls();
      setComposerValue("");
      setComposerStatusText("Query demo ready.");
      setPresetDemoStatusText(
        response.result?.status === "complete" ? "Query demo ready." : "Query demo finished.",
      );
      await listQuery.refetch();
      if (response.chatId) {
        setSelectedSessionId(response.chatId);
        navigateToSurface(buildSurfacePath(response.chatId), surfaceSessionSearch);
      }
      return true;
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to create the query demo.";
      setPresetDemoStatusText(message);
      setComposerErrorText(message);
      return false;
    } finally {
      setIsRunningPresetDemo(false);
    }
  }, [
    buildSurfacePath,
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    isRunningPresetDemo,
    isStreaming,
    isSubmitting,
    listQuery,
    navigateToSurface,
    surfaceSessionSearch,
  ]);

  const handleSelectPresetFromModal = useCallback(
    (preset: WorkspaceAgentEntryPreset) => {
      handleSelectPreset(preset);
      newAgentModal.close();
    },
    [handleSelectPreset, newAgentModal.close],
  );

  const handleRunQueryShowcaseFromModal = useCallback(async () => {
    const ok = await handleRunQueryShowcase();
    if (ok) {
      newAgentModal.close();
    }
  }, [handleRunQueryShowcase, newAgentModal.close]);

  const processComposerAttachmentUploads = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || isSubmitting || isStreaming) {
        return;
      }
      for (const file of files) {
        const segment = file.name.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? file.name;
        const fileName = normalizeWorkspaceUploadPath(
          `${composerAttachmentFolder}/${segment}`,
          file.name,
        );
        if (!fileName) {
          continue;
        }
        const queueId = crypto.randomUUID();
        setAttachmentUploadQueue((current) => [
          ...current,
          {
            id: queueId,
            fileName: splitWorkspaceFilePath(fileName).base,
            progress: null,
            status: "uploading",
          },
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
            setAttachmentUploadQueue((current) =>
              current.map((item) => (item.id === queueId ? { ...item, progress: fraction } : item)),
            );
          });
          const completed = (await runAction({
            action: "center.workspace.files.completeUpload",
            opts: upload.encryption
              ? {
                  fileId: prep.fileId,
                  encryption: upload.encryption,
                }
              : {
                  fileId: prep.fileId,
                },
          })) as WorkspaceFileListEntry;
          const attachment: ComposerAttachment = {
            ...completed,
            kind: "file",
            updatedAt: new Date().toISOString(),
          };
          setComposerAttachments((current) =>
            current.some((entry) => entry.id === attachment.id) ? current : [...current, attachment],
          );
          setAttachmentUploadQueue((current) =>
            current.map((item) =>
              item.id === queueId ? { ...item, status: "done" as const, progress: 1 } : item,
            ),
          );
          window.setTimeout(() => {
            setAttachmentUploadQueue((current) => current.filter((item) => item.id !== queueId));
          }, 2200);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          setAttachmentUploadQueue((current) =>
            current.map((item) =>
              item.id === queueId ? { ...item, status: "error" as const, errorMessage } : item,
            ),
          );
          window.setTimeout(() => {
            setAttachmentUploadQueue((current) => current.filter((item) => item.id !== queueId));
          }, 8000);
        }
      }
    },
    [composerAttachmentFolder, isStreaming, isSubmitting],
  );

  const handleComposerAttachmentFiles = useCallback(
    (files: File[]) => {
      if (files.length > 0) {
        void processComposerAttachmentUploads(files);
      }
    },
    [processComposerAttachmentUploads],
  );

  const handleComposerAttachmentFileIds = useCallback(
    (fileIds: string[]) => {
      const uniqueFileIds = [...new Set(fileIds.map((id) => id.trim()).filter(Boolean))];
      if (uniqueFileIds.length === 0 || isSubmitting || isStreaming) {
        return;
      }
      void (async () => {
        try {
          const response = (await runAction({
            action: "center.workspace.files.list",
            opts: {},
          })) as WorkspaceFilesPayload;
          const filesById = new Map((response.files ?? []).map((file) => [file.id, file] as const));
          const attachments = uniqueFileIds.flatMap((fileId): ComposerAttachment[] => {
            const file = filesById.get(fileId);
            if (!file) {
              return [];
            }
            return [{ ...file, kind: "file" }];
          });
          if (attachments.length === 0) {
            setComposerErrorText("No dropped workspace files could be attached.");
            return;
          }
          setComposerAttachments((current) => {
            const existingIds = new Set(current.map((attachment) => attachment.id));
            const next = attachments.filter((attachment) => !existingIds.has(attachment.id));
            return next.length > 0 ? [...current, ...next] : current;
          });
          const missingCount = uniqueFileIds.length - attachments.length;
          setComposerErrorText(
            missingCount > 0
              ? `${missingCount} dropped workspace file${missingCount === 1 ? "" : "s"} could not be found.`
              : null,
          );
        } catch (error) {
          setComposerErrorText(error instanceof Error ? error.message : String(error));
        }
      })();
    },
    [isStreaming, isSubmitting],
  );

  const handleAddComposerAttachment = useCallback((attachment: ComposerAttachment) => {
    setComposerAttachments((current) =>
      current.some((entry) => entry.id === attachment.id) ? current : [...current, attachment],
    );
  }, []);

  const handleUpdateComposerAttachment = useCallback((attachment: ComposerAttachment) => {
    setComposerAttachments((current) =>
      current.map((entry) => (entry.id === attachment.id ? attachment : entry)),
    );
  }, []);

  const handleRemoveComposerAttachment = useCallback((attachmentId: string) => {
    setComposerAttachments((current) => current.filter((attachment) => attachment.id !== attachmentId));
  }, []);

  const handleSubmitComposer = useCallback(async (request?: string | AgentComposerSubmitRequest) => {
    const requestOptions: AgentComposerSubmitRequest =
      typeof request === "string" ? { messageOverride: request } : request ?? {};
    const retryFailedSend = requestOptions.retryFailedSend ?? null;
    const messageOverride = retryFailedSend?.message ?? requestOptions.messageOverride;
    const hasMessageOverride = typeof messageOverride === "string";
    const editFromMessageId = retryFailedSend?.editFromMessageId ?? requestOptions.editFromMessageId;
    const resumeExistingLastUserMessage =
      retryFailedSend?.resumeExistingLastUserMessage ?? requestOptions.resumeExistingLastUserMessage ?? false;
    const hasPendingAttachmentUploads = attachmentUploadQueue.some(
      (item) => item.status === "uploading",
    );
    const submittedAttachments =
      retryFailedSend?.submittedAttachments ?? (hasMessageOverride ? [] : composerAttachments);
    const generatedMessage =
      retryFailedSend?.generatedMessage ??
      generateMessage({
        text: hasMessageOverride ? messageOverride : composerValue,
        attachments: submittedAttachments,
      });
    const message = retryFailedSend?.message ?? generatedMessage.message;
    if (
      message.trim() === "" ||
      isStreaming ||
      isSubmitting ||
      (!hasMessageOverride && !retryFailedSend && hasPendingAttachmentUploads)
    ) {
      return;
    }
    const existingThreadId = retryFailedSend?.threadId ?? selectedSession?.id;
    const previousDraftId = retryFailedSend?.previousDraftId ?? composerAttachmentDraftId;
    const parsedCreditLimit =
      composerCreditLimitUsd.trim() === "" ? null : Number(composerCreditLimitUsd);
    const conversationCreditLimitUsd =
      parsedCreditLimit != null && Number.isFinite(parsedCreditLimit) && parsedCreditLimit >= 0
        ? parsedCreditLimit
        : undefined;
    const workspaceCreditLimitUsd = conversationCreditLimitUsd;
    const isRequestConversation = selectedSession?.kind === "workspace_request";
    const isHumanConversation = isRequestConversation || isHumanCollaborationSession(selectedSession);
    setIsSubmitting(true);
    if (!retryFailedSend) {
      setFailedSend(null);
    }
    setComposerErrorText(null);
    setComposerStatusText(isHumanConversation ? "Sending..." : "Starting...");
    clearStreamingTextState();
    clearStreamingArtifacts();
    clearStreamingToolCalls();
    const pendingParticipants = resolveConversationParticipants(selectedSession);
    const pendingHumanParticipant = findViewerHumanParticipant(pendingParticipants, clerkUserId);
    if (!editFromMessageId) {
      setPendingUserMessage({
        id: `pending-user-${Date.now()}`,
        role: "user",
        text: message,
        createdAt: new Date().toISOString(),
        participantId: pendingHumanParticipant?.id,
        participantLabel: pendingHumanParticipant?.label,
        participantKind: pendingHumanParticipant?.kind,
        artifacts: generatedMessage.artifacts,
        metadata: generatedMessage.metadata,
      });
    } else {
      setPendingUserMessage(null);
    }
    if (!hasMessageOverride && !retryFailedSend) {
      setComposerValue("");
      setComposerAttachments([]);
      setComposerAttachmentDraftId(crypto.randomUUID());
    }
    const retryStateForFailedStart: FailedSendState = {
      id: retryFailedSend?.id ?? `failed-send-${Date.now()}`,
      threadId: existingThreadId,
      message,
      generatedMessage,
      submittedAttachments,
      previousDraftId,
      editFromMessageId,
      resumeExistingLastUserMessage,
      errorText: "",
      createdAt: retryFailedSend?.createdAt ?? new Date().toISOString(),
    };
    activeAssistantRetryRef.current = isHumanConversation ? null : retryStateForFailedStart;

    try {
      if (isHumanConversation) {
        if (isRequestConversation) {
          await runAction({
            action: "center.workspace.requests.sendMessage",
            opts: {
              sessionId: existingThreadId,
              message,
            },
          });
          setIsDraftSession(false);
          setFailedSend(null);
          setComposerStatusText(null);
          setComposerErrorText(null);
          await listQuery.refetch();
          setPendingUserMessage(null);
          return;
        }
        await runAction({
          action: "center.workspace.collaboration.sendMessage",
          opts: {
            sessionId: existingThreadId,
            message,
            artifacts: generatedMessage.artifacts,
            messageMetadata: generatedMessage.metadata,
          },
        });
        setIsDraftSession(false);
        setFailedSend(null);
        setComposerStatusText(null);
        setComposerErrorText(null);
        await listQuery.refetch();
        setPendingUserMessage(null);
        return;
      }
      await warmSharedActionStreamWs(resolvePhase1ActionEndpointUrl());
      const raw = (await runAction({
        action: "center.workspace.assistant.send",
        opts: {
          threadId: existingThreadId,
          message,
          attachmentFileIds: generatedMessage.attachmentFileIds,
          entityAttachments: generatedMessage.entityAttachments,
          artifacts: generatedMessage.artifacts,
          messageMetadata: generatedMessage.metadata,
          model: composerModel,
          presetId: effectivePresetId ?? undefined,
          toolNames: enabledToolNames,
          workspaceCreditLimitUsd,
          conversationCreditLimitUsd,
          workspaceContext: workspaceContext ?? undefined,
          replaceFromMessageId: editFromMessageId,
          resumeExistingLastUserMessage,
        },
      })) as WorkspaceAssistantSendResponse;
      if (!raw.thread?.id || !raw.sid || raw.sid.trim() === "") {
        throw new Error("Assistant did not return a live stream id.");
      }
      setIsDraftSession(false);
      setActivePresetId(null);
      setPresetDemoStatusText(null);
      setLiveThreadId(raw.thread.id);
      setSelectedSessionId(raw.thread.id);
      setFailedSend(null);
      activeAssistantRetryRef.current = {
        ...retryStateForFailedStart,
        threadId: raw.thread.id,
        editFromMessageId: undefined,
        resumeExistingLastUserMessage: true,
      };
      navigateToSurface(buildSurfacePath(raw.thread.id), assistantStreamSearch(raw.sid, raw.wsPath));
      attachAssistantStream(raw.sid, raw.wsPath);
      void listQuery.refetch();
    } catch (error) {
      const messageText =
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : isHumanConversation
            ? "Unable to send the message."
            : "Unable to start the assistant turn.";
      setPendingUserMessage(null);
      setLiveThreadId(null);
      clearStreamingTextState();
      clearStreamingArtifacts();
      clearStreamingToolCalls();
      if (!hasMessageOverride && !retryFailedSend) {
        setComposerValue(message);
        setComposerAttachments(submittedAttachments);
        setComposerAttachmentDraftId(previousDraftId);
      }
      if (isRetryableSendError(error, messageText)) {
        setFailedSend({
          ...retryStateForFailedStart,
          errorText: messageText,
        });
      } else if (!retryFailedSend) {
        setFailedSend(null);
      }
      setComposerErrorText(messageText);
      setComposerStatusText(messageText);
      setIsStreaming(false);
    } finally {
      setIsSubmitting(false);
    }
  }, [
    attachAssistantStream,
    assistantStreamSearch,
    attachmentUploadQueue,
    clearStreamingArtifacts,
    clearStreamingTextState,
    clearStreamingToolCalls,
    composerAttachmentDraftId,
    composerAttachments,
    composerModel,
    composerCreditLimitUsd,
    composerValue,
    effectivePresetId,
    enabledToolNames,
    clerkUserId,
    isStreaming,
    isSubmitting,
    listQuery,
    navigateToSurface,
    selectedSession,
    selectedSession?.kind,
    selectedSession?.id,
    buildSurfacePath,
    workspaceContext,
  ]);

  const handleRetryFailedSend = useCallback(() => {
    if (!failedSend || isSubmitting || isStreaming) {
      return;
    }
    void handleSubmitComposer({ retryFailedSend: failedSend });
  }, [failedSend, handleSubmitComposer, isStreaming, isSubmitting]);

  const handleDismissFailedSend = useCallback(() => {
    setFailedSend(null);
  }, []);

  const handleRetryLastUserMessage = useCallback(
    (message: WorkspaceAgentSessionMessage) => {
      if (isSubmitting || isStreaming) {
        return;
      }
      void handleSubmitComposer({
        messageOverride: conversationMessageDisplayText(message),
        resumeExistingLastUserMessage: true,
      });
    },
    [handleSubmitComposer, isStreaming, isSubmitting],
  );

  const isUploadingComposerAttachments = attachmentUploadQueue.some(
    (item) => item.status === "uploading",
  );
  const agentsChromeBusy =
    isSubmitting || isStreaming || isRunningPresetDemo || isCreatingBlankChat || isUploadingComposerAttachments;
  const chatListItems = useMemo<ChatSurfaceListItem[]>(
    () =>
      surface === "chats"
        ? [
            ...requests.map((request) => ({ kind: "request" as const, request })),
            ...sessions.map((session) => ({ kind: "chat" as const, session })),
          ]
        : [],
    [requests, sessions, surface],
  );
  const agentsTopBarAction = useMemo(() => {
    if (variant !== "full" || surface !== "agents") {
      return null;
    }
    return (
      <WorkspaceButton
        appearance="secondaryOutline"
        type="button"
        onClick={() => newAgentModal.open()}
        disabled={agentsChromeBusy}
        style={{
          minWidth: "7.35rem",
          padding: "0.42rem 0.65rem",
          fontSize: "0.75rem",
          fontWeight: 700,
        }}
      >
        {surfaceLabels.newTitle}
      </WorkspaceButton>
    );
  }, [agentsChromeBusy, newAgentModal.open, surface, surfaceLabels.newTitle, variant]);
  useWorkspaceTopBarFilters(agentsTopBarAction);

  const settingsRoleEntityTypes = useMemo(
    () => ["center.chat"],
    [],
  );
  const settingsRoleContext = useMemo<AgentSettingsPanelProps>(
    () => ({
      model: composerModel,
      creditLimitUsd: composerCreditLimitUsd,
      availableTools: activeAvailableTools,
      enabledToolNames,
      isBusy: agentsChromeBusy,
      onModelChange: setComposerModel,
      onCreditLimitChange: setComposerCreditLimitUsd,
      onToggleTool: handleToggleTool,
      onBackToDetails: () => setAgentSidebarMode("details"),
    }),
    [
      activeAvailableTools,
      agentsChromeBusy,
      composerCreditLimitUsd,
      composerModel,
      enabledToolNames,
      handleToggleTool,
    ],
  );
  useWorkspaceEntityRoleViewRenderer<AgentSettingsPanelProps>({
    id: surface === "chats" ? "workspace.chats.settings" : "workspace.agents.settings",
    role: "settings",
    entityTypes: settingsRoleEntityTypes,
    render: (context) => {
      if (!hasAgentSettingsPanelContext(context)) {
        return null;
      }
      if (
        !context.entity.isNew &&
        selectedSession?.id &&
        context.entity.entityId &&
        context.entity.entityId !== selectedSession.id
      ) {
        return null;
      }
      return <AgentSettingsPanel {...context} />;
    },
  });

  useWorkspaceModalRenderer(
    newAgentModalId,
    useCallback(
      () => (
        <AgentNewAgentModal
          open={newAgentModal.isOpen}
          onClose={newAgentModal.close}
          presets={workspaceAgentConfigs}
          selectedPresetId={activePresetId}
          isBusy={agentsChromeBusy}
          demoStatusText={presetDemoStatusText}
          onSelectPreset={handleSelectPresetFromModal}
          onRunQueryShowcase={handleRunQueryShowcaseFromModal}
          onStartBlank={surface === "chats" ? (options) => void handleCreateBlankChat(options) : () => handleStartNewConversation()}
          showSubagentToolsOption={surface === "chats"}
          title={surfaceLabels.newTitle}
        />
      ),
      [
        activePresetId,
        agentsChromeBusy,
        handleRunQueryShowcaseFromModal,
        handleSelectPresetFromModal,
        handleCreateBlankChat,
        handleStartNewConversation,
        newAgentModalId,
        newAgentModal.close,
        newAgentModal.isOpen,
        presetDemoStatusText,
        surface,
        surfaceLabels.newTitle,
        workspaceAgentConfigs,
      ],
    ),
  );

  if (listQuery.isPending) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey={surface === "chats" ? "chats" : "agents"}
        initialSizes={[30, 70]}
        minWidths={[230, 360]}
        listTitle={surface === "chats" ? "Chats" : "Agents"}
        detailTitle={surface === "chats" ? "Conversation" : "Agent session"}
        label="Loading chats..."
      />
    );
  }

  if (listQuery.isError) {
    return (
      <WorkspaceListErrorState>
        {listQuery.error instanceof Error
          ? listQuery.error.message
          : "Unable to load chats."}
      </WorkspaceListErrorState>
    );
  }

  const agentSidebar =
    agentSidebarMode === "settings" ? (
      <WorkspaceEntityRoleView
        role="settings"
        entity={{
          entityType: "center.chat",
          entityId: selectedSession?.id ?? "",
          isNew: !selectedSession,
        }}
        context={settingsRoleContext}
        fallback={<AgentSettingsPanel {...settingsRoleContext} />}
      />
    ) : selectedSession ? (
      <AgentMetadataPanel
        session={selectedSession}
        nextMessageTools={activeNextMessageTools}
        navigate={navigate}
        surface={surface}
      />
    ) : (
      <AgentMetadataEmptyPanel surface={surface} />
    );

  if (surface === "chats" && variant === "compact") {
    return (
      <AgentConversation
        session={selectedSession}
        workspaceAgentConfigs={workspaceAgentConfigs}
        selectedPresetId={effectivePresetId}
        headerActions={headerActions}
        hideHeader={hideConversationHeader}
        pendingUserMessage={pendingUserMessage}
        streamingAssistantText={streamingAssistantText}
        streamingArtifacts={streamingArtifacts}
        streamingToolCalls={streamingToolCalls}
        isStreaming={isStreaming}
        isSubmitting={isSubmitting || isRunningPresetDemo}
        composerValue={composerValue}
        composerModel={composerModel}
        composerAttachments={composerAttachments}
        composerUploadQueue={attachmentUploadQueue}
        composerErrorText={composerErrorText}
        failedSend={failedSend}
        onComposerChange={setComposerValue}
        onComposerModelChange={setComposerModel}
        onComposerSubmit={handleSubmitComposer}
        onComposerStop={handleStopComposer}
        onRetryFailedSend={handleRetryFailedSend}
        onDismissFailedSend={handleDismissFailedSend}
        onRetryLastUserMessage={handleRetryLastUserMessage}
        onComposerCycleModel={handleCycleComposerModel}
        onOpenSettings={() => setAgentSidebarMode("settings")}
        onOpenDetails={() => setAgentSidebarMode("details")}
        onComposerAddAttachment={handleAddComposerAttachment}
        onComposerUpdateAttachment={handleUpdateComposerAttachment}
        onComposerRemoveAttachment={handleRemoveComposerAttachment}
        onComposerAttachmentFiles={handleComposerAttachmentFiles}
        onComposerAttachmentFileIds={handleComposerAttachmentFileIds}
        onLatestMessageViewed={handleLatestMessageViewed}
        navigate={navigate}
        surface={surface}
        composerFocusKey={`${initialComposerFocusKey ?? "chat"}:${selectedSession?.id ?? "draft"}`}
        focusComposerInsideModal
      />
    );
  }

  if (surface === "chats") {
    const selectedChatItemId = selectedRequest
      ? `request:${selectedRequest.id}`
      : selectedSession
        ? `chat:${selectedSession.id}`
        : null;

    return (
      <WorkspaceListDetailView
        storageKey="chats"
        initialSizes={[30, 70]}
        minWidths={[230, 360]}
        listHeader={
          <WorkspaceColumnHeader
            title="Chats"
            splitColumnSide="left"
            leading={<LuMessageSquare size={17} aria-hidden />}
            actions={
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="xs"
                onClick={() => newAgentModal.open()}
                disabled={agentsChromeBusy}
                aria-label="New chat"
                title="New chat"
                icon={<FiPlus aria-hidden />}
              />
            }
          />
        }
        items={chatListItems}
        getItemId={(item) => (item.kind === "request" ? `request:${item.request.id}` : `chat:${item.session.id}`)}
        getItemEntity={(item) =>
          item.kind === "chat"
            ? { entityType: "center.chat", entityId: item.session.id }
            : { entityType: "center.request", entityId: item.request.id }
        }
        getItemEntityLabel={(item) =>
          item.kind === "chat"
            ? conversationSessionDisplayTitle(item.session, surfaceLabels.untitled)
            : requestTitle(item.request)
        }
        getItemEntityPath={(item) =>
          item.kind === "chat" ? buildWorkspaceChatsPath(item.session.id) : buildWorkspaceChatsPath()
        }
        getItemEntityText={(item) =>
          item.kind === "chat"
            ? (() => {
                const message = latestVisibleConversationMessage(item.session.messages);
                return message ? conversationMessagePreviewText(message) : item.session.lastMessagePreview ?? undefined;
              })()
            : item.request.content
        }
        selectedItemId={selectedChatItemId}
        onSelectItem={(id) => {
          if (id.startsWith("request:")) {
            const requestId = id.slice("request:".length);
            const request = requestsById.get(requestId);
            if (selectedRequest?.id === requestId) {
              handleClearSelectedRequest(request);
              return;
            }
            if (request) {
              handleSelectRequest(request);
            }
            return;
          }
          if (id.startsWith("chat:")) {
            handleSelectSession(id.slice("chat:".length));
          }
        }}
        listSectionKey={(item) =>
          item.kind === "request"
            ? "requests"
            : `chat:${workspaceAgentSessionDaySectionKey(item.session)}`
        }
        listSectionLabel={(sectionKey) =>
          sectionKey === "requests"
            ? `Requests (${requests.length})`
            : formatWorkspaceAgentSessionDaySectionLabel(sectionKey.replace(/^chat:/, ""))
        }
        listEmpty={
          <WorkspaceColumnEmptyState
            icon={
              requestsQuery.isPending ? undefined : <LuMessageSquare size={22} aria-hidden />
            }
          >
            {requestsQuery.isPending ? "Loading requests..." : surfaceLabels.empty}
          </WorkspaceColumnEmptyState>
        }
        renderListItem={(item) => {
          if (item.kind === "request") {
            return <RequestListRow request={item.request} viewerClerkUserId={viewerClerkUserId} />;
          }
          const participants = conversationParticipantsForListRow(item.session, clerkUserId);
          const sessionTitle = conversationSessionDisplayTitle(item.session, surfaceLabels.untitled);
          const relativeUpdated = formatRelativeTime(item.session.updatedAt);
          const unread = isWorkspaceChatUnread(workspaceChatReadSnapshot(item.session));
          return (
            <WorkspaceListRow
              title={sessionTitle}
              titleText={sessionTitle}
              accessory={
                unread || participants.length > 0 ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                    {unread ? <WorkspaceChatUnreadDot /> : null}
                    {participants.length > 0 ? (
                      <ConversationParticipantAvatarStack participants={participants} size="xs" />
                    ) : null}
                  </span>
                ) : null
              }
              token={relativeUpdated}
              tokenTitle={relativeUpdated}
            />
          );
        }}
        rightEmpty={<WorkspaceListEmptyState>{surfaceLabels.select}</WorkspaceListEmptyState>}
        rightPanel={
          selectedRequest ? (
            <RequestDetail
              request={selectedRequest}
              viewerClerkUserId={viewerClerkUserId}
              reviewBranches={selectedRequestReviewBranches}
              branchesLoading={selectedRequestBranchesQuery.isLoading}
              busyAction={requestBusyAction}
              actionError={requestActionError}
              onClaim={() => claimRequest(selectedRequest)}
              onOpenChat={() => openRequestChat(selectedRequest)}
              onOpenCopy={() => openRequestDocumentCopy(selectedRequest)}
              onOpenBranch={openRequestReviewBranch}
            />
          ) : (
            <AgentConversationSidebarSplit sidebar={agentSidebar} surface={surface}>
              <AgentConversation
                session={selectedSession}
                workspaceAgentConfigs={workspaceAgentConfigs}
                selectedPresetId={effectivePresetId}
                pendingUserMessage={pendingUserMessage}
                streamingAssistantText={streamingAssistantText}
                streamingArtifacts={streamingArtifacts}
                streamingToolCalls={streamingToolCalls}
                isStreaming={isStreaming}
                isSubmitting={isSubmitting || isRunningPresetDemo}
                composerValue={composerValue}
                composerModel={composerModel}
                composerAttachments={composerAttachments}
                composerUploadQueue={attachmentUploadQueue}
                composerErrorText={composerErrorText}
                failedSend={failedSend}
                onComposerChange={setComposerValue}
                onComposerModelChange={setComposerModel}
                onComposerSubmit={handleSubmitComposer}
                onComposerStop={handleStopComposer}
                onRetryFailedSend={handleRetryFailedSend}
                onDismissFailedSend={handleDismissFailedSend}
                onRetryLastUserMessage={handleRetryLastUserMessage}
                onComposerCycleModel={handleCycleComposerModel}
                onOpenSettings={() => setAgentSidebarMode("settings")}
                onOpenDetails={() => setAgentSidebarMode("details")}
                onComposerAddAttachment={handleAddComposerAttachment}
                onComposerUpdateAttachment={handleUpdateComposerAttachment}
                onComposerRemoveAttachment={handleRemoveComposerAttachment}
                onComposerAttachmentFiles={handleComposerAttachmentFiles}
                onComposerAttachmentFileIds={handleComposerAttachmentFileIds}
                onLatestMessageViewed={handleLatestMessageViewed}
                navigate={navigate}
                surface={surface}
                composerFocusKey={
                  surface === "chats"
                    ? `${initialComposerFocusKey ?? "chat"}:${selectedSession?.id ?? "draft"}`
                    : undefined
                }
              />
            </AgentConversationSidebarSplit>
          )
        }
      />
    );
  }

  return (
    <>
      <WorkspaceListDetailView
        storageKey={surface}
        initialSizes={[30, 70]}
        minWidths={[230, 360]}
        listHeader={
          <WorkspaceColumnHeader
            title="Agents"
            splitColumnSide="left"
            leading={<LuBot size={17} aria-hidden />}
          />
        }
        items={sessions}
        getItemId={(session) => session.id}
        getItemEntity={(session) => ({ entityType: "center.chat", entityId: session.id })}
        getItemEntityLabel={(session) => conversationSessionDisplayTitle(session, surfaceLabels.untitled)}
        getItemEntityPath={(session) => buildSurfacePath(session.id)}
        getItemEntityText={(session) => {
          const message = latestVisibleConversationMessage(session.messages);
          return message ? conversationMessagePreviewText(message) : session.lastMessagePreview ?? undefined;
        }}
        selectedItemId={selectedSessionId}
        onSelectItem={handleSelectSession}
        listSectionKey={workspaceAgentSessionDaySectionKey}
        listSectionLabel={formatWorkspaceAgentSessionDaySectionLabel}
        listEmpty={<WorkspaceListEmptyState>{surfaceLabels.empty}</WorkspaceListEmptyState>}
        renderListItem={(session) => {
          const sessionTitle = conversationSessionDisplayTitle(session, surfaceLabels.untitled);
          const trigger = isHumanCollaborationSession(session) ? null : conversationTriggerDisplay(session);
          const metaText = conversationListMetaText({
            trigger,
            title: sessionTitle,
            fallback: session.status,
          });
          return (
            <WorkspaceListRow
              title={sessionTitle}
              titleText={sessionTitle}
              titleWeight={500}
              token={metaText}
              tokenTitle={trigger?.title ?? metaText}
            />
          );
        }}
        rightEmpty={<WorkspaceListEmptyState>{surfaceLabels.select}</WorkspaceListEmptyState>}
        rightPanel={
          <AgentConversationSidebarSplit
            sidebar={agentSidebar}
            surface={surface}
          >
            <AgentConversation
              session={selectedSession}
              workspaceAgentConfigs={workspaceAgentConfigs}
              selectedPresetId={effectivePresetId}
              pendingUserMessage={pendingUserMessage}
              streamingAssistantText={streamingAssistantText}
              streamingArtifacts={streamingArtifacts}
              streamingToolCalls={streamingToolCalls}
              isStreaming={isStreaming}
              isSubmitting={isSubmitting || isRunningPresetDemo}
              composerValue={composerValue}
              composerModel={composerModel}
              composerAttachments={composerAttachments}
              composerUploadQueue={attachmentUploadQueue}
              composerErrorText={composerErrorText}
              failedSend={failedSend}
              onComposerChange={setComposerValue}
              onComposerModelChange={setComposerModel}
              onComposerSubmit={handleSubmitComposer}
              onComposerStop={handleStopComposer}
              onRetryFailedSend={handleRetryFailedSend}
              onDismissFailedSend={handleDismissFailedSend}
              onRetryLastUserMessage={handleRetryLastUserMessage}
              onComposerCycleModel={handleCycleComposerModel}
              onOpenSettings={() => setAgentSidebarMode("settings")}
              onOpenDetails={() => setAgentSidebarMode("details")}
              onComposerAddAttachment={handleAddComposerAttachment}
              onComposerUpdateAttachment={handleUpdateComposerAttachment}
              onComposerRemoveAttachment={handleRemoveComposerAttachment}
              onComposerAttachmentFiles={handleComposerAttachmentFiles}
              onComposerAttachmentFileIds={handleComposerAttachmentFileIds}
              navigate={navigate}
              surface={surface}
              composerFocusKey={undefined}
              focusComposerInsideModal={variant === "compact"}
            />
          </AgentConversationSidebarSplit>
        }
    />
    </>
  );
}
