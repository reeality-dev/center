import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  memo,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  type ReactNode,
} from "react";
import {
  useActionQuery,
  useActionQueryCacheSnapshot,
  useActionQueryKey,
  useActionQueryRootKey,
} from "@center/center";
import { runAction } from "@center/center/action-client";
import { useQueryClient } from "@tanstack/react-query";
import {
  CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
  platformModelsEqual,
} from "@center/center/workspace/platformModelDiff";
import { SCHEDULE_DOCUMENT_TAG } from "@center/center/workspace/workspaceScheduleConstants";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  ProseMirrorStarterKit,
  createProseMirrorMarkdownHighlightExtension,
  useProseMirrorEditor,
  type ProseMirrorEditor as Editor,
} from "@center/prosemirror";
import { Mark, mergeAttributes } from "@tiptap/core";
import Link from "@tiptap/extension-link";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  WorkspaceFormField as WorkspaceFormFieldControl,
  WorkspaceTextInput,
} from "@/core/components/FormField.js";
import {
  FiAlertCircle,
  FiCheck,
  FiDownload,
  FiFileText,
  FiGitMerge,
  FiMenu,
  FiMessageCircle,
  FiPlus,
  FiX,
} from "react-icons/fi";
import { LuHistory, LuPanelLeft, LuPanelRight } from "react-icons/lu";
import { openclawStreamsWsUrlFromActionUrl, resolvePhase1ActionEndpointUrl } from "../../phase1WebEnv.js";

import {
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  readWorkspaceDocumentTagsFromSearch,
  readWorkspaceDocumentsDateRangeFromSearch,
  readWorkspaceDocumentsBranchIdFromSearch,
  readWorkspaceDocumentsStatusFromSearch,
  replaceWorkspaceDocumentsBranchSearch,
  replaceWorkspaceDocumentsFilterSearch,
  type WorkspaceDocumentsOpenMode,
  type WorkspaceDocumentsStatusFilter,
} from "./parseWorkspacePath.js";
import { WorkspaceFormDialog } from "./WorkspaceFormDialog.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { getWorkspaceEditorCursorOverlayPosition } from "./WorkspaceEditorOverlays.js";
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
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import {
  createWorkspaceDocumentEmbed,
  WorkspaceDocumentEmbedInspector,
  WorkspaceDocumentEmbedLibrary,
  type WorkspaceDocumentEmbed,
  type WorkspaceDocumentEmbedType,
} from "./WorkspaceDocumentEmbeds.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import { WorkspaceDockLayout } from "./WorkspaceDockLayout.js";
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
import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import {
  ContentContextItem,
  ContentInnerContent,
  ContentView,
  DocumentsInspectorDockedChrome,
  DocumentView,
  WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceColumnEmptyState,
  WorkspaceColumnHeader,
  WorkspaceGridColumn,
  WORKSPACE_LIST_ITEM_SECONDARY_STYLE,
  WorkspaceListDetailLoadingState,
  WorkspaceListItem,
  WorkspaceListRow,
  WorkspaceListView,
} from "./WorkspaceUiPrimitives.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceSearchSessionPanel } from "./WorkspaceSearchSessionPanel.js";
import {
  useWorkspaceColumnControls,
  useWorkspaceTopBarFilters,
} from "./WorkspaceLayout.js";
import {
  useWorkspaceEditorUndoScope,
  useWorkspaceUndoScope,
} from "./WorkspaceUndoContext.js";
import {
  useRegisterWorkspaceVisibleEntities,
  useWorkspaceAssistantContext,
} from "./WorkspaceAssistantContext.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { WorkspaceDocumentsDateFilter } from "./WorkspaceDocumentsDateFilter.js";
import {
  WorkspaceProtectedFieldGate,
  useWorkspaceProtectedFieldAccess,
} from "./WorkspaceProtectedFields.js";
import { workspaceDocumentWordNavigation } from "./workspaceDocumentWordNavigation.js";
import {
  formatWorkspaceDate,
  formatWorkspaceDocumentMonthSectionLabel,
  resolveWorkspaceDocumentTimeIso,
  sortWorkspaceDocumentsForDisplay,
  workspaceDocumentMatchesLocalDateRange,
  workspaceDocumentMonthSectionKey,
} from "./workspaceDocumentTime.js";
import {
  WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
  WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VALUE,
} from "./workspaceInsets.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceDocumentAttachmentsSection } from "./WorkspaceDocumentAttachments.js";
import {
  WorkspaceEntityContextRows,
  type WorkspaceEntityContextView,
} from "./WorkspaceEntityContextViews.js";
import {
  buildWorkspaceEntitySelectionItem,
  readWorkspaceEntityDragData,
  WORKSPACE_ENTITY_DRAG_MIME,
  type WorkspaceEntityReference as WorkspaceBoundaryEntityReference,
} from "./WorkspaceEntityBoundary.js";
import {
  collectWorkspaceDockItemIds,
  createWorkspaceDockLeaf,
  filterWorkspaceDockLayout,
  readFirstWorkspaceDockItemId,
  removeWorkspaceDockItem,
  updateWorkspaceDockSplitSizes,
  type WorkspaceDockLayoutNode,
} from "./workspaceDockLayoutModel.js";
import {
  clearLegacyStoredDocumentsData,
  createDefaultWorkspaceDocumentForm,
  createDefaultWorkspaceDocumentModel,
  createDefaultWorkspaceDocumentSchedule,
  DEFAULT_DOCUMENTS,
  displayableDocumentTags,
  DOCUMENT_REVISION_BATCH_SIZE,
  DOCUMENTS_EDITOR_SCROLL_STORAGE_PREFIX,
  FORM_DOCUMENT_TAG,
  isFormDocument,
  isItemDocument,
  isModelDocument,
  isPlainJsonObject,
  isScheduleDocument,
  ITEM_DOCUMENT_TAG,
  MODEL_DOCUMENT_TAG,
  normalizeDocumentTags,
  normalizeItemTitleSeed,
  normalizeWorkspaceDocument,
  normalizeWorkspaceDocumentsLayout,
  normalizeWorkspaceDocumentsList,
  nowIso,
  PERSIST_SAVE_DEBOUNCE_MS,
  PERSIST_SAVED_VISIBLE_MS,
  readCachedWorkspaceDocumentsInitialState,
  readWorkspaceFormFields,
  readWorkspaceFormRequiredKeys,
  readWorkspaceFormTitle,
  sanitizeWorkspaceDocumentBodyHtml,
  serializeWorkspaceDocumentsContent,
  serializeWorkspaceDocumentsState,
  summarizeDocumentBodyHtml,
  type WorkspaceDocument,
  type WorkspaceDocumentBranch,
  type WorkspaceDocumentBranchesActionResponse,
  type WorkspaceDocumentComment,
  type WorkspaceDocumentConnection,
  type WorkspaceDocumentForm,
  type WorkspaceDocumentFormSubmission,
  type WorkspaceDocumentRevisionActionResponse,
  type WorkspaceDocumentRevisionSummary,
  type WorkspaceDocumentRevisionsActionResponse,
  type WorkspaceDocumentSchedule,
  type WorkspaceDocumentsActionResponse,
  type WorkspaceDocumentsHistoryActionResponse,
  type WorkspaceDocumentsRemoteChange,
} from "./workspaceDocumentsModel.js";
import {
  WorkspaceDocumentContextToolbar,
  WorkspaceDocumentTagChip,
} from "./workspaceDocumentsTagUi.js";
import {
  WorkspaceDocumentHeaderMetaContextRow,
  workspaceDocumentEntityType,
  type WorkspaceDocumentEntityContext,
} from "./workspaceDocumentsEntityContext.js";
import { renderWorkspaceFormInput } from "./workspaceDocumentsFormInput.js";
import { WorkspaceDocumentScheduleRow } from "./workspaceDocumentsScheduleUi.js";
import {
  buildDocumentComponentHref,
  buildDocumentDocumentHref,
  buildDocumentSearchSessionHref,
  parseDocumentComponentHref,
  parseDocumentDocumentHref,
  parseDocumentSearchSessionHref,
} from "./workspaceDocumentsLinkHelpers.js";
import {
  addWorkspaceDocumentConnection,
  documentConnectionFromEntityDrop,
  inferredWorkspaceDocumentConnections,
  removeWorkspaceDocumentConnection,
  workspaceConnectionMatchesEntity,
} from "./workspaceDocumentsConnectionsModel.js";
import { WorkspaceDocumentConnectionsPanel } from "./workspaceDocumentsConnectionsUi.js";

export type { WorkspaceDocument } from "./workspaceDocumentsModel.js";

type CenterWorkspaceDocumentsProps = {
  documentId?: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
  suppressRouteFallbackNavigation?: boolean;
  surface?: "default" | "routeHelp";
};


type DocumentsSelectionPayload = {
  documentId: string;
  from: number;
  to: number;
  text: string;
};

const DOCUMENT_MODAL_DOCUMENT_ID_PARAM = "documentId";
const DOCUMENT_MODAL_EMBED_ID_PARAM = "embedId";
const DOCUMENT_MODAL_LINK_TARGET_ID_PARAM = "targetDocumentId";
const DOCUMENT_MODAL_SELECTION_DOCUMENT_ID_PARAM = "selectionDocumentId";
const DOCUMENT_MODAL_SELECTION_FROM_PARAM = "selectionFrom";
const DOCUMENT_MODAL_SELECTION_TO_PARAM = "selectionTo";
const DOCUMENT_MODAL_SELECTION_TEXT_PARAM = "selectionText";
const DOCUMENT_MODAL_SELECTION_PARAM_KEYS = [
  DOCUMENT_MODAL_SELECTION_DOCUMENT_ID_PARAM,
  DOCUMENT_MODAL_SELECTION_FROM_PARAM,
  DOCUMENT_MODAL_SELECTION_TO_PARAM,
  DOCUMENT_MODAL_SELECTION_TEXT_PARAM,
] as const;
const DOCUMENT_ARCHIVE_MODAL_PARAM_KEYS = [DOCUMENT_MODAL_DOCUMENT_ID_PARAM] as const;
const DOCUMENT_EMBED_REMOVAL_MODAL_PARAM_KEYS = [
  DOCUMENT_MODAL_EMBED_ID_PARAM,
  ...DOCUMENT_MODAL_SELECTION_PARAM_KEYS,
] as const;
const DOCUMENT_LINK_REMOVAL_MODAL_PARAM_KEYS = [
  DOCUMENT_MODAL_LINK_TARGET_ID_PARAM,
  ...DOCUMENT_MODAL_SELECTION_PARAM_KEYS,
] as const;

function workspaceDocumentSelectionModalParams(selection: DocumentsSelectionPayload) {
  return {
    [DOCUMENT_MODAL_SELECTION_DOCUMENT_ID_PARAM]: selection.documentId,
    [DOCUMENT_MODAL_SELECTION_FROM_PARAM]: selection.from,
    [DOCUMENT_MODAL_SELECTION_TO_PARAM]: selection.to,
    [DOCUMENT_MODAL_SELECTION_TEXT_PARAM]: selection.text,
  };
}

function readWorkspaceDocumentSelectionFromModal(getParam: (key: string) => string | null) {
  const documentId = getParam(DOCUMENT_MODAL_SELECTION_DOCUMENT_ID_PARAM)?.trim() ?? "";
  const from = Number(getParam(DOCUMENT_MODAL_SELECTION_FROM_PARAM));
  const to = Number(getParam(DOCUMENT_MODAL_SELECTION_TO_PARAM));
  const text = getParam(DOCUMENT_MODAL_SELECTION_TEXT_PARAM) ?? "";
  if (!documentId || !Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to < from) {
    return null;
  }
  return { documentId, from, to, text };
}

type DocumentsInlineItemCreator = {
  selection: DocumentsSelectionPayload;
  position: EditorToolbarPosition;
};

type DocumentsCommentDraft = {
  selection: DocumentsSelectionPayload;
  position: EditorToolbarPosition;
};

type DocumentsSearchCommandRange = {
  from: number;
  to: number;
  textFrom: number;
  textTo: number;
  query: string;
  typedCommand: string;
};

type DocumentsSearchSessionSource = {
  title: string;
  url: string;
  note: string;
};

type DocumentsSearchSessionResult = {
  summary: string;
  sources: DocumentsSearchSessionSource[];
};

type DocumentsSearchDialogState = {
  range: DocumentsSearchCommandRange | null;
  query: string;
  sourceSelectionText: string | null;
  triggerEntityType?: string;
  triggerEntityId?: string;
};

type DocumentsSlashCommandState = {
  command: DocumentsSearchCommandRange;
  position: EditorToolbarPosition;
};

type DocumentsWorkspaceSlashCommandState = {
  match: WorkspaceSlashCommandMatch;
  position: EditorToolbarPosition;
};

type DocumentsEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: EditorToolbarPosition;
};

type DocumentsHoveredItemLink = {
  documentId: string;
  title: string;
  previewText: string;
  position: EditorToolbarPosition;
};

type DocumentsEntityCard = {
  entity: {
    entityType: string;
    entityId: string;
    revisionId?: string;
  };
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type DocumentsHoveredEditorReference =
  | {
      kind: "entity";
      entityType: string;
      entityId: string;
      title: string;
      subtitle?: string;
      path?: string;
      position: EditorToolbarPosition;
    }
  | {
      kind: "slash-command";
      command: WorkspaceSlashCommandEntry;
      position: EditorToolbarPosition;
    };

type WorkspaceDocumentOpenGesture = {
  altKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
};

function documentColumnModeFromGesture(
  event?: WorkspaceDocumentOpenGesture | null,
): WorkspaceDocumentsOpenMode {
  void event;
  return "replace";
}

function applyDocumentColumnLayout(
  currentLayout: WorkspaceDockLayoutNode<string> | null,
  targetDocumentId: string,
): WorkspaceDockLayoutNode<string> {
  void currentLayout;
  return createWorkspaceDockLeaf(targetDocumentId);
}

type DocumentsEditorHandle = {
  linkSelectionToComponent: (selection: DocumentsSelectionPayload, componentId: string) => boolean;
  linkSelectionToHref: (selection: DocumentsSelectionPayload, href: string) => boolean;
  unlinkComponentSelection: (selection: DocumentsSelectionPayload) => boolean;
  unlinkSelection: (selection: DocumentsSelectionPayload) => boolean;
};

type DocumentsInspectorView =
  | { type: "main" }
  | { type: "searchSession"; sessionId: string }
  | { type: "componentLibrary"; selection: DocumentsSelectionPayload }
  | {
      type: "embed";
      documentId: string;
      embedId: string;
      /** When set, "Back" returns to the component template grid instead of the main inspector. */
      componentLibraryReturnSelection?: DocumentsSelectionPayload;
    };


const mutedTextStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.7rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  outline: "none",
};

const editorRootStyle: CSSProperties = {
  width: "100%",
  flex: 1,
  minHeight: "100%",
  display: "flex",
  flexDirection: "column",
};

const editorFrameStyle: CSSProperties = {
  position: "relative",
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
};

const editorSelectionToolbarStyle: CSSProperties = {
  position: "absolute",
  zIndex: 20,
  display: "inline-flex",
  alignItems: "center",
  gap: "0.12rem",
  padding: "0.28rem 0.4rem",
  border: "1px solid color-mix(in srgb, var(--center-brand-purple) 30%, var(--workspace-border-strong))",
  borderRadius: "0.65rem",
  background:
    "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-purple-deep) 12%, var(--workspace-panel-quiet)), color-mix(in srgb, var(--workspace-panel) 96%, black))",
  boxShadow: "var(--workspace-shadow)",
  backdropFilter: "saturate(1.04) blur(10px)",
  WebkitBackdropFilter: "saturate(1.04) blur(10px)",
  whiteSpace: "nowrap",
};

const editorSelectionToolbarDividerStyle: CSSProperties = {
  width: "1px",
  height: "1.375rem",
  alignSelf: "center",
  flexShrink: 0,
  background: "color-mix(in srgb, var(--center-brand-purple) 24%, var(--workspace-border-strong))",
  opacity: 0.85,
};

const editorSelectionToolbarButtonStyle: CSSProperties = {
  boxSizing: "border-box",
  minWidth: "2rem",
  height: "2rem",
  padding: "0 0.42rem",
  border: "0",
  borderRadius: "0.4rem",
  background: "transparent",
  color: "var(--workspace-text-muted)",
  cursor: "pointer",
  font: "inherit",
  fontSize: "0.78rem",
  fontWeight: 600,
  lineHeight: 1,
};

const linkChooserSelectStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.55rem 0.65rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.7rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  outline: "none",
};

const linkChooserTextareaStyle: CSSProperties = {
  ...inputStyle,
  width: "100%",
  minHeight: "6.5rem",
  padding: "0.65rem 0.75rem",
  resize: "vertical",
};

const floatingOverlayCardStyle: CSSProperties = {
  position: "absolute",
  zIndex: 30,
  width: "min(22rem, calc(100% - 1rem))",
  display: "grid",
  gap: "0.6rem",
  padding: "0.8rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.85rem",
  background: "var(--workspace-panel)",
  boxShadow: "var(--workspace-shadow)",
  backdropFilter: "blur(10px)",
};

const floatingOverlayHeaderStyle: CSSProperties = {
  ...mutedTextStyle,
  margin: 0,
  fontSize: "0.72rem",
  fontWeight: 700,
  textTransform: "none",
  letterSpacing: "0.08em",
};

const WORKSPACE_DOCUMENT_ENTITY_CONTEXT_VIEWS: WorkspaceEntityContextView<WorkspaceDocumentEntityContext>[] = [
  {
    id: "document.header-meta",
    entityTypes: ["center.document", "center.form", "center.formSubmission"],
    order: 10,
    render: (context) => <WorkspaceDocumentHeaderMetaContextRow {...context} />,
  },
  {
    id: "document.schedule",
    entityTypes: ["center.document", "center.form"],
    order: 20,
    render: (context) =>
      context.isActive && isScheduleDocument(context.document) ? (
        <WorkspaceDocumentScheduleRow
          schedule={context.document.schedule ?? createDefaultWorkspaceDocumentSchedule()}
          readOnly={context.isReadOnly}
          onUpdateSchedule={context.onUpdateSchedule}
        />
      ) : null,
  },
  {
    id: "document.tags",
    entityTypes: ["center.document", "center.form", "center.formSubmission"],
    order: 30,
    render: (context) => (
      <WorkspaceDocumentContextToolbar
        document={context.document}
        availableTags={context.availableTags}
        readOnly={context.isReadOnly}
        actions={context.branchActionRow}
        tagRowEnd={context.tagRowEnd}
        onUpdateTags={context.onUpdateTags}
      />
    ),
  },
];


function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildWorkspaceSearchResultHtml(input: {
  query: string;
  result: DocumentsSearchSessionResult;
  sessionId: string;
}): string {
  const sourceLinks = input.result.sources
    .map(
      (source) =>
        `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer noopener">${escapeHtml(
          source.title,
        )}</a>`,
    )
    .join(" · ");
  return [
    `<blockquote data-center-search-session-id="${escapeHtml(input.sessionId)}">`,
    `<p><strong>Web search:</strong> ${escapeHtml(input.query)}</p>`,
    `<p>${escapeHtml(input.result.summary).replace(/\n/g, "<br />")}</p>`,
    sourceLinks ? `<p><strong>Sources:</strong> ${sourceLinks}</p>` : "",
    `<p><a href="${escapeHtml(buildDocumentSearchSessionHref(input.sessionId))}">Open search session</a></p>`,
    `</blockquote>`,
  ]
    .filter(Boolean)
    .join("");
}

function readSearchSlashCommand(editor: Editor): DocumentsSearchCommandRange | null {
  const { $from } = editor.state.selection;
  if (!editor.state.selection.empty || !$from.parent.isTextblock || $from.depth < 1) {
    return null;
  }
  const textBeforeCursor = $from.parent
    .textBetween(0, $from.parentOffset, "\n", "\n")
    .replace(/\u00a0/g, " ");
  const leadingWhitespaceLength = textBeforeCursor.length - textBeforeCursor.trimStart().length;
  const commandText = textBeforeCursor.trimStart();
  if (!commandText.startsWith("/")) {
    return null;
  }
  const commandBody = commandText.slice(1);
  const commandMatch = /^([^\s]*)(?:\s+([\s\S]*))?$/.exec(commandBody);
  const typedCommand = (commandMatch?.[1] ?? "").toLowerCase();
  if (!"search".startsWith(typedCommand)) {
    return null;
  }
  const query = (commandMatch?.[2] ?? "").trim();
  const textFrom = $from.start() + leadingWhitespaceLength;
  return {
    from: $from.before(),
    to: $from.after(),
    textFrom,
    textTo: $from.end(),
    query,
    typedCommand,
  };
}

function getEditorCursorOverlayPosition(
  editor: Editor,
  frameElement: HTMLDivElement,
  overlayElement?: HTMLDivElement | null,
): EditorToolbarPosition | null {
  return getWorkspaceEditorCursorOverlayPosition(editor, frameElement, overlayElement);
}

function autocompleteSearchSlashCommand(editor: Editor, command: DocumentsSearchCommandRange): void {
  const nextText = command.query ? `/search ${command.query}` : "/search ";
  editor
    .chain()
    .focus()
    .insertContentAt({ from: command.textFrom, to: command.textTo }, nextText)
    .setTextSelection(command.textFrom + nextText.length)
    .run();
}

function resolveWorkspaceSearchSessionWsUrl(wsPath: string | undefined): string {
  const actionUrl = resolvePhase1ActionEndpointUrl();
  if (!wsPath || wsPath.trim() === "" || wsPath === "/streams/ws") {
    return openclawStreamsWsUrlFromActionUrl(actionUrl);
  }
  const actionEndpoint = new URL(actionUrl);
  const wsUrl = new URL(wsPath, `${actionEndpoint.protocol}//${actionEndpoint.host}`);
  wsUrl.protocol = actionEndpoint.protocol === "https:" ? "wss:" : "ws:";
  return wsUrl.toString();
}


export function isWorkspaceKeyNotUnlockedError(error: unknown): boolean {
  const body = error != null && typeof error === "object" ? (error as { body?: unknown }).body : null;
  const code =
    body != null && typeof body === "object" && typeof (body as { code?: unknown }).code === "string"
      ? (body as { code: string }).code
      : "";
  if (code === "WORKSPACE_KEY_NOT_UNLOCKED") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /workspace key is not unlocked|workspace documents are encrypted/i.test(message);
}

function isRemoteTimestampNewer(candidate?: string, baseline?: string | null): boolean {
  if (!candidate) {
    return baseline == null;
  }
  if (!baseline) {
    return true;
  }
  const candidateTime = Date.parse(candidate);
  const baselineTime = Date.parse(baseline);
  if (Number.isNaN(candidateTime) || Number.isNaN(baselineTime)) {
    return candidate !== baseline;
  }
  return candidateTime > baselineTime;
}

function readStoredDocumentEditorScrollTop(documentId: string): number | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(DOCUMENTS_EDITOR_SCROLL_STORAGE_PREFIX + documentId);
    if (raw == null) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredDocumentEditorScrollTop(documentId: string, scrollTop: number): void {
  if (typeof window === "undefined" || !Number.isFinite(scrollTop) || scrollTop < 0) {
    return;
  }
  try {
    window.localStorage.setItem(
      DOCUMENTS_EDITOR_SCROLL_STORAGE_PREFIX + documentId,
      String(Math.round(scrollTop)),
    );
  } catch {
    // Ignore local storage write failures.
  }
}

function formatRevisionAbsoluteLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatRevisionRelativeLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown revision time";
  }
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  if (Math.abs(diffSeconds) < 60) {
    return rtf.format(diffSeconds, "second");
  }
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }
  return rtf.format(Math.round(diffHours / 24), "day");
}

function createDocument({
  tags = [],
  title = "Untitled",
  bodyHtml = "<p></p>",
  form,
  formSubmission,
}: {
  tags?: string[];
  title?: string;
  bodyHtml?: string;
  form?: WorkspaceDocumentForm;
  formSubmission?: WorkspaceDocumentFormSubmission;
} = {}): WorkspaceDocument {
  const normalizedTags = normalizeDocumentTags(tags);
  const createdAt = nowIso();
  return {
    id: crypto.randomUUID(),
    title,
    bodyHtml,
    tags: normalizedTags,
    todos: [],
    embeds: [],
    comments: [],
    connections: [],
    archivedAt: null,
    time: createdAt,
    updatedAt: createdAt,
    currentRevisionId: null,
    currentRevisionCreatedAt: null,
    model: normalizedTags.includes(MODEL_DOCUMENT_TAG)
      ? createDefaultWorkspaceDocumentModel()
      : undefined,
    extraction: undefined,
    form: normalizedTags.includes(FORM_DOCUMENT_TAG)
      ? form ?? createDefaultWorkspaceDocumentForm(title)
      : form,
    formSubmission,
    schedule: normalizedTags.includes(SCHEDULE_DOCUMENT_TAG)
      ? createDefaultWorkspaceDocumentSchedule()
      : undefined,
  };
}

function updateDocument(
  documents: WorkspaceDocument[],
  id: string,
  patch: Partial<
    Pick<
      WorkspaceDocument,
      | "title"
      | "bodyHtml"
      | "tags"
      | "todos"
      | "embeds"
      | "comments"
      | "connections"
      | "archivedAt"
      | "model"
      | "extraction"
      | "time"
      | "form"
      | "formSubmission"
      | "schedule"
    >
  >,
): WorkspaceDocument[] {
  let changed = false;
  const nextDocuments = documents.map((document) => {
    if (document.id !== id) {
      return document;
    }
    const patched = {
      ...document,
      ...patch,
    };
    if (
      platformModelsEqual(document, patched, {
        ignoredKeys: CENTER_PLATFORM_MODEL_VOLATILE_KEYS,
      })
    ) {
      return document;
    }
    changed = true;
    return {
      ...patched,
      updatedAt: nowIso(),
    };
  });
  return changed ? nextDocuments : documents;
}

function documentPatchForTags(document: WorkspaceDocument, tags: string[]): Partial<WorkspaceDocument> {
  const normalizedTags = normalizeDocumentTags(tags);
  const hasSchedule = normalizedTags.includes(SCHEDULE_DOCUMENT_TAG);
  return {
    tags: normalizedTags,
    schedule: hasSchedule
      ? document.schedule ?? createDefaultWorkspaceDocumentSchedule()
      : document.schedule,
  };
}

function resolveEditorLinkElement(target: EventTarget | null): HTMLAnchorElement | null {
  if (target instanceof HTMLAnchorElement) {
    return target;
  }
  if (target instanceof HTMLElement) {
    const link = target.closest("a[href]");
    return link instanceof HTMLAnchorElement ? link : null;
  }
  if (target instanceof Text) {
    const parent = target.parentElement;
    if (!parent) {
      return null;
    }
    const link = parent.closest("a[href]");
    return link instanceof HTMLAnchorElement ? link : null;
  }
  return null;
}

function resolveEditorReferenceElement(target: EventTarget | null): HTMLElement | null {
  const selector = ".center-workspace-entity-reference, .center-workspace-slash-command-valid";
  if (target instanceof HTMLElement) {
    return target.matches(selector) ? target : target.closest<HTMLElement>(selector);
  }
  if (target instanceof Text) {
    return target.parentElement?.closest<HTMLElement>(selector) ?? null;
  }
  return null;
}

function readHoveredEditorReference(input: {
  element: HTMLElement;
  position: EditorToolbarPosition;
  slashCommands: WorkspaceSlashCommandEntry[];
}): DocumentsHoveredEditorReference | null {
  if (input.element.classList.contains("center-workspace-entity-reference")) {
    const entityType = input.element.dataset.entityType?.trim() ?? "";
    const entityId = input.element.dataset.entityId?.trim() ?? "";
    if (!entityType || !entityId) {
      return null;
    }
    return {
      kind: "entity",
      entityType,
      entityId,
      title:
        input.element.dataset.entityTitle?.trim() ||
        input.element.textContent?.trim() ||
        entityId,
      subtitle: input.element.dataset.entitySubtitle?.trim() || entityType,
      path: input.element.dataset.entityPath?.trim() || undefined,
      position: input.position,
    };
  }
  if (input.element.classList.contains("center-workspace-slash-command-valid")) {
    const commandId = input.element.dataset.workspaceSlashCommandId?.trim() ?? "";
    const command = input.slashCommands.find((entry) => entry.id === commandId);
    if (command) {
      return {
        kind: "slash-command",
        command,
        position: input.position,
      };
    }
    const label = input.element.dataset.workspaceSlashCommandLabel?.trim().replace(/^\/+/, "") ?? "";
    if (!label) {
      return null;
    }
    const rawKind = input.element.dataset.workspaceSlashCommandKind?.trim();
    const kind: WorkspaceSlashCommandEntry["kind"] =
      rawKind === "agent" || rawKind === "document" || rawKind === "search" || rawKind === "skill"
        ? rawKind
        : "skill";
    return {
      kind: "slash-command",
      command: {
        id: commandId || `slash:${label}`,
        command: label,
        label: input.element.dataset.workspaceSlashCommandLabel?.trim() || `/${label}`,
        description: input.element.dataset.workspaceSlashCommandDescription?.trim() || "Slash command reference",
        kind,
        path: input.element.dataset.workspaceSlashCommandPath?.trim() || "",
      },
      position: input.position,
    };
  }
  return null;
}

function getActiveWorkspaceLink(
  editor: Editor,
):
  | { kind: "component"; componentId: string }
  | { kind: "document"; documentId: string }
  | { kind: "searchSession"; sessionId: string }
  | null {
  const href = editor.getAttributes("link").href;
  const componentId = parseDocumentComponentHref(href);
  if (componentId) {
    return {
      kind: "component",
      componentId,
    };
  }
  const documentId = parseDocumentDocumentHref(href);
  if (documentId) {
    return {
      kind: "document",
      documentId,
    };
  }
  const sessionId = parseDocumentSearchSessionHref(href);
  if (sessionId) {
    return {
      kind: "searchSession",
      sessionId,
    };
  }
  return null;
}

const WorkspaceDocumentLink = Link.extend({
  renderHTML({ HTMLAttributes }) {
    const href = typeof HTMLAttributes.href === "string" ? HTMLAttributes.href : null;
    const attributes = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes);
    if (
      parseDocumentComponentHref(href) ||
      parseDocumentDocumentHref(href) ||
      parseDocumentSearchSessionHref(href)
    ) {
      delete attributes.target;
      delete attributes.rel;
    }
    return ["a", attributes, 0];
  },
});

const WorkspaceDocumentCommentMark = Mark.create({
  name: "workspaceDocumentComment",
  addAttributes() {
    return {
      commentId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-comment-id"),
        renderHTML: (attributes) =>
          attributes.commentId
            ? {
                "data-comment-id": attributes.commentId,
              }
            : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-comment-id]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        class: "center-workspace-documents-comment-mark",
      }),
      0,
    ];
  },
});

function getDocumentsSelectionPayload(
  editor: Editor,
  documentId: string,
): DocumentsSelectionPayload | null {
  const { from, to, empty } = editor.state.selection;
  if (empty) {
    return null;
  }
  const text = editor.state.doc.textBetween(from, to, " ").trim();
  if (!text) {
    return null;
  }
  return {
    documentId,
    from,
    to,
    text,
  };
}

type EditorToolbarPosition = {
  left: number;
  top: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getEditorToolbarPosition(
  editor: Editor,
  frameElement: HTMLDivElement,
  toolbarElement?: HTMLDivElement | null,
): EditorToolbarPosition | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!editor.isFocused || editor.state.selection.empty) {
    return null;
  }
  const domSelection = window.getSelection();
  if (!domSelection || domSelection.rangeCount === 0 || domSelection.isCollapsed) {
    return null;
  }
  const range = domSelection.getRangeAt(0);
  const selectionRect = range.getBoundingClientRect();
  if (selectionRect.width === 0 && selectionRect.height === 0) {
    return null;
  }
  const frameRect = frameElement.getBoundingClientRect();
  if (
    selectionRect.bottom < frameRect.top ||
    selectionRect.top > frameRect.bottom ||
    selectionRect.right < frameRect.left ||
    selectionRect.left > frameRect.right
  ) {
    return null;
  }
  const toolbarWidth = toolbarElement?.offsetWidth ?? 280;
  const toolbarHeight = toolbarElement?.offsetHeight ?? 40;
  const framePadding = 8;
  const toolbarGap = 8;
  const centeredLeft =
    selectionRect.left + selectionRect.width / 2 - frameRect.left - toolbarWidth / 2;
  const maxLeft = Math.max(frameRect.width - toolbarWidth - framePadding, framePadding);
  const left = clamp(centeredLeft, framePadding, maxLeft);
  const selectionTop = selectionRect.top - frameRect.top;
  const aboveTop = selectionTop - toolbarHeight - toolbarGap;
  const belowTop = selectionRect.bottom - frameRect.top + toolbarGap;
  const maxTop = Math.max(frameRect.height - toolbarHeight - framePadding, framePadding);
  const top =
    aboveTop >= framePadding
      ? aboveTop
      : belowTop <= maxTop
        ? belowTop
        : clamp(aboveTop, framePadding, maxTop);
  return {
    left,
    top,
  };
}

function getAnchoredOverlayPosition(
  frameElement: HTMLDivElement,
  anchorRect: DOMRect,
  overlayElement?: HTMLDivElement | null,
): EditorToolbarPosition {
  const overlayWidth = overlayElement?.offsetWidth ?? 320;
  const overlayHeight = overlayElement?.offsetHeight ?? 188;
  const framePadding = 8;
  const overlayGap = 10;
  const frameRect = frameElement.getBoundingClientRect();
  const centeredLeft = anchorRect.left + anchorRect.width / 2 - frameRect.left - overlayWidth / 2;
  const maxLeft = Math.max(frameRect.width - overlayWidth - framePadding, framePadding);
  const left = clamp(centeredLeft, framePadding, maxLeft);
  const belowTop = anchorRect.bottom - frameRect.top + overlayGap;
  const aboveTop = anchorRect.top - frameRect.top - overlayHeight - overlayGap;
  const maxTop = Math.max(frameRect.height - overlayHeight - framePadding, framePadding);
  const top =
    belowTop <= maxTop
      ? belowTop
      : aboveTop >= framePadding
        ? aboveTop
        : clamp(belowTop, framePadding, maxTop);
  return {
    left,
    top,
  };
}

function getCurrentSelectionRect(frameElement: HTMLDivElement): DOMRect {
  if (typeof window !== "undefined") {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        return rect;
      }
    }
  }
  return frameElement.getBoundingClientRect();
}

function EditorSelectionToolbarButton({
  label,
  title,
  active = false,
  disabled = false,
  onPress,
}: {
  label: ReactNode;
  title: string;
  active?: boolean;
  disabled?: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <WorkspaceButton
      appearance="custom"
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onMouseDown={onPress}
      className={[
        "border-0 outline-none focus-visible:ring-2 focus-visible:ring-inset",
        "focus-visible:ring-[color-mix(in_srgb,var(--center-brand-purple)_48%,transparent)]",
        disabled
          ? undefined
          : active
            ? undefined
            : "hover:bg-[color-mix(in_srgb,var(--center-brand-purple)_8%,transparent)] hover:text-[var(--workspace-text-soft)]",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        ...editorSelectionToolbarButtonStyle,
        background: active ? "var(--center-brand-purple-soft)" : "transparent",
        color: active
          ? "var(--center-brand-purple-bright)"
          : disabled
            ? "var(--workspace-text-subtle)"
            : editorSelectionToolbarButtonStyle.color,
        cursor: disabled ? "default" : editorSelectionToolbarButtonStyle.cursor,
        opacity: disabled ? 0.7 : 1,
      }}
    >
      {label}
    </WorkspaceButton>
  );
}

function DocumentsSelectionToolbar({
  documentId,
  editor,
  position,
  onRefresh,
  onOpenLinkChooser,
  onOpenItemCreator,
  onRequestRemoveComponent,
  onRequestRemoveDocumentLink,
  toolbarRef,
}: {
  documentId: string;
  editor: Editor;
  position: EditorToolbarPosition;
  onRefresh: () => void;
  onOpenLinkChooser: (selection: DocumentsSelectionPayload) => void;
  onOpenItemCreator: (selection: DocumentsSelectionPayload, triggerButton: HTMLButtonElement) => void;
  onRequestRemoveComponent: (
    componentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  onRequestRemoveDocumentLink: (
    documentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  toolbarRef: React.RefObject<HTMLDivElement>;
}) {
  const runCommand = useCallback(
    (command: () => boolean) => (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      command();
      window.requestAnimationFrame(onRefresh);
    },
    [onRefresh],
  );
  const handleComponentButtonPress = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      const activeLink = getActiveWorkspaceLink(editor);
      if (activeLink?.kind === "component") {
        const selection = getDocumentsSelectionPayload(editor, documentId);
        if (!selection) {
          window.requestAnimationFrame(onRefresh);
          return;
        }
        onRequestRemoveComponent(activeLink.componentId, selection);
        window.requestAnimationFrame(onRefresh);
        return;
      }
      if (activeLink?.kind === "document") {
        const selection = getDocumentsSelectionPayload(editor, documentId);
        if (!selection) {
          window.requestAnimationFrame(onRefresh);
          return;
        }
        onRequestRemoveDocumentLink(activeLink.documentId, selection);
        window.requestAnimationFrame(onRefresh);
        return;
      }
      const selection = getDocumentsSelectionPayload(editor, documentId);
      if (!selection) {
        window.requestAnimationFrame(onRefresh);
        return;
      }
      onOpenLinkChooser(selection);
      window.requestAnimationFrame(onRefresh);
    },
    [
      documentId,
      editor,
      onOpenLinkChooser,
      onRefresh,
      onRequestRemoveComponent,
      onRequestRemoveDocumentLink,
    ],
  );
  const activeLink = getActiveWorkspaceLink(editor);
  const handleItemButtonPress = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      if (activeLink != null) {
        window.requestAnimationFrame(onRefresh);
        return;
      }
      const selection = getDocumentsSelectionPayload(editor, documentId);
      if (!selection) {
        window.requestAnimationFrame(onRefresh);
        return;
      }
      onOpenItemCreator(selection, event.currentTarget);
      window.requestAnimationFrame(onRefresh);
    },
    [activeLink, documentId, editor, onOpenItemCreator, onRefresh],
  );

  return (
    <div
      ref={toolbarRef}
      style={{
        ...editorSelectionToolbarStyle,
        left: position.left,
        top: position.top,
      }}
    >
      <EditorSelectionToolbarButton
        label="B"
        title="Bold"
        active={editor.isActive("bold")}
        onPress={runCommand(() => editor.chain().focus().toggleBold().run())}
      />
      <EditorSelectionToolbarButton
        label={<span style={{ fontStyle: "italic" }}>I</span>}
        title="Italic"
        active={editor.isActive("italic")}
        onPress={runCommand(() => editor.chain().focus().toggleItalic().run())}
      />
      <EditorSelectionToolbarButton
        label={<span style={{ textDecoration: "line-through" }}>S</span>}
        title="Strike"
        active={editor.isActive("strike")}
        onPress={runCommand(() => editor.chain().focus().toggleStrike().run())}
      />
      <span aria-hidden style={editorSelectionToolbarDividerStyle} />
      <EditorSelectionToolbarButton
        label="P"
        title="Paragraph"
        active={editor.isActive("paragraph")}
        onPress={runCommand(() => editor.chain().focus().setParagraph().run())}
      />
      <EditorSelectionToolbarButton
        label="H1"
        title="Heading 1"
        active={editor.isActive("heading", { level: 1 })}
        onPress={runCommand(() => editor.chain().focus().toggleHeading({ level: 1 }).run())}
      />
      <EditorSelectionToolbarButton
        label="H2"
        title="Heading 2"
        active={editor.isActive("heading", { level: 2 })}
        onPress={runCommand(() => editor.chain().focus().toggleHeading({ level: 2 }).run())}
      />
      <span aria-hidden style={editorSelectionToolbarDividerStyle} />
      <EditorSelectionToolbarButton
        label="• List"
        title="Bullet list"
        active={editor.isActive("bulletList")}
        onPress={runCommand(() => editor.chain().focus().toggleBulletList().run())}
      />
      <EditorSelectionToolbarButton
        label="1. List"
        title="Numbered list"
        active={editor.isActive("orderedList")}
        onPress={runCommand(() => editor.chain().focus().toggleOrderedList().run())}
      />
      <EditorSelectionToolbarButton
        label="Quote"
        title="Blockquote"
        active={editor.isActive("blockquote")}
        onPress={runCommand(() => editor.chain().focus().toggleBlockquote().run())}
      />
      <span aria-hidden style={editorSelectionToolbarDividerStyle} />
      <EditorSelectionToolbarButton
        label="Link"
        title={
          activeLink != null ? "Remove linked item" : "Link selection"
        }
        active={activeLink != null}
        onPress={handleComponentButtonPress}
      />
      <EditorSelectionToolbarButton
        label="+ Item"
        title="Create item"
        disabled={activeLink != null}
        onPress={handleItemButtonPress}
      />
    </div>
  );
}

function DocumentsSearchCommandDialog({
  state,
  onClose,
  onConfirm,
  onOpenSession,
}: {
  state: DocumentsSearchDialogState;
  onClose: () => void;
  onConfirm: (input: {
    sessionId: string;
    query: string;
    result: DocumentsSearchSessionResult;
  }) => void;
  onOpenSession: (sessionId: string) => void;
}) {
  const [query, setQuery] = useState(state.query);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentsSearchSessionResult | null>(null);
  const [statusText, setStatusText] = useState("Ready.");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const sidRef = useRef<string | null>(null);

  useEffect(() => {
    setQuery(state.query);
    setSessionId(null);
    setResult(null);
    setStatusText("Ready.");
    setErrorText(null);
    setIsRunning(false);
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;
    sidRef.current = null;
  }, [state]);

  useEffect(() => {
    return () => {
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    };
  }, []);

  const runSearch = useCallback(async () => {
    const trimmedQuery = query.trim() || state.sourceSelectionText?.trim() || "";
    if (trimmedQuery === "") {
      setErrorText("Enter a search query.");
      return;
    }
    try {
      setIsRunning(true);
      setErrorText(null);
      setResult(null);
      setStatusText("Searching…");
      const response = (await runAction({
        action: "center.workspace.searchSessions.send",
        opts: {
          sessionId: sessionId ?? undefined,
          message: trimmedQuery,
          sourceSelectionText: state.sourceSelectionText,
          triggerSource: "document-slash-search",
          triggerEntityType: state.triggerEntityType,
          triggerEntityId: state.triggerEntityId,
        },
      })) as {
        session?: { id?: string };
        sid?: string;
        wsPath?: string;
      };
      const nextSessionId = response.session?.id;
      const sid = typeof response.sid === "string" ? response.sid.trim() : "";
      if (!nextSessionId || sid === "") {
        throw new Error("Search session did not return a live stream id.");
      }
      setSessionId(nextSessionId);
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      sidRef.current = sid;
      const ws = new WebSocket(resolveWorkspaceSearchSessionWsUrl(response.wsPath));
      wsRef.current = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ t: "open", sid }));
      };
      ws.onmessage = (event) => {
        try {
          const frame = JSON.parse(String(event.data)) as {
            sid?: string;
            t?: string;
            d?: unknown;
          };
          if (frame.sid !== sid || frame.t !== "data" || typeof frame.d !== "object" || frame.d == null) {
            return;
          }
          const payload = frame.d as
            | { type: "status"; message: string }
            | { type: "tool_call"; name: string }
            | { type: "tool_result"; name: string; isError?: boolean }
            | {
                type: "complete";
                session: {
                  id: string;
                  query: string;
                  result?: DocumentsSearchSessionResult | null;
                };
              }
            | { type: "error"; message: string };
          if (payload.type === "status") {
            setStatusText(payload.message);
            return;
          }
          if (payload.type === "tool_call") {
            setStatusText(`Using ${payload.name}…`);
            return;
          }
          if (payload.type === "tool_result") {
            setStatusText(
              payload.isError ? `${payload.name} returned an error.` : `${payload.name} finished.`,
            );
            return;
          }
          if (payload.type === "complete") {
            setSessionId(payload.session.id);
            setQuery(payload.session.query);
            setResult(payload.session.result ?? null);
            setStatusText("Ready.");
            setIsRunning(false);
            setErrorText(null);
            try {
              ws.close();
            } catch {
              // ignore
            }
            return;
          }
          if (payload.type === "error") {
            setErrorText(payload.message);
            setStatusText(payload.message);
            setIsRunning(false);
            try {
              ws.close();
            } catch {
              // ignore
            }
          }
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (sidRef.current !== sid) {
          return;
        }
        sidRef.current = null;
        wsRef.current = null;
        setIsRunning(false);
      };
    } catch (error) {
      setIsRunning(false);
      setErrorText(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to run the search.",
      );
    }
  }, [query, sessionId, state.sourceSelectionText]);

  return (
    <WorkspaceModalDialog
      open
      title="Web search"
      onClose={onClose}
      panelStyle={{ maxWidth: "42rem" }}
      footer={
        <>
          <WorkspaceButton type="button" appearance="fileBrowserDialogCancel" onClick={onClose}>
            Close
          </WorkspaceButton>
          {sessionId ? (
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              onClick={() => onOpenSession(sessionId)}
            >
              Open session
            </WorkspaceButton>
          ) : null}
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            disabled={isRunning}
            onClick={() => {
              void runSearch();
            }}
          >
            {result ? "Search again" : "Run search"}
          </WorkspaceButton>
          <WorkspaceButton
            type="button"
            appearance="fileBrowserDialogConfirm"
            disabled={!result || !sessionId}
            onClick={() => {
              if (!result || !sessionId) {
                return;
              }
              onConfirm({
                sessionId,
                query: query.trim() || state.sourceSelectionText?.trim() || "",
                result,
              });
            }}
          >
            Insert result
          </WorkspaceButton>
        </>
      }
    >
      <div style={{ display: "grid", gap: "0.8rem" }}>
        {state.sourceSelectionText?.trim() ? (
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <div style={floatingOverlayHeaderStyle}>Selected text</div>
            <div style={{ color: "var(--workspace-text)", lineHeight: 1.45 }}>
              {state.sourceSelectionText}
            </div>
          </div>
        ) : null}
        <div style={{ display: "grid", gap: "0.4rem" }}>
          <label style={floatingOverlayHeaderStyle} htmlFor="center-search-command-query">
            Query
          </label>
          <textarea
            id="center-search-command-query"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Search the web"
            style={linkChooserTextareaStyle}
          />
        </div>
        <div
          style={{
            color: errorText ? "var(--workspace-accent-red)" : "var(--workspace-text-muted)",
            minHeight: "1.25rem",
          }}
        >
          {errorText ?? statusText}
        </div>
        {result ? (
          <div
            style={{
              border: "1px solid var(--workspace-border)",
              borderRadius: "8px",
              padding: "0.85rem",
              background: "var(--workspace-panel-soft)",
              display: "grid",
              gap: "0.75rem",
            }}
          >
            <div style={{ display: "grid", gap: "0.35rem" }}>
              <div style={floatingOverlayHeaderStyle}>Summary</div>
              <p style={{ margin: 0, color: "var(--workspace-text)", lineHeight: 1.55 }}>
                {result.summary}
              </p>
            </div>
            {result.sources.length ? (
              <div style={{ display: "grid", gap: "0.45rem" }}>
                <div style={floatingOverlayHeaderStyle}>Sources</div>
                {result.sources.map((source) => (
                  <a
                    key={`${source.url}:${source.title}`}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      color: "var(--workspace-accent-cyan)",
                      textDecoration: "none",
                      display: "grid",
                      gap: "0.15rem",
                    }}
                  >
                    <strong style={{ color: "var(--workspace-text)" }}>{source.title}</strong>
                    <span style={{ color: "var(--workspace-text-soft)", lineHeight: 1.45 }}>
                      {source.note}
                    </span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </WorkspaceModalDialog>
  );
}

function DocumentsSlashCommandMenu({
  state,
  menuRef,
  onAutocomplete,
  onSelect,
}: {
  state: DocumentsSlashCommandState;
  menuRef: RefObject<HTMLDivElement>;
  onAutocomplete: () => void;
  onSelect: () => void;
}) {
  const typed = state.command.typedCommand;
  const commandLabel = typed === "search" ? "/search" : `/${typed || ""}`;
  return (
    <div
      ref={menuRef}
      role="listbox"
      aria-label="Editor commands"
      style={{
        ...floatingOverlayCardStyle,
        left: state.position.left,
        top: state.position.top,
        width: "min(24rem, calc(100% - 1rem))",
        gap: "0.45rem",
        padding: "0.45rem",
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
    >
      <WorkspaceButton
        appearance="custom"
        type="button"
        role="option"
        aria-selected="true"
        onClick={onSelect}
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto",
          gap: "0.6rem",
          alignItems: "center",
          width: "100%",
          border: "1px solid rgba(34, 211, 238, 0.35)",
          borderRadius: "0.65rem",
          padding: "0.65rem 0.7rem",
          background: "rgba(34, 211, 238, 0.1)",
          color: "var(--workspace-text)",
          textAlign: "left",
          cursor: "pointer",
        }}
      >
        <span style={{ display: "grid", gap: "0.18rem", minWidth: 0 }}>
          <strong style={{ fontSize: "0.9rem" }}>Web search</strong>
          <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.78rem", lineHeight: 1.35 }}>
            Run a web research session and insert the result here.
          </span>
        </span>
        <code
          style={{
            color: "var(--workspace-accent-cyan)",
            fontSize: "0.78rem",
            border: "1px solid rgba(34, 211, 238, 0.28)",
            borderRadius: "999px",
            padding: "0.18rem 0.45rem",
            background: "rgba(15, 23, 42, 0.65)",
          }}
        >
          {commandLabel}
        </code>
      </WorkspaceButton>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "0.6rem",
          color: "var(--workspace-text-muted)",
          fontSize: "0.72rem",
          padding: "0.05rem 0.25rem 0.15rem",
        }}
      >
        <span>Enter opens</span>
        <WorkspaceButton
          appearance="custom"
          type="button"
          onClick={onAutocomplete}
          style={{
            border: "none",
            background: "transparent",
            color: "var(--workspace-accent-cyan)",
            font: "inherit",
            cursor: "pointer",
            padding: 0,
          }}
        >
          Tab completes to /search
        </WorkspaceButton>
      </div>
    </div>
  );
}

function normalizeDocumentsEntityCard(value: unknown): DocumentsEntityCard | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  const rawEntity = record.entity;
  if (!rawEntity || typeof rawEntity !== "object") {
    return null;
  }
  const entityRecord = rawEntity as Record<string, unknown>;
  const entityType = typeof entityRecord.entityType === "string" ? entityRecord.entityType : "";
  const entityId = typeof entityRecord.entityId === "string" ? entityRecord.entityId : "";
  const title = typeof record.title === "string" ? record.title : "";
  if (!entityType.trim() || !entityId.trim() || !title.trim()) {
    return null;
  }
  return {
    entity: {
      entityType,
      entityId,
      revisionId: typeof entityRecord.revisionId === "string" ? entityRecord.revisionId : undefined,
    },
    rendererId: typeof record.rendererId === "string" ? record.rendererId : "center.entity.card",
    title,
    subtitle: typeof record.subtitle === "string" ? record.subtitle : undefined,
    body: typeof record.body === "string" ? record.body : undefined,
    status: typeof record.status === "string" ? record.status : undefined,
    path: typeof record.path === "string" ? record.path : undefined,
    data:
      record.data && typeof record.data === "object" && !Array.isArray(record.data)
        ? (record.data as Record<string, unknown>)
        : undefined,
  };
}

function DocumentsEditorReferenceHoverCard({
  hover,
  cardRef,
  onMouseEnter,
  onMouseLeave,
}: {
  hover: DocumentsHoveredEditorReference;
  cardRef: RefObject<HTMLDivElement>;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const [resolvedEntityCard, setResolvedEntityCard] = useState<DocumentsEntityCard | null>(null);

  useEffect(() => {
    if (hover.kind !== "entity") {
      setResolvedEntityCard(null);
      return;
    }
    let cancelled = false;
    setResolvedEntityCard(null);
    void runAction<
      string,
      {
        entities: Array<{ entityType: string; entityId: string }>;
      },
      { cards?: unknown[] }
    >({
      action: "center.workspace.entityReferences.renderCards",
      opts: {
        entities: [{ entityType: hover.entityType, entityId: hover.entityId }],
      },
    })
      .then((artifact) => {
        if (cancelled) {
          return;
        }
        setResolvedEntityCard(normalizeDocumentsEntityCard(artifact.cards?.[0]));
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedEntityCard(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hover]);

  const card = hover.kind === "entity"
    ? resolvedEntityCard ?? {
        entity: { entityType: hover.entityType, entityId: hover.entityId },
        rendererId: "center.entity.reference",
        title: hover.title,
        subtitle: hover.subtitle,
        path: hover.path,
      }
    : null;

  return (
    <div
      ref={cardRef}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        ...floatingOverlayCardStyle,
        left: hover.position.left,
        top: hover.position.top,
        width: "min(24rem, calc(100% - 1rem))",
        padding: "0.45rem",
        gap: 0,
        zIndex: 45,
      }}
    >
      {hover.kind === "entity" && card ? (
        <WorkspaceEntityCardWidget
          entity={card.entity}
          rendererId={card.rendererId}
          title={card.title}
          subtitle={card.subtitle}
          body={card.body}
          status={card.status}
          path={card.path}
          data={card.data}
        />
      ) : null}
      {hover.kind === "slash-command" ? (
        <WorkspaceEntityCardWidget
          entity={{
            entityType: "center.slashCommand",
            entityId: hover.command.id,
          }}
          rendererId="builtin-entity-card-command"
          title={`/${hover.command.command}`}
          subtitle={`${hover.command.kind} command`}
          body={hover.command.description || hover.command.path}
          path={hover.command.path.startsWith("/workspace/") ? hover.command.path : undefined}
          data={{
            command: hover.command.command,
            kind: hover.command.kind,
            path: hover.command.path,
          }}
          interactive={false}
        />
      ) : null}
    </div>
  );
}

function DocumentsInlineNotesEditor({
  value,
  onChange,
  onSubmitShortcut,
  sourceSelectionText,
  onOpenSearchSession,
}: {
  value: string;
  onChange: (nextHtml: string) => void;
  onSubmitShortcut: () => void;
  sourceSelectionText: string | null;
  onOpenSearchSession: (sessionId: string) => void;
}) {
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const lastPublishedContentRef = useRef(value);
  const [searchDialogState, setSearchDialogState] = useState<DocumentsSearchDialogState | null>(null);
  const [slashCommandState, setSlashCommandState] = useState<DocumentsSlashCommandState | null>(null);
  const [entityMentionState, setEntityMentionState] = useState<DocumentsEntityMentionState | null>(null);
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(entityMentionState?.match.query ?? null);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor({
    extensions: [
      ProseMirrorStarterKit,
      markdownHighlight,
      WorkspaceEntityReferenceMark,
      entityReferenceHighlight.extension,
      WorkspaceDocumentLink.configure({
        autolink: false,
        openOnClick: false,
        HTMLAttributes: {
          class: "center-workspace-documents-component-link",
        },
      }),
      WorkspaceDocumentCommentMark,
    ],
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "center-workspace-documents-prosemirror ProseMirror",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const nextHtml = currentEditor.getHTML();
      lastPublishedContentRef.current = nextHtml;
      onChange(nextHtml);
    },
  });
  useWorkspaceEditorUndoScope({
    id: "workspace.documents.inline-notes",
    label: "inline notes",
    editor,
    priority: 130,
  });

  const refreshSlashCommandMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || searchDialogState != null) {
      setSlashCommandState(null);
      return;
    }
    const command = readSearchSlashCommand(editor);
    if (!command) {
      setSlashCommandState(null);
      return;
    }
    const position = getEditorCursorOverlayPosition(
      editor,
      editorFrameRef.current,
      slashMenuRef.current,
    );
    if (!position) {
      setSlashCommandState(null);
      return;
    }
    setSlashCommandState({ command, position });
  }, [editor, searchDialogState]);

  const refreshEntityMentionMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || searchDialogState != null) {
      setEntityMentionState(null);
      return;
    }
    const match = readWorkspaceEntityMentionMatch(editor);
    if (!match) {
      setEntityMentionState(null);
      return;
    }
    const position = getEditorCursorOverlayPosition(
      editor,
      editorFrameRef.current,
      entityMenuRef.current,
    );
    if (!position) {
      setEntityMentionState(null);
      return;
    }
    setEntityMentionState({ match, position });
  }, [editor, searchDialogState]);

  const insertEntityReference = useCallback(
    (entity: WorkspaceEntityReference) => {
      if (!editor || !entityMentionState) {
        return;
      }
      insertWorkspaceEntityReferenceInEditor({
        editor,
        match: entityMentionState.match,
        entity,
      });
      setEntityMentionState(null);
    },
    [editor, entityMentionState],
  );

  const openSearchCommandDialog = useCallback(
    (command: DocumentsSearchCommandRange) => {
      setSlashCommandState(null);
      setSearchDialogState({
        range: command,
        query: command.query || sourceSelectionText?.trim() || "",
        sourceSelectionText,
      });
    },
    [sourceSelectionText],
  );

  useEffect(() => {
    lastPublishedContentRef.current = value;
    if (editor && editor.getHTML() !== value) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorDom = editor.view.dom;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (entityMentionState) {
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
      const command = readSearchSlashCommand(editor);
      if (command && event.key === "Tab") {
        event.preventDefault();
        autocompleteSearchSlashCommand(editor, command);
        window.requestAnimationFrame(refreshSlashCommandMenu);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        onSubmitShortcut();
        return;
      }
      if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
        if (!command) {
          return;
        }
        event.preventDefault();
        openSearchCommandDialog(command);
        return;
      }
      if (event.key === "Escape" && slashCommandState != null) {
        event.preventDefault();
        setSlashCommandState(null);
        setEntityMentionState(null);
      }
    };
    const handleClick = (event: globalThis.MouseEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      const link = target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }
      const sessionId = parseDocumentSearchSessionHref(link.getAttribute("href"));
      if (!sessionId) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onOpenSearchSession(sessionId);
    };
    editorDom.addEventListener("keydown", onKeyDown, true);
    editorDom.addEventListener("click", handleClick, true);
    return () => {
      editorDom.removeEventListener("keydown", onKeyDown, true);
      editorDom.removeEventListener("click", handleClick, true);
    };
  }, [
    editor,
    entityMentionMenu,
    entityMentionState,
    onOpenSearchSession,
    onSubmitShortcut,
    openSearchCommandDialog,
    refreshSlashCommandMenu,
    slashCommandState,
  ]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    const queueRefresh = () => {
      window.requestAnimationFrame(refreshSlashCommandMenu);
      window.requestAnimationFrame(refreshEntityMentionMenu);
    };
    queueRefresh();
    editor.on("transaction", queueRefresh);
    editor.on("selectionUpdate", queueRefresh);
    editor.on("focus", queueRefresh);
    editor.on("blur", queueRefresh);
    window.addEventListener("resize", queueRefresh);
    window.addEventListener("scroll", queueRefresh, true);
    return () => {
      editor.off("transaction", queueRefresh);
      editor.off("selectionUpdate", queueRefresh);
      editor.off("focus", queueRefresh);
      editor.off("blur", queueRefresh);
      window.removeEventListener("resize", queueRefresh);
      window.removeEventListener("scroll", queueRefresh, true);
    };
  }, [editor, refreshEntityMentionMenu, refreshSlashCommandMenu]);

  const insertSearchResult = useCallback(
    (input: { sessionId: string; query: string; result: DocumentsSearchSessionResult }) => {
      if (!editor) {
        return;
      }
      const html = buildWorkspaceSearchResultHtml(input);
      const range = searchDialogState?.range;
      if (range) {
        editor.commands.insertContentAt({ from: range.from, to: range.to }, html);
      } else {
        editor.commands.insertContent(html);
      }
      setSearchDialogState(null);
    },
    [editor, searchDialogState],
  );

  return (
    <div ref={editorFrameRef} style={{ position: "relative" }}>
      {searchDialogState ? (
        <DocumentsSearchCommandDialog
          state={searchDialogState}
          onClose={() => setSearchDialogState(null)}
          onOpenSession={onOpenSearchSession}
          onConfirm={insertSearchResult}
        />
      ) : null}
      {slashCommandState ? (
        <DocumentsSlashCommandMenu
          state={slashCommandState}
          menuRef={slashMenuRef}
          onAutocomplete={() => {
            if (!editor) {
              return;
            }
            autocompleteSearchSlashCommand(editor, slashCommandState.command);
            window.requestAnimationFrame(refreshSlashCommandMenu);
          }}
          onSelect={() => openSearchCommandDialog(slashCommandState.command)}
        />
      ) : null}
      <WorkspaceEntityReferenceMenu
        query={entityMentionState?.match.query ?? ""}
        open={entityMentionState != null}
        selectedIndex={entityMentionMenu.selectedIndex}
        anchor={entityMentionState?.position ?? null}
        menuRef={entityMenuRef}
        onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
        onSelect={insertEntityReference}
      />
      <div
        style={{
          border: "1px solid var(--workspace-border)",
          borderRadius: "8px",
          background: "var(--workspace-panel-soft)",
          minHeight: "9rem",
          padding: "0.2rem 0.35rem",
        }}
      >
        <ProseMirrorMarkdownTokenStyles />
        <ProseMirrorEditorContent editor={editor} style={editorRootStyle} />
      </div>
    </div>
  );
}

function WorkspaceDocumentPageViewport({
  documentId,
  readOnly,
  navigate,
  search,
  scrollRef,
  children,
}: {
  documentId: string;
  readOnly: boolean;
  navigate: (pathname: string, search?: string) => void;
  search: string;
  scrollRef?: RefObject<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div ref={scrollRef} className="center-workspace-documents-page-scroll">
      <div className="center-workspace-documents-page-center">
        <WorkspaceDocumentAttachmentsSection
          documentId={documentId}
          readOnly={readOnly}
          navigate={navigate}
          search={search}
        >
          {children}
        </WorkspaceDocumentAttachmentsSection>
      </div>
    </div>
  );
}

function DocumentsProseMirrorEditor({
  documentId,
  content,
  documents,
  readOnly = false,
  comments,
  navigate,
  search,
  onChange,
  onChangeComments,
  onOpenLinkChooser,
  onCreateItemFromSelection,
  onOpenComponent,
  onOpenDocumentLink,
  onOpenSearchSession,
  onRequestRemoveComponent,
  onRequestRemoveDocumentLink,
  onReady,
}: {
  documentId: string;
  content: string;
  documents: WorkspaceDocument[];
  readOnly?: boolean;
  comments: WorkspaceDocumentComment[];
  navigate: (pathname: string, search?: string) => void;
  search: string;
  onChange: (nextHtml: string) => void;
  onChangeComments: (comments: WorkspaceDocumentComment[]) => void;
  onOpenLinkChooser: (selection: DocumentsSelectionPayload) => void;
  onCreateItemFromSelection: (input: {
    selection: DocumentsSelectionPayload;
    title: string;
    bodyHtml: string;
  }) => boolean;
  onOpenComponent: (componentId: string) => void;
  onOpenDocumentLink: (documentId: string, event?: WorkspaceDocumentOpenGesture) => void;
  onOpenSearchSession: (sessionId: string) => void;
  onRequestRemoveComponent: (
    componentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  onRequestRemoveDocumentLink: (
    documentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  onReady?: (handle: DocumentsEditorHandle | null) => void;
}) {
  const { replaceSelectionSource, clearSelectionSource } = useWorkspaceAssistantContext();
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const documentPageScrollRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const itemCreatorCardRef = useRef<HTMLDivElement>(null);
  const itemHoverCardRef = useRef<HTMLDivElement>(null);
  const editorReferenceHoverCardRef = useRef<HTMLDivElement>(null);
  const hoverHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorReferenceHoverHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressedEditorReferenceHoverCommandIdRef = useRef<string | null>(null);
  const lastPublishedContentRef = useRef(content);
  const [toolbarPosition, setToolbarPosition] = useState<EditorToolbarPosition | null>(null);
  const [inlineItemCreator, setInlineItemCreator] = useState<DocumentsInlineItemCreator | null>(null);
  const [inlineItemTitle, setInlineItemTitle] = useState("");
  const [inlineItemBodyHtml, setInlineItemBodyHtml] = useState("<p></p>");
  const [commentDraft, setCommentDraft] = useState<DocumentsCommentDraft | null>(null);
  const [commentDraftBody, setCommentDraftBody] = useState("");
  const [hoveredItemLink, setHoveredItemLink] = useState<DocumentsHoveredItemLink | null>(null);
  const [hoveredEditorReference, setHoveredEditorReference] =
    useState<DocumentsHoveredEditorReference | null>(null);
  const [searchDialogState, setSearchDialogState] = useState<DocumentsSearchDialogState | null>(null);
  const [workspaceSlashCommandState, setWorkspaceSlashCommandState] =
    useState<DocumentsWorkspaceSlashCommandState | null>(null);
  const [entityMentionState, setEntityMentionState] = useState<DocumentsEntityMentionState | null>(null);
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(entityMentionState?.match.query ?? null);
  const [selectedWorkspaceSlashCommandIndex, setSelectedWorkspaceSlashCommandIndex] = useState(0);
  const [dismissedWorkspaceSlashCommandKey, setDismissedWorkspaceSlashCommandKey] =
    useState<string | null>(null);
  const {
    commands: workspaceSlashCommands,
  } = useWorkspaceSlashCommands({ enabled: !readOnly, includeSearch: true });
  const workspaceSlashCommandHighlight =
    useWorkspaceSlashCommandHighlight(workspaceSlashCommands);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  const visibleWorkspaceSlashCommands = useMemo(
    () =>
      filterWorkspaceSlashCommands(
        workspaceSlashCommands,
        workspaceSlashCommandState?.match ?? null,
        8,
      ),
    [workspaceSlashCommandState?.match, workspaceSlashCommands],
  );
  const restoreScrollFrameRef = useRef<number | null>(null);
  const itemDocumentsById = useMemo(
    () =>
      new Map(
        documents
          .filter((document) => isItemDocument(document))
          .map((document) => [document.id, document] as const),
      ),
    [documents],
  );
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor({
    extensions: [
      ProseMirrorStarterKit,
      markdownHighlight,
      workspaceDocumentWordNavigation,
      WorkspaceEntityReferenceMark,
      entityReferenceHighlight.extension,
      WorkspaceDocumentLink.configure({
        autolink: false,
        openOnClick: false,
        HTMLAttributes: {
          class: "center-workspace-documents-component-link",
        },
      }),
      WorkspaceDocumentCommentMark,
      workspaceSlashCommandHighlight.extension,
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "center-workspace-documents-prosemirror ProseMirror",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      if (readOnly) {
        return;
      }
      const nextHtml = sanitizeWorkspaceDocumentBodyHtml(currentEditor.getHTML());
      lastPublishedContentRef.current = nextHtml;
      onChange(nextHtml);
    },
  });
  useWorkspaceEditorUndoScope({
    id: `workspace.documents.editor.${documentId}`,
    label: "document text",
    editor,
    readOnly,
    priority: 130,
  });

  const refreshToolbarPosition = useCallback(() => {
    if (!editor || !editorFrameRef.current) {
      setToolbarPosition((current) => (current == null ? current : null));
      return;
    }
    const nextPosition = getEditorToolbarPosition(editor, editorFrameRef.current, toolbarRef.current);
    setToolbarPosition((current) => {
      if (nextPosition == null) {
        return current == null ? current : null;
      }
      if (
        current != null &&
        Math.abs(current.left - nextPosition.left) < 1 &&
        Math.abs(current.top - nextPosition.top) < 1
      ) {
        return current;
      }
      return nextPosition;
    });
  }, [editor]);

  const refreshSlashCommandMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || readOnly || searchDialogState != null) {
      setWorkspaceSlashCommandState(null);
      return;
    }
    const match = readWorkspaceSlashCommandMatchFromState(editor.state);
    if (!match) {
      setDismissedWorkspaceSlashCommandKey(null);
      setWorkspaceSlashCommandState(null);
      return;
    }
    const matchKey = workspaceSlashCommandMatchKey(match);
    if (matchKey === dismissedWorkspaceSlashCommandKey) {
      setWorkspaceSlashCommandState(null);
      return;
    }
    if (dismissedWorkspaceSlashCommandKey != null) {
      setDismissedWorkspaceSlashCommandKey(null);
    }
    const matches = filterWorkspaceSlashCommands(workspaceSlashCommands, match, 8);
    if (matches.length === 0) {
      setWorkspaceSlashCommandState(null);
      return;
    }
    const position = getEditorCursorOverlayPosition(
      editor,
      editorFrameRef.current,
      slashMenuRef.current,
    );
    if (!position) {
      setWorkspaceSlashCommandState(null);
      return;
    }
    setWorkspaceSlashCommandState({ match, position });
  }, [
    dismissedWorkspaceSlashCommandKey,
    editor,
    readOnly,
    searchDialogState,
    workspaceSlashCommands,
  ]);

  const refreshEntityMentionMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || readOnly || searchDialogState != null) {
      setEntityMentionState(null);
      return;
    }
    const match = readWorkspaceEntityMentionMatch(editor);
    if (!match) {
      setEntityMentionState(null);
      return;
    }
    const position = getEditorCursorOverlayPosition(
      editor,
      editorFrameRef.current,
      entityMenuRef.current,
    );
    if (!position) {
      setEntityMentionState(null);
      return;
    }
    setEntityMentionState({ match, position });
  }, [editor, readOnly, searchDialogState]);

  const insertEntityReference = useCallback(
    (entity: WorkspaceEntityReference) => {
      if (!editor || !entityMentionState) {
        return;
      }
      insertWorkspaceEntityReferenceInEditor({
        editor,
        match: entityMentionState.match,
        entity,
      });
      setEntityMentionState(null);
    },
    [editor, entityMentionState],
  );

  const dismissWorkspaceSlashCommandMenu = useCallback(() => {
    if (!workspaceSlashCommandState) {
      return;
    }
    setDismissedWorkspaceSlashCommandKey(
      workspaceSlashCommandMatchKey(workspaceSlashCommandState.match),
    );
    setWorkspaceSlashCommandState(null);
  }, [workspaceSlashCommandState]);

  useDismissWorkspaceSlashCommandMenu({
    open: workspaceSlashCommandState != null,
    menuRef: slashMenuRef,
    onDismiss: dismissWorkspaceSlashCommandMenu,
  });

  const openSearchCommandDialog = useCallback((command: DocumentsSearchCommandRange) => {
    setWorkspaceSlashCommandState(null);
    setSearchDialogState({
      range: command,
      query: command.query,
      sourceSelectionText: null,
      triggerEntityType: "document",
      triggerEntityId: documentId,
    });
  }, [documentId]);

  const selectWorkspaceSlashCommand = useCallback(
    (command: WorkspaceSlashCommandEntry) => {
      if (
        !editor ||
        workspaceSlashCommandState?.match.from == null ||
        workspaceSlashCommandState.match.to == null
      ) {
        return;
      }
      const completed = completeWorkspaceSlashCommandInEditor({
        editor,
        match: workspaceSlashCommandState.match,
        command,
      });
      if (!completed) {
        return;
      }
      suppressedEditorReferenceHoverCommandIdRef.current = command.id;
      setHoveredEditorReference(null);
      if (command.kind === "search") {
        openSearchCommandDialog({
          from: completed.from,
          to: completed.to,
          textFrom: completed.from,
          textTo: completed.to,
          query: "",
          typedCommand: command.command,
        });
        return;
      }
      setDismissedWorkspaceSlashCommandKey(
        completedWorkspaceSlashCommandMatchKey({
          from: completed.from,
          command,
        }),
      );
      setWorkspaceSlashCommandState(null);
      setSelectedWorkspaceSlashCommandIndex(0);
    },
    [editor, openSearchCommandDialog, workspaceSlashCommandState],
  );

  const cancelHoverHide = useCallback(() => {
    if (hoverHideTimerRef.current != null) {
      clearTimeout(hoverHideTimerRef.current);
      hoverHideTimerRef.current = null;
    }
  }, []);

  const queueHoverHide = useCallback(() => {
    cancelHoverHide();
    hoverHideTimerRef.current = setTimeout(() => {
      hoverHideTimerRef.current = null;
      setHoveredItemLink(null);
    }, 120);
  }, [cancelHoverHide]);

  const cancelEditorReferenceHoverHide = useCallback(() => {
    if (editorReferenceHoverHideTimerRef.current != null) {
      clearTimeout(editorReferenceHoverHideTimerRef.current);
      editorReferenceHoverHideTimerRef.current = null;
    }
  }, []);

  const queueEditorReferenceHoverHide = useCallback(() => {
    cancelEditorReferenceHoverHide();
    editorReferenceHoverHideTimerRef.current = setTimeout(() => {
      editorReferenceHoverHideTimerRef.current = null;
      setHoveredEditorReference(null);
    }, 120);
  }, [cancelEditorReferenceHoverHide]);

  const openInlineItemCreator = useCallback(
    (selection: DocumentsSelectionPayload, triggerButton: HTMLButtonElement) => {
      if (!editorFrameRef.current) {
        return;
      }
      setHoveredItemLink(null);
      setInlineItemCreator({
        selection,
        position: getAnchoredOverlayPosition(
          editorFrameRef.current,
          triggerButton.getBoundingClientRect(),
          itemCreatorCardRef.current,
        ),
      });
      setInlineItemTitle(normalizeItemTitleSeed(selection.text));
      setInlineItemBodyHtml("<p></p>");
    },
    [],
  );

  const openCommentDraft = useCallback(() => {
    if (!editor || !editorFrameRef.current || readOnly) {
      return;
    }
    const selection = getDocumentsSelectionPayload(editor, documentId);
    if (!selection) {
      return;
    }
    const selectionRect = getCurrentSelectionRect(editorFrameRef.current);
    setInlineItemCreator(null);
    setHoveredItemLink(null);
    setCommentDraft({
      selection,
      position: getAnchoredOverlayPosition(
        editorFrameRef.current,
        selectionRect,
      ),
    });
    setCommentDraftBody("");
  }, [documentId, editor, readOnly]);

  const cancelCommentDraft = useCallback(() => {
    if (commentDraftBody.trim() && typeof window !== "undefined") {
      const confirmed = window.confirm("Discard this comment?");
      if (!confirmed) {
        return;
      }
    }
    setCommentDraft(null);
    setCommentDraftBody("");
  }, [commentDraftBody]);

  const submitCommentDraft = useCallback(() => {
    if (!editor || commentDraft == null) {
      return;
    }
    const body = commentDraftBody.trim();
    if (!body) {
      return;
    }
    const id = crypto.randomUUID();
    const nextComment: WorkspaceDocumentComment = {
      id,
      from: commentDraft.selection.from,
      to: commentDraft.selection.to,
      selectedText: commentDraft.selection.text,
      body,
      createdAt: nowIso(),
    };
    editor
      .chain()
      .focus()
      .setTextSelection({
        from: commentDraft.selection.from,
        to: commentDraft.selection.to,
      })
      .setMark("workspaceDocumentComment", { commentId: id })
      .run();
    onChangeComments([...comments, nextComment]);
    setCommentDraft(null);
    setCommentDraftBody("");
    window.requestAnimationFrame(refreshToolbarPosition);
  }, [commentDraft, commentDraftBody, comments, editor, onChangeComments, refreshToolbarPosition]);

  const submitInlineItemCreator = useCallback(() => {
    if (inlineItemCreator == null) {
      return;
    }
    const created = onCreateItemFromSelection({
      selection: inlineItemCreator.selection,
      title: inlineItemTitle,
      bodyHtml: inlineItemBodyHtml,
    });
    if (!created) {
      return;
    }
    setInlineItemCreator(null);
    setInlineItemTitle("");
    setInlineItemBodyHtml("<p></p>");
  }, [inlineItemBodyHtml, inlineItemCreator, inlineItemTitle, onCreateItemFromSelection]);

  const handleInlineItemCreatorKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== "Enter" || (!event.metaKey && !event.ctrlKey)) {
        return;
      }
      event.preventDefault();
      submitInlineItemCreator();
    },
    [submitInlineItemCreator],
  );

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    workspaceSlashCommandHighlight.refresh(editor);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(refreshSlashCommandMenu);
    }
  }, [editor, refreshSlashCommandMenu, workspaceSlashCommandHighlight, workspaceSlashCommands]);

  useEffect(() => {
    setSelectedWorkspaceSlashCommandIndex(0);
  }, [workspaceSlashCommandState?.match.query]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    lastPublishedContentRef.current = content;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [documentId, content, editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    if (content === lastPublishedContentRef.current) {
      return;
    }
    lastPublishedContentRef.current = content;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  useEffect(() => {
    setToolbarPosition(null);
    lastPublishedContentRef.current = content;
    setInlineItemCreator(null);
    setInlineItemTitle("");
    setInlineItemBodyHtml("<p></p>");
    setCommentDraft(null);
    setCommentDraftBody("");
    setHoveredItemLink(null);
    setHoveredEditorReference(null);
    setSearchDialogState(null);
    setWorkspaceSlashCommandState(null);
    setDismissedWorkspaceSlashCommandKey(null);
    setSelectedWorkspaceSlashCommandIndex(0);
  }, [documentId]);

  useEffect(() => {
    return () => {
      if (hoverHideTimerRef.current != null) {
        clearTimeout(hoverHideTimerRef.current);
      }
      if (editorReferenceHoverHideTimerRef.current != null) {
        clearTimeout(editorReferenceHoverHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      hoveredItemLink != null &&
      !itemDocumentsById.has(hoveredItemLink.documentId)
    ) {
      setHoveredItemLink(null);
    }
  }, [hoveredItemLink, itemDocumentsById]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    if (restoreScrollFrameRef.current != null) {
      window.cancelAnimationFrame(restoreScrollFrameRef.current);
      restoreScrollFrameRef.current = null;
    }
    restoreScrollFrameRef.current = window.requestAnimationFrame(() => {
      restoreScrollFrameRef.current = null;
      const scrollEl = documentPageScrollRef.current;
      if (!scrollEl) {
        refreshToolbarPosition();
        return;
      }
      const storedScrollTop = readStoredDocumentEditorScrollTop(documentId) ?? 0;
      const maxScrollTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
      scrollEl.scrollTop = Math.min(storedScrollTop, maxScrollTop);
      refreshToolbarPosition();
    });
    return () => {
      if (restoreScrollFrameRef.current != null) {
        window.cancelAnimationFrame(restoreScrollFrameRef.current);
        restoreScrollFrameRef.current = null;
      }
    };
  }, [documentId, editor, refreshToolbarPosition]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    const scrollEl = documentPageScrollRef.current;
    if (!scrollEl) {
      return;
    }
    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    const flushScrollPosition = () => {
      if (saveTimer != null) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      writeStoredDocumentEditorScrollTop(documentId, scrollEl.scrollTop);
    };
    const queueScrollPositionSave = () => {
      if (saveTimer != null) {
        clearTimeout(saveTimer);
      }
      saveTimer = setTimeout(() => {
        saveTimer = null;
        writeStoredDocumentEditorScrollTop(documentId, scrollEl.scrollTop);
      }, 150);
    };
    scrollEl.addEventListener("scroll", queueScrollPositionSave, { passive: true });
    window.addEventListener("pagehide", flushScrollPosition);
    return () => {
      scrollEl.removeEventListener("scroll", queueScrollPositionSave);
      window.removeEventListener("pagehide", flushScrollPosition);
      flushScrollPosition();
    };
  }, [documentId, editor]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    const selectionSource = `workspace.documents.editor.${documentId}`;
    const queueRefresh = () => {
      window.requestAnimationFrame(refreshToolbarPosition);
      const selection = getDocumentsSelectionPayload(editor, documentId);
      if (!selection) {
        clearSelectionSource(selectionSource);
        return;
      }
      replaceSelectionSource(selectionSource, [{
        key: `document-text:${documentId}:${selection.from}:${selection.to}`,
        entityType: "document-text",
        entityId: `${documentId}:${selection.from}:${selection.to}`,
        label: `Selected text in document`,
        path: buildWorkspaceDocumentsPath(documentId),
        source: selectionSource,
        text: selection.text,
        meta: {
          documentId,
          from: selection.from,
          to: selection.to,
        },
      }]);
    };
    queueRefresh();
    editor.on("selectionUpdate", queueRefresh);
    editor.on("focus", queueRefresh);
    editor.on("blur", queueRefresh);
    editor.on("transaction", queueRefresh);
    document.addEventListener("selectionchange", queueRefresh);
    window.addEventListener("resize", queueRefresh);
    window.addEventListener("scroll", queueRefresh, true);
    return () => {
      clearSelectionSource(selectionSource);
      editor.off("selectionUpdate", queueRefresh);
      editor.off("focus", queueRefresh);
      editor.off("blur", queueRefresh);
      editor.off("transaction", queueRefresh);
      document.removeEventListener("selectionchange", queueRefresh);
      window.removeEventListener("resize", queueRefresh);
      window.removeEventListener("scroll", queueRefresh, true);
    };
  }, [clearSelectionSource, documentId, editor, refreshToolbarPosition, replaceSelectionSource]);

  useEffect(() => {
    if (toolbarPosition == null || typeof window === "undefined") {
      return;
    }
    window.requestAnimationFrame(refreshToolbarPosition);
  }, [toolbarPosition != null, refreshToolbarPosition]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorDom = editor.view.dom;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (entityMentionState) {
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
      if (workspaceSlashCommandState && visibleWorkspaceSlashCommands.length > 0) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSelectedWorkspaceSlashCommandIndex(
            (index) => (index + 1) % visibleWorkspaceSlashCommands.length,
          );
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setSelectedWorkspaceSlashCommandIndex(
            (index) =>
              (index - 1 + visibleWorkspaceSlashCommands.length) %
              visibleWorkspaceSlashCommands.length,
          );
          return;
        }
        if (
          (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) ||
          event.key === "Tab"
        ) {
          event.preventDefault();
          const selected =
            visibleWorkspaceSlashCommands[selectedWorkspaceSlashCommandIndex] ??
            visibleWorkspaceSlashCommands[0];
          if (selected) {
            selectWorkspaceSlashCommand(selected);
          }
          return;
        }
      }
      if (event.key === "Escape" && workspaceSlashCommandState != null) {
        event.preventDefault();
        setWorkspaceSlashCommandState(null);
        setEntityMentionState(null);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.altKey && event.key.toLowerCase() === "c") {
        event.preventDefault();
        openCommentDraft();
        return;
      }
      if (!event.metaKey && !event.ctrlKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          editor.commands.redo();
          return;
        }
        editor.commands.undo();
        return;
      }
      if (key === "y") {
        event.preventDefault();
        editor.commands.redo();
      }
    };
    editorDom.addEventListener("keydown", onKeyDown, true);
    return () => {
      editorDom.removeEventListener("keydown", onKeyDown, true);
    };
  }, [
    editor,
    entityMentionMenu,
    entityMentionState,
    openCommentDraft,
    selectWorkspaceSlashCommand,
    selectedWorkspaceSlashCommandIndex,
    visibleWorkspaceSlashCommands,
    workspaceSlashCommandState,
  ]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    const queueRefresh = () => {
      window.requestAnimationFrame(refreshSlashCommandMenu);
      window.requestAnimationFrame(refreshEntityMentionMenu);
    };
    queueRefresh();
    editor.on("transaction", queueRefresh);
    editor.on("selectionUpdate", queueRefresh);
    editor.on("focus", queueRefresh);
    editor.on("blur", queueRefresh);
    window.addEventListener("resize", queueRefresh);
    window.addEventListener("scroll", queueRefresh, true);
    return () => {
      editor.off("transaction", queueRefresh);
      editor.off("selectionUpdate", queueRefresh);
      editor.off("focus", queueRefresh);
      editor.off("blur", queueRefresh);
      window.removeEventListener("resize", queueRefresh);
      window.removeEventListener("scroll", queueRefresh, true);
    };
  }, [editor, refreshEntityMentionMenu, refreshSlashCommandMenu]);

  useEffect(() => {
    if (!onReady) {
      return;
    }
    if (!editor) {
      onReady(null);
      return;
    }
    onReady({
      linkSelectionToComponent: (selection, componentId) =>
        editor
          .chain()
          .focus()
          .setTextSelection({ from: selection.from, to: selection.to })
          .setLink({
            href: buildDocumentComponentHref(componentId),
          })
          .run(),
      linkSelectionToHref: (selection, href) =>
        editor
          .chain()
          .focus()
          .setTextSelection({ from: selection.from, to: selection.to })
          .setLink({ href })
          .run(),
      unlinkComponentSelection: (selection) =>
        editor
          .chain()
          .focus()
          .setTextSelection({ from: selection.from, to: selection.to })
          .extendMarkRange("link")
          .unsetLink()
          .run(),
      unlinkSelection: (selection) =>
        editor
          .chain()
          .focus()
          .setTextSelection({ from: selection.from, to: selection.to })
          .extendMarkRange("link")
          .unsetLink()
          .run(),
    });
    return () => {
      onReady(null);
    };
  }, [editor, onReady]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorDom = editor.view.dom;
    const handleMouseDown = (event: globalThis.MouseEvent) => {
      const link = resolveEditorLinkElement(event.target);
      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }
      if (
        parseDocumentComponentHref(link.getAttribute("href")) ||
        parseDocumentDocumentHref(link.getAttribute("href")) ||
        parseDocumentSearchSessionHref(link.getAttribute("href"))
      ) {
        event.preventDefault();
      }
    };
    const handleClick = (event: globalThis.MouseEvent) => {
      const link = resolveEditorLinkElement(event.target);
      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }
      const componentId = parseDocumentComponentHref(link.getAttribute("href"));
      if (componentId) {
        event.preventDefault();
        event.stopPropagation();
        onOpenComponent(componentId);
        return;
      }
      const targetDocumentId = parseDocumentDocumentHref(link.getAttribute("href"));
      if (targetDocumentId) {
        event.preventDefault();
        event.stopPropagation();
        onOpenDocumentLink(targetDocumentId, event);
        return;
      }
      const searchSessionId = parseDocumentSearchSessionHref(link.getAttribute("href"));
      if (!searchSessionId) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onOpenSearchSession(searchSessionId);
    };
    editorDom.addEventListener("mousedown", handleMouseDown, true);
    editorDom.addEventListener("click", handleClick, true);
    return () => {
      editorDom.removeEventListener("mousedown", handleMouseDown, true);
      editorDom.removeEventListener("click", handleClick, true);
    };
  }, [editor, onOpenComponent, onOpenDocumentLink, onOpenSearchSession]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorDom = editor.view.dom;
    const handlePointerOver = (event: globalThis.PointerEvent) => {
      const link = resolveEditorLinkElement(event.target);
      if (!link || !editorDom.contains(link) || !editorFrameRef.current) {
        return;
      }
      const targetDocumentId = parseDocumentDocumentHref(link.getAttribute("href"));
      if (!targetDocumentId) {
        return;
      }
      const itemDocument = itemDocumentsById.get(targetDocumentId);
      if (!itemDocument) {
        return;
      }
      cancelHoverHide();
      setHoveredItemLink({
        documentId: itemDocument.id,
        title: itemDocument.title.trim() || "Untitled item",
        previewText: summarizeDocumentBodyHtml(itemDocument.bodyHtml),
        position: getAnchoredOverlayPosition(
          editorFrameRef.current,
          link.getBoundingClientRect(),
          itemHoverCardRef.current,
        ),
      });
    };
    const handlePointerOut = (event: globalThis.PointerEvent) => {
      const link = resolveEditorLinkElement(event.target);
      if (!link || !editorDom.contains(link)) {
        return;
      }
      const targetDocumentId = parseDocumentDocumentHref(link.getAttribute("href"));
      if (!targetDocumentId || !itemDocumentsById.has(targetDocumentId)) {
        return;
      }
      if (
        event.relatedTarget instanceof Node &&
        itemHoverCardRef.current?.contains(event.relatedTarget)
      ) {
        return;
      }
      queueHoverHide();
    };
    editorDom.addEventListener("pointerover", handlePointerOver, true);
    editorDom.addEventListener("pointerout", handlePointerOut, true);
    return () => {
      editorDom.removeEventListener("pointerover", handlePointerOver, true);
      editorDom.removeEventListener("pointerout", handlePointerOut, true);
    };
  }, [cancelHoverHide, editor, itemDocumentsById, queueHoverHide]);

  useEffect(() => {
    if (!editor || typeof window === "undefined") {
      return;
    }
    const editorDom = editor.view.dom;
    const showEditorReferenceHover = (target: EventTarget | null) => {
      const element = resolveEditorReferenceElement(target);
      if (!element || !editorDom.contains(element) || !editorFrameRef.current) {
        return;
      }
      if (
        element.classList.contains("center-workspace-slash-command-valid") &&
        element.dataset.workspaceSlashCommandId?.trim() ===
          suppressedEditorReferenceHoverCommandIdRef.current
      ) {
        return;
      }
      cancelEditorReferenceHoverHide();
      const hover = readHoveredEditorReference({
        element,
        slashCommands: workspaceSlashCommands,
        position: getAnchoredOverlayPosition(
          editorFrameRef.current,
          element.getBoundingClientRect(),
          editorReferenceHoverCardRef.current,
        ),
      });
      setHoveredEditorReference(hover);
    };
    const handlePointerOver = (event: globalThis.PointerEvent) => {
      showEditorReferenceHover(event.target);
    };
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      if (suppressedEditorReferenceHoverCommandIdRef.current == null) {
        return;
      }
      suppressedEditorReferenceHoverCommandIdRef.current = null;
      showEditorReferenceHover(event.target);
    };
    const handlePointerOut = (event: globalThis.PointerEvent) => {
      const element = resolveEditorReferenceElement(event.target);
      if (!element || !editorDom.contains(element)) {
        return;
      }
      if (
        event.relatedTarget instanceof Node &&
        editorReferenceHoverCardRef.current?.contains(event.relatedTarget)
      ) {
        return;
      }
      queueEditorReferenceHoverHide();
    };
    editorDom.addEventListener("pointerover", handlePointerOver, true);
    editorDom.addEventListener("pointermove", handlePointerMove, true);
    editorDom.addEventListener("pointerout", handlePointerOut, true);
    return () => {
      editorDom.removeEventListener("pointerover", handlePointerOver, true);
      editorDom.removeEventListener("pointermove", handlePointerMove, true);
      editorDom.removeEventListener("pointerout", handlePointerOut, true);
    };
  }, [
    cancelEditorReferenceHoverHide,
    editor,
    queueEditorReferenceHoverHide,
    workspaceSlashCommands,
  ]);

  return (
    <div ref={editorFrameRef} style={editorFrameStyle}>
      {searchDialogState ? (
        <DocumentsSearchCommandDialog
          state={searchDialogState}
          onClose={() => setSearchDialogState(null)}
          onOpenSession={onOpenSearchSession}
          onConfirm={({ query, result, sessionId }) => {
            if (!editor) {
              return;
            }
            editor.commands.insertContentAt(
              {
                from: searchDialogState.range?.from ?? editor.state.selection.from,
                to: searchDialogState.range?.to ?? editor.state.selection.to,
              },
              buildWorkspaceSearchResultHtml({ query, result, sessionId }),
            );
            setSearchDialogState(null);
          }}
        />
      ) : null}
      {workspaceSlashCommandState && visibleWorkspaceSlashCommands.length > 0 ? (
        <WorkspaceSlashCommandMenu
          position={workspaceSlashCommandState.position}
          commands={visibleWorkspaceSlashCommands}
          selectedIndex={selectedWorkspaceSlashCommandIndex}
          menuRef={slashMenuRef}
          onHover={setSelectedWorkspaceSlashCommandIndex}
          onSelect={selectWorkspaceSlashCommand}
        />
      ) : null}
      <WorkspaceEntityReferenceMenu
        query={entityMentionState?.match.query ?? ""}
        open={entityMentionState != null}
        selectedIndex={entityMentionMenu.selectedIndex}
        anchor={entityMentionState?.position ?? null}
        menuRef={entityMenuRef}
        onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
        onSelect={insertEntityReference}
      />
      {commentDraft ? (
        <div
          style={{
            ...floatingOverlayCardStyle,
            left: commentDraft.position.left,
            top: commentDraft.position.top,
          }}
        >
          <p style={floatingOverlayHeaderStyle}>Comment</p>
          <textarea
            autoFocus
            value={commentDraftBody}
            onChange={(event) => setCommentDraftBody(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                cancelCommentDraft();
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submitCommentDraft();
              }
            }}
            placeholder="Add a comment"
            aria-label="Comment text"
            rows={3}
            style={{
              ...inputStyle,
              width: "100%",
              minHeight: "5rem",
              padding: "0.55rem 0.65rem",
              resize: "vertical",
            }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
            <WorkspaceButton
              type="button"
              appearance="fileBrowserDialogCancel"
              onClick={cancelCommentDraft}
            >
              Cancel
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="fileBrowserDialogConfirm"
              disabled={!commentDraftBody.trim()}
              onClick={submitCommentDraft}
            >
              Comment
            </WorkspaceButton>
          </div>
        </div>
      ) : null}
      {editor && toolbarPosition && !readOnly ? (
        <DocumentsSelectionToolbar
          documentId={documentId}
          editor={editor}
          position={toolbarPosition}
          onRefresh={refreshToolbarPosition}
          onOpenLinkChooser={onOpenLinkChooser}
          onOpenItemCreator={openInlineItemCreator}
          onRequestRemoveComponent={onRequestRemoveComponent}
          onRequestRemoveDocumentLink={onRequestRemoveDocumentLink}
          toolbarRef={toolbarRef}
        />
      ) : null}
      {inlineItemCreator ? (
        <div
          ref={itemCreatorCardRef}
          style={{
            ...floatingOverlayCardStyle,
            left: inlineItemCreator.position.left,
            top: inlineItemCreator.position.top,
          }}
        >
          <p style={floatingOverlayHeaderStyle}>Create item</p>
          <div>
            <div style={floatingOverlayHeaderStyle}>Selected text</div>
            <div style={{ color: "var(--workspace-text)", lineHeight: 1.45 }}>
              {inlineItemCreator.selection.text}
            </div>
          </div>
          <input
            type="text"
            value={inlineItemTitle}
            onChange={(event) => setInlineItemTitle(event.currentTarget.value)}
            onKeyDown={handleInlineItemCreatorKeyDown}
            placeholder="Item name"
            aria-label="Item name"
            style={{
              ...inputStyle,
              width: "100%",
              padding: "0.55rem 0.65rem",
            }}
          />
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <div style={floatingOverlayHeaderStyle}>Freeform notes</div>
            <DocumentsInlineNotesEditor
              value={inlineItemBodyHtml}
              onChange={setInlineItemBodyHtml}
              onSubmitShortcut={submitInlineItemCreator}
              sourceSelectionText={inlineItemCreator.selection.text}
              onOpenSearchSession={onOpenSearchSession}
            />
            <div style={{ color: "var(--workspace-text-muted)", fontSize: "0.75rem", lineHeight: 1.45 }}>
              Type <code>/search</code> and press Enter to search the web from the selected text.
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
            <WorkspaceButton
              type="button"
              appearance="fileBrowserDialogCancel"
              onClick={() => setInlineItemCreator(null)}
            >
              Cancel
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="fileBrowserDialogConfirm"
              onClick={submitInlineItemCreator}
            >
              Create item ⌘↵
            </WorkspaceButton>
          </div>
        </div>
      ) : null}
      {hoveredItemLink ? (
        <div
          ref={itemHoverCardRef}
          onMouseEnter={cancelHoverHide}
          onMouseLeave={queueHoverHide}
          style={{
            ...floatingOverlayCardStyle,
            left: hoveredItemLink.position.left,
            top: hoveredItemLink.position.top,
          }}
        >
          <p style={floatingOverlayHeaderStyle}>Item</p>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.92rem" }}>
            {hoveredItemLink.title}
          </strong>
          {hoveredItemLink.previewText ? (
            <p style={{ ...mutedTextStyle, margin: 0, lineHeight: 1.45 }}>
              {hoveredItemLink.previewText}
            </p>
          ) : (
            <p style={{ ...mutedTextStyle, margin: 0 }}>No extra notes yet.</p>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              onClick={(event) => {
                cancelHoverHide();
                setHoveredItemLink(null);
                onOpenDocumentLink(hoveredItemLink.documentId, event);
              }}
            >
              Open item doc
            </WorkspaceButton>
          </div>
        </div>
      ) : null}
      {hoveredEditorReference ? (
        <DocumentsEditorReferenceHoverCard
          hover={hoveredEditorReference}
          cardRef={editorReferenceHoverCardRef}
          onMouseEnter={cancelEditorReferenceHoverHide}
          onMouseLeave={queueEditorReferenceHoverHide}
        />
      ) : null}
      <WorkspaceDocumentPageViewport
        documentId={documentId}
        readOnly={readOnly}
        navigate={navigate}
        search={search}
        scrollRef={documentPageScrollRef}
      >
        {comments.length > 0 ? (
          <div className="center-workspace-documents-comment-rail" aria-label="Document comments">
            {comments.map((comment) => (
              <button
                key={comment.id}
                type="button"
                className="center-workspace-documents-comment-widget"
                title={comment.selectedText}
                onClick={() => {
                  editor
                    ?.chain()
                    .focus()
                    .setTextSelection({
                      from: comment.from,
                      to: comment.to,
                    })
                    .run();
                }}
              >
                <FiMessageCircle aria-hidden size={14} />
                <span>{comment.body}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="center-workspace-documents-page-sheet">
          <ProseMirrorMarkdownTokenStyles />
          <ProseMirrorEditorContent editor={editor} style={editorRootStyle} />
        </div>
      </WorkspaceDocumentPageViewport>
    </div>
  );
}

export function WorkspaceDocumentsEditorStyles() {
  useWorkspaceEntityReferenceStyles();
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const id = "center-workspace-documents-editor-styles";
    if (document.getElementById(id)) {
      return;
    }
    const style = document.createElement("style");
    style.id = id;
    style.textContent = `
      .center-workspace-documents-page-scroll {
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        padding: clamp(2.25rem, 3.2vw, 3rem) clamp(1.5rem, 2.5vw, 2.5rem)
          clamp(2.5rem, 3.1vw, 2.85rem);
        background: var(--workspace-bg);
      }
      .center-workspace-documents-page-center {
        --center-workspace-documents-page-max: 56rem;
        --center-workspace-documents-sheet-pad-x: clamp(2.5rem, 4.5vw, 3rem);
        --center-workspace-documents-sheet-pad-y-start: clamp(3rem, 6.5vh, 3.75rem);
        --center-workspace-documents-sheet-pad-y-end: clamp(3.75rem, 7.5vh, 5rem);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: safe center;
        min-height: 100%;
        position: relative;
        box-sizing: border-box;
      }
      .center-workspace-documents-comment-rail {
        position: absolute;
        top: var(--center-workspace-documents-sheet-pad-y-start);
        left: calc(50% + min(50%, var(--center-workspace-documents-page-max)) / 2 + 0.8rem);
        width: 10rem;
        display: grid;
        gap: 0.45rem;
        align-content: start;
        z-index: 4;
      }
      .center-workspace-documents-comment-widget {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0.4rem;
        align-items: start;
        min-width: 0;
        padding: 0.45rem 0.55rem;
        border: 1px solid color-mix(in srgb, var(--workspace-accent-yellow) 44%, var(--workspace-border));
        border-radius: 0.55rem;
        background: color-mix(in srgb, var(--workspace-accent-yellow) 10%, var(--workspace-panel));
        color: var(--workspace-text-soft);
        box-shadow: var(--workspace-shadow);
        font: inherit;
        font-size: 0.74rem;
        line-height: 1.35;
        text-align: left;
        cursor: pointer;
      }
      .center-workspace-documents-comment-widget span {
        min-width: 0;
        overflow: hidden;
        display: -webkit-box;
        -webkit-line-clamp: 4;
        -webkit-box-orient: vertical;
      }
      .center-workspace-documents-page-sheet {
        width: min(100%, var(--center-workspace-documents-page-max));
        max-width: var(--center-workspace-documents-page-max);
        position: relative;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        min-height: min(380mm, calc(100vh - 7.5rem));
        padding: var(--center-workspace-documents-sheet-pad-y-start)
          var(--center-workspace-documents-sheet-pad-x) var(--center-workspace-documents-sheet-pad-y-end);
        border-radius: 1.35rem;
        background: linear-gradient(
          180deg,
          var(--workspace-surface-elevated) 0%,
          var(--workspace-panel) 40%,
          var(--workspace-panel) 100%
        );
        border: 1px solid var(--workspace-border-soft);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.05) inset,
          0 12px 32px rgba(0, 0, 0, 0.36),
          var(--workspace-shadow);
        overflow: hidden;
      }
      .center-workspace-documents-attachments {
        width: min(100%, var(--center-workspace-documents-page-max));
        max-width: var(--center-workspace-documents-page-max);
        box-sizing: border-box;
        padding-left: 0;
        padding-right: 0;
        margin-top: calc(1rem + var(--workspace-column-content-y-gap));
        margin-left: auto;
        margin-right: auto;
        padding-bottom: 0.5rem;
        flex-shrink: 0;
        align-self: center;
      }
      .center-workspace-documents-prosemirror {
        color: var(--workspace-text-soft);
        flex: 1;
        min-height: 100%;
        outline: none;
        line-height: 1.72;
        font-size: 0.95rem;
        font-family: var(--workspace-editor-font);
        letter-spacing: 0.002em;
        caret-color: var(--workspace-accent-cyan);
        box-sizing: border-box;
        tab-size: 2;
      }
      .center-workspace-documents-prosemirror:focus,
      .center-workspace-documents-prosemirror:focus-visible,
      .center-workspace-documents-prosemirror.ProseMirror-focused {
        outline: none !important;
        box-shadow: none !important;
      }
      .center-workspace-documents-prosemirror > *:first-child {
        margin-top: 0;
      }
      .center-workspace-documents-prosemirror::selection,
      .center-workspace-documents-prosemirror *::selection {
        background: rgba(164, 136, 224, 0.28);
      }
      .center-workspace-slash-command-valid {
        position: relative;
        display: inline;
        padding: 0;
        border-radius: 0;
        color: #f472b6;
        background: transparent;
        box-shadow: none;
        font-weight: 700;
        cursor: help;
        white-space: nowrap;
      }
      .center-workspace-entity-reference {
        position: relative;
        display: inline;
        padding: 0;
        border-radius: 0;
        color: #38bdf8;
        background: transparent;
        box-shadow: none;
        font-weight: 700;
        cursor: default;
        white-space: nowrap;
      }
      .center-workspace-slash-command-valid:hover,
      .center-workspace-entity-reference:hover {
        z-index: 90;
      }
      .center-workspace-slash-command-valid:hover {
        color: #f9a8d4;
        text-decoration: underline;
        text-decoration-thickness: 0.08em;
        text-underline-offset: 0.14em;
      }
      .center-workspace-entity-reference:hover {
        color: #7dd3fc;
        text-decoration: underline;
        text-decoration-thickness: 0.08em;
        text-underline-offset: 0.14em;
      }
      .center-workspace-documents-prosemirror p,
      .center-workspace-documents-prosemirror blockquote,
      .center-workspace-documents-prosemirror h1,
      .center-workspace-documents-prosemirror h2,
      .center-workspace-documents-prosemirror h3 {
        margin: 0 0 0.8rem;
      }
      .center-workspace-documents-prosemirror ul,
      .center-workspace-documents-prosemirror ol {
        margin: 0 0 0.8rem;
        padding-left: 1.6rem;
        list-style-position: outside;
      }
      .center-workspace-documents-prosemirror ul {
        list-style-type: disc;
      }
      .center-workspace-documents-prosemirror ol {
        list-style-type: decimal;
      }
      .center-workspace-documents-prosemirror li {
        margin: 0 0 0.26rem;
        display: list-item;
      }
      .center-workspace-documents-prosemirror li:last-child {
        margin-bottom: 0;
      }
      .center-workspace-documents-prosemirror li::marker {
        color: var(--workspace-accent-cyan);
      }
      .center-workspace-documents-prosemirror li > p {
        margin: 0 0 0.28rem;
      }
      .center-workspace-documents-prosemirror li > p:last-child {
        margin-bottom: 0;
      }
      .center-workspace-documents-prosemirror h1,
      .center-workspace-documents-prosemirror h2,
      .center-workspace-documents-prosemirror h3 {
        position: relative;
        padding-left: 2rem;
        color: var(--workspace-text);
        line-height: 1.25;
        font-weight: 600;
        letter-spacing: -0.012em;
      }
      .center-workspace-documents-prosemirror h1 {
        font-size: 1.2rem;
      }
      .center-workspace-documents-prosemirror h2 {
        font-size: 1.05rem;
      }
      .center-workspace-documents-prosemirror h3 {
        font-size: 0.98rem;
      }
      .center-workspace-documents-prosemirror h1::before,
      .center-workspace-documents-prosemirror h2::before,
      .center-workspace-documents-prosemirror h3::before {
        position: absolute;
        left: 0;
        top: 0;
        color: var(--workspace-accent-purple);
        font-weight: 700;
      }
      .center-workspace-documents-prosemirror h1::before {
        content: "#";
      }
      .center-workspace-documents-prosemirror h2::before {
        content: "##";
      }
      .center-workspace-documents-prosemirror h3::before {
        content: "###";
      }
      .center-workspace-documents-prosemirror blockquote {
        position: relative;
        margin-left: 0;
        padding: 0.1rem 0 0.1rem 1.8rem;
        border-left: none;
        color: var(--workspace-text-soft);
        background: linear-gradient(90deg, rgba(224, 102, 184, 0.08), transparent 70%);
      }
      .center-workspace-documents-prosemirror blockquote::before {
        content: ">";
        position: absolute;
        left: 0.25rem;
        top: 0;
        color: var(--workspace-accent-pink);
        font-weight: 700;
      }
      .center-workspace-documents-prosemirror strong {
        color: var(--workspace-accent-yellow);
      }
      .center-workspace-documents-prosemirror em {
        color: var(--workspace-accent-pink);
      }
      .center-workspace-documents-prosemirror code {
        padding: 0.08rem 0.32rem;
        border: 1px solid var(--workspace-border-soft);
        border-radius: 0.35rem;
        background: rgba(164, 136, 224, 0.12);
        color: var(--workspace-accent-green);
        font-family: var(--workspace-editor-font);
        font-size: 0.92em;
      }
      .center-workspace-documents-prosemirror pre {
        margin: 0 0 0.8rem;
        padding: 0.9rem 1rem;
        border: 1px solid var(--workspace-border);
        border-radius: 0.7rem;
        overflow-x: auto;
        background: var(--workspace-surface-strong);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
      }
      .center-workspace-documents-prosemirror pre code {
        padding: 0;
        border: none;
        border-radius: 0;
        background: transparent;
        color: var(--workspace-text-soft);
      }
      .center-workspace-documents-prosemirror a.center-workspace-documents-component-link {
        color: var(--workspace-accent-cyan);
        text-decoration: none;
        border-bottom: 1px solid rgba(34, 211, 238, 0.4);
        box-shadow: inset 0 -0.08rem 0 rgba(34, 211, 238, 0.08);
        cursor: pointer;
        transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .center-workspace-documents-prosemirror a.center-workspace-documents-component-link:hover {
        color: var(--workspace-text);
        border-color: var(--workspace-accent-cyan);
        background: rgba(34, 211, 238, 0.12);
      }
      .center-workspace-documents-comment-mark {
        border-bottom: 2px solid color-mix(in srgb, var(--workspace-accent-yellow) 72%, transparent);
        background: color-mix(in srgb, var(--workspace-accent-yellow) 16%, transparent);
        border-radius: 0.16rem;
      }
      @media (max-width: 960px) {
        .center-workspace-documents-comment-rail {
          position: static;
          width: min(100%, var(--center-workspace-documents-page-max));
          margin-bottom: 0.65rem;
        }
      }
      @keyframes center-workspace-persist-spin {
        to {
          transform: rotate(360deg);
        }
      }
      .center-workspace-persist-spin {
        animation: center-workspace-persist-spin 0.65s linear infinite;
        display: block;
      }
    `;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);
  return null;
}

function WorkspaceDocumentFormPanel({
  document,
  readOnly,
  navigate,
  search,
  onUpdateForm,
  onSubmitForm,
  onFormSubmitSlot,
}: {
  document: WorkspaceDocument;
  readOnly: boolean;
  navigate: (pathname: string, search?: string) => void;
  search: string;
  onUpdateForm: (form: WorkspaceDocumentForm) => void;
  onSubmitForm: (values: Record<string, unknown>) => Promise<void> | void;
  /** Puts the primary submit control in the document tags context row (linked via the form id). */
  onFormSubmitSlot?: (slot: ReactNode | null) => void;
}) {
  const formDomId = useId();
  const form = document.form ?? createDefaultWorkspaceDocumentForm(document.title);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [schemaText, setSchemaText] = useState(() => JSON.stringify(form.schema, null, 2));
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fields = useMemo(() => readWorkspaceFormFields(form), [form]);
  const requiredKeys = useMemo(() => readWorkspaceFormRequiredKeys(form), [form]);

  useEffect(() => {
    setSchemaText(JSON.stringify(form.schema, null, 2));
  }, [form.schema]);

  const saveSchema = useCallback(() => {
    try {
      const parsed = JSON.parse(schemaText) as unknown;
      if (!isPlainJsonObject(parsed)) {
        setSchemaError("Schema must be a JSON object.");
        return;
      }
      setSchemaError(null);
      onUpdateForm({
        ...form,
        schema: parsed,
      });
    } catch (error) {
      setSchemaError(error instanceof Error ? error.message : "Invalid JSON schema.");
    }
  }, [form, onUpdateForm, schemaText]);

  const submit = useCallback(async () => {
    const missing = [...requiredKeys].filter((key) => {
      const value = values[key];
      return value == null || value === "";
    });
    if (missing.length > 0) {
      setSubmitError(`Required fields missing: ${missing.join(", ")}`);
      return;
    }
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onSubmitForm(values);
      setValues({});
    } catch (error) {
      setSubmitError(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to submit form.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [onSubmitForm, requiredKeys, values]);

  useLayoutEffect(() => {
    if (!onFormSubmitSlot) {
      return;
    }
    onFormSubmitSlot(
      <WorkspaceButton
        type="submit"
        form={formDomId}
        appearance="secondaryOutline"
        disabled={readOnly || isSubmitting}
      >
        {isSubmitting ? "Submitting…" : "Submit"}
      </WorkspaceButton>,
    );
    return () => {
      onFormSubmitSlot(null);
    };
  }, [onFormSubmitSlot, formDomId, readOnly, isSubmitting]);

  const formCreateHandoffGap: CSSProperties = { display: "grid", gap: "1.05rem" };
  const formCreateIntroPanelStyle: CSSProperties = {
    display: "grid",
    gap: "0.75rem",
    padding: "0.95rem",
    borderRadius: "0.95rem",
    border: "1px solid var(--workspace-border)",
    background: "var(--workspace-panel-soft)",
  };

  return (
    <WorkspaceDocumentPageViewport
      documentId={document.id}
      readOnly={readOnly}
      navigate={navigate}
      search={search}
    >
      <form
        id={formDomId}
        className="center-workspace-documents-page-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        style={formCreateHandoffGap}
      >
        <div style={formCreateIntroPanelStyle}>
          <strong style={{ fontSize: "0.92rem", color: "var(--workspace-text)" }}>Form</strong>
          <p style={{ margin: 0, color: "var(--workspace-text-muted)", fontSize: "0.84rem", lineHeight: 1.55 }}>
            Fill this page to create a normal document linked back to {readWorkspaceFormTitle(form, document.title)}.
          </p>
        </div>
        {fields.length > 0 ? (
          <div style={{ display: "grid", ...formCreateHandoffGap, alignContent: "start" }}>
            {fields.map((field) => (
              <WorkspaceFormFieldControl
                key={field.key}
                label={
                  <>
                    {field.title}
                    {requiredKeys.has(field.key) ? " *" : ""}
                  </>
                }
                hint={field.description}
              >
                {renderWorkspaceFormInput({
                  field,
                  value: values[field.key],
                  disabled: readOnly || isSubmitting,
                  onChange: (value) => {
                    setValues((current) => ({
                      ...current,
                      [field.key]: value,
                    }));
                  },
                })}
              </WorkspaceFormFieldControl>
            ))}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              placeItems: "center",
              flex: 1,
              minHeight: "14rem",
              border: "1px dashed var(--workspace-border)",
              borderRadius: "0.95rem",
              background: "var(--workspace-panel-soft)",
              padding: "1rem",
            }}
          >
            <p style={{ ...mutedTextStyle, margin: 0, textAlign: "center", lineHeight: 1.5 }}>
              Add JSON Schema properties to render fields for this form.
            </p>
          </div>
        )}
        {submitError ? (
          <WorkspaceErrorToast actionName="workspace.documents.form" message={submitError} />
        ) : null}
      </form>
      {!readOnly ? (
        <details
          style={{
            width: "min(100%, var(--center-workspace-documents-page-max))",
            boxSizing: "border-box",
            marginTop: "1rem",
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.8rem",
            background: "var(--workspace-panel-soft)",
            padding: "0.9rem 1rem",
          }}
        >
          <summary style={{ cursor: "pointer", color: "var(--workspace-text-soft)", fontWeight: 700 }}>
            JSON Schema metadata
          </summary>
          <div style={{ display: "grid", gap: "0.55rem", marginTop: "0.85rem" }}>
            <textarea
              value={schemaText}
              onChange={(event) => setSchemaText(event.currentTarget.value)}
              spellCheck={false}
              rows={10}
              style={{
                width: "100%",
                minWidth: 0,
                border: "1px solid var(--workspace-border)",
                borderRadius: "0.6rem",
                background: "var(--workspace-surface-strong)",
                color: "var(--workspace-text)",
                padding: "0.7rem",
                fontFamily: "var(--workspace-editor-font)",
                fontSize: "0.82rem",
                resize: "vertical",
              }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
              <WorkspaceButton type="button" appearance="secondaryOutline" onClick={saveSchema}>
                Save schema
              </WorkspaceButton>
              {schemaError ? (
                <span style={{ ...mutedTextStyle, color: "var(--workspace-accent-red)" }}>
                  {schemaError}
                </span>
              ) : null}
            </div>
          </div>
        </details>
      ) : null}
    </WorkspaceDocumentPageViewport>
  );
}

export function WorkspaceDocumentDockColumn({
  document,
  documents,
  availableTags = [],
  activeDocument,
  isActive,
  isPreviewingRevision,
  persistUi,
  canClose,
  onFocus,
  onClose,
  onUpdateTitle,
  onUpdateBody,
  onUpdateComments,
  onUpdateTime,
  onUpdateTags = () => {},
  onAddConnection,
  onRemoveConnection,
  onUpdateForm = () => {},
  onUpdateSchedule = () => {},
  onSubmitForm = () => {},
  onEnterEditScope,
  onLeaveEditScope,
  onOpenLinkChooser,
  onCreateItemFromSelection,
  onOpenComponent,
  onOpenDocumentLink,
  onOpenSearchSession,
  onRequestRemoveComponent,
  onRequestRemoveDocumentLink,
  onReady,
  branch,
  branchActionInFlight,
  branchErrorMessage,
  branchReviewInFlight,
  canEditBranch,
  canReviewBranch,
  onMergeBranch,
  onRejectBranch,
  onSubmitBranch,
  dragHandleProps,
  navigate,
  search,
}: {
  document: WorkspaceDocument;
  documents: WorkspaceDocument[];
  availableTags?: readonly string[];
  activeDocument: WorkspaceDocument;
  isActive: boolean;
  isPreviewingRevision: boolean;
  persistUi: "idle" | "saving" | "saved";
  canClose: boolean;
  navigate: (pathname: string, search?: string) => void;
  search: string;
  onFocus: () => void;
  onClose: () => void;
  onUpdateTitle: (title: string) => void;
  onUpdateBody: (bodyHtml: string) => void;
  onUpdateComments: (comments: WorkspaceDocumentComment[]) => void;
  onUpdateTime: (timeIso: string) => void;
  onUpdateTags?: (tags: string[]) => void;
  onAddConnection: (connection: WorkspaceDocumentConnection) => void;
  onRemoveConnection: (entity: WorkspaceBoundaryEntityReference) => void;
  onUpdateForm?: (form: WorkspaceDocumentForm) => void;
  onUpdateSchedule?: (schedule: WorkspaceDocumentSchedule) => void;
  onSubmitForm?: (values: Record<string, unknown>) => Promise<void> | void;
  onUndo: () => void;
  onRedo: () => void;
  onEnterEditScope: (scope: string) => void;
  onLeaveEditScope: (scope: string) => void;
  onOpenLinkChooser: (selection: DocumentsSelectionPayload) => void;
  onCreateItemFromSelection: (input: {
    selection: DocumentsSelectionPayload;
    title: string;
    bodyHtml: string;
  }) => boolean;
  onOpenComponent: (documentId: string, embedId: string) => void;
  onOpenDocumentLink: (documentId: string, event?: WorkspaceDocumentOpenGesture) => void;
  onOpenSearchSession: (sessionId: string) => void;
  onRequestRemoveComponent: (
    componentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  onRequestRemoveDocumentLink: (
    documentId: string,
    selection: DocumentsSelectionPayload,
  ) => void;
  onReady: (handle: DocumentsEditorHandle | null) => void;
  branch?: WorkspaceDocumentBranch | null;
  branchActionInFlight?: "save" | "submit" | null;
  branchErrorMessage?: string | null;
  branchReviewInFlight?: boolean;
  canEditBranch?: boolean;
  canReviewBranch?: boolean;
  onMergeBranch?: () => void;
  onRejectBranch?: () => void;
  onSubmitBranch?: () => void;
  dragHandleProps?: {
    draggable: true;
    onDragStart: (event: DragEvent<HTMLElement>) => void;
    onDragEnd: () => void;
    title: string;
    "aria-label": string;
  } | null;
}) {
  const renderedDocument = isActive ? activeDocument : document;
  const isBranchDraft = isActive && branch?.status === "draft";
  const isReadOnly =
    (isPreviewingRevision && isActive) ||
    (isActive && branch != null && !canEditBranch);
  const isRenderedFormDocument = isFormDocument(renderedDocument);
  const documentBodyAccess = useWorkspaceProtectedFieldAccess({
    entityType: "center.document",
    entityId: renderedDocument.id,
    fieldPath: "bodyHtml",
  });
  const isBodyContentLocked = !isRenderedFormDocument && !documentBodyAccess.canRead;
  const [formTagRowSubmit, setFormTagRowSubmit] = useState<ReactNode | null>(null);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [connectionDropActive, setConnectionDropActive] = useState(false);
  const renameFieldId = useId();
  const bodyEditScope = `body:${document.id}`;
  const documentsByIdForConnections = useMemo(
    () => new Map(documents.map((candidate) => [candidate.id, candidate] as const)),
    [documents],
  );
  const inferredConnections = useMemo(
    () => inferredWorkspaceDocumentConnections(renderedDocument, documentsByIdForConnections),
    [documentsByIdForConnections, renderedDocument],
  );

  const handleConnectionDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (isReadOnly) {
      return;
    }
    if (!Array.from(event.dataTransfer.types).includes(WORKSPACE_ENTITY_DRAG_MIME)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    setConnectionDropActive(true);
  }, [isReadOnly]);

  const handleConnectionDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (isReadOnly) {
      return;
    }
    const dragData = readWorkspaceEntityDragData(event.dataTransfer);
    const connection = documentConnectionFromEntityDrop(dragData);
    if (!connection) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setConnectionDropActive(false);
    if (
      dragData?.source === "workspace.document.connection" &&
      renderedDocument.connections.some((current) =>
        workspaceConnectionMatchesEntity(current, connection.entity),
      )
    ) {
      onRemoveConnection(connection.entity);
      return;
    }
    onAddConnection(connection);
  }, [isReadOnly, onAddConnection, onRemoveConnection, renderedDocument.connections]);

  useEffect(() => {
    if (!connectionDropActive) {
      return;
    }
    const clearConnectionDropActive = () => setConnectionDropActive(false);
    window.addEventListener("dragend", clearConnectionDropActive);
    window.addEventListener("drop", clearConnectionDropActive);
    return () => {
      window.removeEventListener("dragend", clearConnectionDropActive);
      window.removeEventListener("drop", clearConnectionDropActive);
    };
  }, [connectionDropActive]);

  const handleOpenDocumentRenameModal = useCallback(() => {
    if (isReadOnly) {
      return;
    }
    setRenameDraft(renderedDocument.title.trim() || "");
    setRenameModalOpen(true);
  }, [isReadOnly, renderedDocument.title]);

  const handleRenameDocumentSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      onUpdateTitle(renameDraft.trim() || "Untitled");
      setRenameModalOpen(false);
    },
    [onUpdateTitle, renameDraft],
  );

  useEffect(() => {
    if (isRenderedFormDocument) {
      onReady(null);
    }
  }, [isRenderedFormDocument, onReady]);

  const branchActionRow =
    isActive && branch ? (
      <>
        <ContentContextItem
          style={{
            borderColor:
              branch.status === "submitted"
                ? "color-mix(in srgb, var(--workspace-accent-yellow) 58%, var(--workspace-border))"
                : branch.status === "merged"
                  ? "color-mix(in srgb, var(--workspace-accent-green) 58%, var(--workspace-border))"
                  : branch.status === "rejected"
                    ? "color-mix(in srgb, var(--workspace-accent-red) 58%, var(--workspace-border))"
                    : "color-mix(in srgb, var(--workspace-accent-cyan) 58%, var(--workspace-border))",
          }}
        >
          Safe copy · {branch.status === "draft"
            ? "Draft"
            : branch.status === "submitted"
              ? "Sent for review"
              : branch.status === "merged"
                ? "Merged"
                : "Rejected"}
        </ContentContextItem>
        {canEditBranch && isBranchDraft ? (
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            size="sm"
            disabled={branchActionInFlight != null}
            onClick={onSubmitBranch}
          >
            {branchActionInFlight === "submit" ? "Sending..." : "Send for review"}
          </WorkspaceButton>
        ) : null}
        {canReviewBranch && branch.status === "submitted" ? (
          <>
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              size="sm"
              disabled={branchReviewInFlight}
              onClick={onMergeBranch}
            >
              {branchReviewInFlight ? "Reviewing..." : "Merge"}
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="chrome"
              size="sm"
              disabled={branchReviewInFlight}
              onClick={onRejectBranch}
            >
              Reject
            </WorkspaceButton>
          </>
        ) : null}
        {branchErrorMessage ? (
          <WorkspaceErrorToast actionName="workspace.documents.branch" message={branchErrorMessage} />
        ) : null}
      </>
    ) : null;

  const headerActions =
    branchActionRow || canClose ? (
      <>
        {branchActionRow}
        {canClose ? (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            aria-label="Close column"
            onMouseDown={onFocus}
            onClick={onClose}
          >
            <FiX size={14} />
          </WorkspaceButton>
        ) : null}
      </>
    ) : null;

  return (
    <DocumentView isActive={isActive} onMouseDownCapture={onFocus}>
      <>
        <ContentView>
        <WorkspaceColumnHeader
          title={renderedDocument.title.trim() || "Untitled"}
          splitColumnSide="left"
          onTitleDoubleClick={isReadOnly ? undefined : handleOpenDocumentRenameModal}
          leading={dragHandleProps ? (
            <span
              {...dragHandleProps}
              draggable
              onMouseDown={() => {
                onFocus();
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
                cursor: "grab",
              }}
            >
              <FiMenu size={15} strokeWidth={2.25} aria-hidden style={{ display: "block", flexShrink: 0 }} />
            </span>
          ) : undefined}
          actions={headerActions}
        />
      <WorkspaceEntityContextRows
        entityType={workspaceDocumentEntityType(renderedDocument)}
        context={{
          document: renderedDocument,
          availableTags,
          isActive,
          isPreviewingRevision,
          isReadOnly,
          persistUi,
          branchActionRow,
          tagRowEnd: isRenderedFormDocument ? formTagRowSubmit : undefined,
          onUpdateTime,
          onUpdateTags,
          onUpdateSchedule,
        }}
        views={WORKSPACE_DOCUMENT_ENTITY_CONTEXT_VIEWS}
      />
      <div
        style={{
          display: "flex",
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: "hidden",
          alignItems: "stretch",
          gap: "clamp(0.65rem, 1.4vw, 1.1rem)",
        }}
        onDragEnter={handleConnectionDragOver}
        onDragOver={handleConnectionDragOver}
        onDrop={handleConnectionDrop}
      >
        <ContentInnerContent
          style={{ minWidth: 0 }}
          onFocusCapture={() => {
            if (!isReadOnly && !isRenderedFormDocument && !isBodyContentLocked) {
              onEnterEditScope(bodyEditScope);
            }
          }}
          onBlurCapture={(event) => {
            if (isReadOnly) {
              return;
            }
            const nextTarget = event.relatedTarget;
            if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
              return;
            }
            onLeaveEditScope(bodyEditScope);
          }}
        >
          {isRenderedFormDocument ? (
            <WorkspaceDocumentFormPanel
              document={renderedDocument}
              readOnly={isReadOnly}
              navigate={navigate}
              search={search}
              onUpdateForm={onUpdateForm}
              onSubmitForm={onSubmitForm}
              onFormSubmitSlot={isRenderedFormDocument ? setFormTagRowSubmit : undefined}
            />
          ) : (
            <WorkspaceProtectedFieldGate
              field={{
                entityType: "center.document",
                entityId: renderedDocument.id,
                fieldPath: "bodyHtml",
              }}
            >
              <DocumentsProseMirrorEditor
                key={document.id}
                documentId={document.id}
                content={renderedDocument.bodyHtml}
                documents={documents}
                readOnly={isReadOnly}
                comments={renderedDocument.comments}
                navigate={navigate}
                search={search}
                onChange={onUpdateBody}
                onChangeComments={onUpdateComments}
                onOpenLinkChooser={onOpenLinkChooser}
                onCreateItemFromSelection={onCreateItemFromSelection}
                onOpenComponent={(embedId) => onOpenComponent(document.id, embedId)}
                onOpenDocumentLink={onOpenDocumentLink}
                onOpenSearchSession={onOpenSearchSession}
                onRequestRemoveComponent={onRequestRemoveComponent}
                onRequestRemoveDocumentLink={onRequestRemoveDocumentLink}
                onReady={onReady}
              />
            </WorkspaceProtectedFieldGate>
          )}
        </ContentInnerContent>
        <WorkspaceDocumentConnectionsPanel
          manualConnections={renderedDocument.connections}
          inferredConnections={inferredConnections}
          dropActive={connectionDropActive}
          editable={!isReadOnly}
          onRemoveConnection={onRemoveConnection}
        />
      </div>
      </ContentView>
        <WorkspaceFormDialog
          open={renameModalOpen}
          onClose={() => setRenameModalOpen(false)}
          title="Rename document"
          description="Change the title shown in the list and this header."
          onSubmit={handleRenameDocumentSubmit}
          submitLabel="Save"
        >
          <WorkspaceFormFieldControl label="Title">
            <WorkspaceTextInput
              id={renameFieldId}
              value={renameDraft}
              onChange={(event) => setRenameDraft(event.currentTarget.value)}
              autoFocus
              autoComplete="off"
            />
          </WorkspaceFormFieldControl>
        </WorkspaceFormDialog>
      </>
    </DocumentView>
  );
}

const MemoizedWorkspaceDocumentDockColumn = memo(
  WorkspaceDocumentDockColumn,
  (previous, next) =>
    previous.document === next.document &&
    previous.documents === next.documents &&
    previous.availableTags === next.availableTags &&
    previous.activeDocument === next.activeDocument &&
    previous.isActive === next.isActive &&
    previous.isPreviewingRevision === next.isPreviewingRevision &&
    previous.canClose === next.canClose &&
    previous.branch === next.branch &&
    previous.branchActionInFlight === next.branchActionInFlight &&
    previous.branchErrorMessage === next.branchErrorMessage &&
    previous.branchReviewInFlight === next.branchReviewInFlight &&
    previous.canEditBranch === next.canEditBranch &&
    previous.canReviewBranch === next.canReviewBranch &&
    previous.dragHandleProps === next.dragHandleProps &&
    previous.navigate === next.navigate &&
    previous.search === next.search,
);

export function CenterWorkspaceDocuments({
  documentId,
  search,
  navigate,
  suppressRouteFallbackNavigation = false,
  surface = "default",
}: CenterWorkspaceDocumentsProps) {
  const { isAuthReady, isAuthenticated, clerkUserId, workspace } = useCenterSession();
  const { replaceSelectionSource, clearSelectionSource } = useWorkspaceAssistantContext();
  const queryClient = useQueryClient();
  const documentsQueryKey = useActionQueryKey("center.workspace.documents.get", undefined);
  const documentsQueryRootKey = useActionQueryRootKey("center.workspace.documents.get");
  const documentsHistoryQueryKey = useActionQueryKey(
    "center.workspace.documents.history.get",
    undefined,
  );
  const documentsHistoryQueryRootKey = useActionQueryRootKey(
    "center.workspace.documents.history.get",
  );
  const cachedDocumentsPayload = useActionQueryCacheSnapshot<
    "center.workspace.documents.get",
    undefined,
    WorkspaceDocumentsActionResponse
  >("center.workspace.documents.get", undefined);
  const initialDocumentsState = useMemo(
    () => readCachedWorkspaceDocumentsInitialState(cachedDocumentsPayload),
    [cachedDocumentsPayload],
  );
  const [documents, setDocuments] = useState<WorkspaceDocument[]>(
    () => initialDocumentsState?.documents ?? DEFAULT_DOCUMENTS,
  );
  const [documentLayout, setDocumentLayout] = useState<WorkspaceDockLayoutNode<string> | null>(
    () => initialDocumentsState?.layout ?? null,
  );
  const [inspectorView, setInspectorView] = useState<DocumentsInspectorView>({ type: "main" });
  const linkChooserModal = useModal("workspace.documents.link-selection", {
    clearParamKeys: DOCUMENT_MODAL_SELECTION_PARAM_KEYS,
  });
  const archiveDocumentModal = useModal("workspace.documents.archive", {
    clearParamKeys: DOCUMENT_ARCHIVE_MODAL_PARAM_KEYS,
  });
  const embedRemovalModal = useModal("workspace.documents.remove-embed", {
    clearParamKeys: DOCUMENT_EMBED_REMOVAL_MODAL_PARAM_KEYS,
  });
  const documentLinkRemovalModal = useModal("workspace.documents.remove-document-link", {
    clearParamKeys: DOCUMENT_LINK_REMOVAL_MODAL_PARAM_KEYS,
  });
  const [linkTargetDocumentId, setLinkTargetDocumentId] = useState("");
  const archivePrimaryButtonRef = useRef<HTMLButtonElement>(null);
  const linkDocumentPrimaryButtonRef = useRef<HTMLButtonElement>(null);
  const removeEmbedPrimaryButtonRef = useRef<HTMLButtonElement>(null);
  const documentsEditorHandlesRef = useRef<Map<string, DocumentsEditorHandle>>(new Map());
  const documentsRef = useRef(documents);
  documentsRef.current = documents;
  const documentLayoutRef = useRef(documentLayout);
  documentLayoutRef.current = documentLayout;
  const setDocumentsImmediate = useCallback(
    (
      nextDocuments:
        | WorkspaceDocument[]
        | ((current: WorkspaceDocument[]) => WorkspaceDocument[]),
    ) => {
      const resolvedDocuments =
        typeof nextDocuments === "function"
          ? nextDocuments(documentsRef.current)
          : nextDocuments;
      documentsRef.current = resolvedDocuments;
      setDocuments(resolvedDocuments);
    },
    [],
  );

  const [persistUi, setPersistUi] = useState<"idle" | "saving" | "saved">("idle");
  const [persistErrorMessage, setPersistErrorMessage] = useState<string | null>(null);
  const [remoteChange, setRemoteChange] = useState<WorkspaceDocumentsRemoteChange | null>(null);
  const [remoteChangeActionErrorMessage, setRemoteChangeActionErrorMessage] =
    useState<string | null>(null);
  const [remoteChangeActionInFlight, setRemoteChangeActionInFlight] =
    useState<"download" | "local" | "merge" | null>(null);
  const [historyActionErrorMessage, setHistoryActionErrorMessage] = useState<string | null>(null);
  const [revisionActionErrorMessage, setRevisionActionErrorMessage] = useState<string | null>(null);
  const [pendingRevisionId, setPendingRevisionId] = useState<string | null>(null);
  const [previewRevisionId, setPreviewRevisionId] = useState<string | null>(null);
  const [isRestoringRevision, setIsRestoringRevision] = useState(false);
  const [isApplyingHistory, setIsApplyingHistory] = useState(false);
  const [branchDraftsById, setBranchDraftsById] = useState<Record<string, WorkspaceDocument>>({});
  const [dirtyBranchDraftIds, setDirtyBranchDraftIds] = useState<Record<string, boolean>>({});
  const [branchActionErrorMessage, setBranchActionErrorMessage] = useState<string | null>(null);
  const [branchActionInFlight, setBranchActionInFlight] = useState<"save" | "submit" | null>(null);
  const [branchReviewInFlightId, setBranchReviewInFlightId] = useState<string | null>(null);
  const [showDocumentsList, setShowDocumentsList] = useState(surface !== "routeHelp");
  const [showRevisionsColumn, setShowRevisionsColumn] = useState(true);
  const [optimisticDocumentId, setOptimisticDocumentId] = useState<string | null>(null);
  const [documentsReady, setDocumentsReady] = useState(() => initialDocumentsState != null);
  const [revisionRenderLimit, setRevisionRenderLimit] = useState(DOCUMENT_REVISION_BATCH_SIZE);
  const saveDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchSaveDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasBootstrappedBackendRef = useRef(initialDocumentsState != null);
  const isPersistingRef = useRef(false);
  const persistInFlightRef = useRef<Promise<unknown> | null>(null);
  const persistQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const latestDocumentsHeadCommitIdRef = useRef<string | null>(null);
  const lastPersistedDocumentsJsonRef = useRef<string | null>(
    initialDocumentsState?.payloadJson ?? null,
  );
  const lastPersistedDocumentsContentJsonRef = useRef<string | null>(
    initialDocumentsState?.contentJson ?? null,
  );
  const latestKnownRemoteUpdatedAtRef = useRef<string | null>(
    initialDocumentsState?.updatedAt ?? null,
  );

  useEffect(() => {
    if (surface !== "routeHelp") {
      return;
    }
    setShowDocumentsList(false);
    setShowRevisionsColumn(true);
  }, [surface]);
  const ignoredRemotePayloadJsonRef = useRef<string | null>(null);
  const activeEditScopeRef = useRef<string | null>(null);
  const documentsQuery = useActionQuery<
    "center.workspace.documents.get",
    undefined,
    WorkspaceDocumentsActionResponse
  >("center.workspace.documents.get", undefined, {
    enabled: isAuthReady && isAuthenticated,
  });
  const historyQuery = useActionQuery<
    "center.workspace.documents.history.get",
    undefined,
    WorkspaceDocumentsHistoryActionResponse
  >("center.workspace.documents.history.get", undefined, {
    enabled: isAuthReady && isAuthenticated && documentsReady,
  });
  useEffect(() => {
    if (!isWorkspaceKeyNotUnlockedError(documentsQuery.error)) {
      return;
    }
    hasBootstrappedBackendRef.current = false;
    isPersistingRef.current = false;
    persistInFlightRef.current = null;
    latestDocumentsHeadCommitIdRef.current = null;
    lastPersistedDocumentsJsonRef.current = null;
    lastPersistedDocumentsContentJsonRef.current = null;
    latestKnownRemoteUpdatedAtRef.current = null;
    ignoredRemotePayloadJsonRef.current = null;
    activeEditScopeRef.current = null;
    setRemoteChange(null);
    setDocuments([]);
    setDocumentLayout(null);
    setDocumentsReady(false);
  }, [documentsQuery.error]);
  useEffect(() => {
    if (historyQuery.data) {
      latestDocumentsHeadCommitIdRef.current = historyQuery.data.headCommitId;
    }
  }, [historyQuery.data?.headCommitId]);
  const refreshDocumentsAfterWrite = useCallback(
    async (result?: WorkspaceDocumentsActionResponse | null) => {
      if (result) {
        queryClient.setQueryData<WorkspaceDocumentsActionResponse>(documentsQueryKey, result);
      }
      void queryClient.invalidateQueries({ queryKey: documentsQueryRootKey });
      void queryClient.invalidateQueries({ queryKey: documentsHistoryQueryRootKey });
      try {
        const history = await runAction<
          "center.workspace.documents.history.get",
          undefined,
          WorkspaceDocumentsHistoryActionResponse
        >({
          action: "center.workspace.documents.history.get",
        });
        latestDocumentsHeadCommitIdRef.current = history.headCommitId;
        queryClient.setQueryData<WorkspaceDocumentsHistoryActionResponse>(
          documentsHistoryQueryKey,
          history,
        );
      } catch {
        void queryClient.refetchQueries({
          queryKey: documentsHistoryQueryRootKey,
          type: "active",
        });
      }
      void queryClient.refetchQueries({ queryKey: documentsQueryRootKey, type: "active" });
    },
    [
      documentsHistoryQueryKey,
      documentsHistoryQueryRootKey,
      documentsQueryKey,
      documentsQueryRootKey,
      queryClient,
    ],
  );
  const selectedTags = useMemo(() => readWorkspaceDocumentTagsFromSearch(search), [search]);
  const documentsStatusFilter = useMemo(
    () => readWorkspaceDocumentsStatusFromSearch(search),
    [search],
  );
  const documentsDateRange = useMemo(() => readWorkspaceDocumentsDateRangeFromSearch(search), [search]);
  const activeBranchId = useMemo(() => readWorkspaceDocumentsBranchIdFromSearch(search), [search]);
  const documentsById = useMemo(
    () => new Map(documents.map((document) => [document.id, document] as const)),
    [documents],
  );
  const documentIds = useMemo(
    () => new Set(documents.map((document) => document.id)),
    [documents],
  );
  const routeDocumentId = documentId && documentId !== "new" ? documentId : null;
  const effectiveDocumentId = optimisticDocumentId ?? routeDocumentId;
  const getEditorHandleForDocument = useCallback((targetDocumentId: string) => {
    return documentsEditorHandlesRef.current.get(targetDocumentId) ?? null;
  }, []);

  const persistDocuments = useCallback(
    async (
      nextDocuments: WorkspaceDocument[],
      nextLayout: WorkspaceDockLayoutNode<string> | null,
      options?: { force?: boolean },
    ) => {
      const runPersist = async (): Promise<boolean> => {
        const nextPayloadJson = serializeWorkspaceDocumentsState(nextDocuments, nextLayout);
        const nextDocumentsJson = serializeWorkspaceDocumentsContent(nextDocuments);
        if (
          !options?.force &&
          lastPersistedDocumentsContentJsonRef.current === nextDocumentsJson
        ) {
          if (lastPersistedDocumentsJsonRef.current === nextPayloadJson) {
            return true;
          }
          const result = (await runAction(
            {
              action: "center.workspace.documents.layout.put",
              opts: {
                layout: nextLayout,
              },
            },
            { keepalive: true },
          )) as WorkspaceDocumentsActionResponse;
          const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
          const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
          const normalizedPayloadJson = serializeWorkspaceDocumentsState(
            normalizedDocuments,
            normalizedLayout,
          );
          lastPersistedDocumentsJsonRef.current = normalizedPayloadJson;
          lastPersistedDocumentsContentJsonRef.current =
            serializeWorkspaceDocumentsContent(normalizedDocuments);
          latestKnownRemoteUpdatedAtRef.current =
            result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
          ignoredRemotePayloadJsonRef.current = null;
          documentLayoutRef.current = normalizedLayout;
          setDocumentLayout(normalizedLayout);
          await refreshDocumentsAfterWrite(result);
          setPersistErrorMessage(null);
          setRevisionActionErrorMessage(null);
          setPersistUi("saved");
          if (savedHideTimerRef.current) {
            clearTimeout(savedHideTimerRef.current);
          }
          savedHideTimerRef.current = setTimeout(() => {
            savedHideTimerRef.current = null;
            setPersistUi("idle");
          }, PERSIST_SAVED_VISIBLE_MS);
          return true;
        }
        isPersistingRef.current = true;
        try {
          const result = (await runAction({
            action: "center.workspace.documents.put",
            opts: {
              documents: nextDocuments,
              layout: nextLayout,
              ...(latestDocumentsHeadCommitIdRef.current
                ? {
                    replaceAll: {
                      expectedHeadCommitId: latestDocumentsHeadCommitIdRef.current,
                    },
                  }
                : {}),
            },
          })) as WorkspaceDocumentsActionResponse;
          const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
          const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
          const normalizedPayloadJson = serializeWorkspaceDocumentsState(
            normalizedDocuments,
            normalizedLayout,
          );
          if (
            serializeWorkspaceDocumentsState(documentsRef.current, documentLayoutRef.current) ===
            nextPayloadJson
          ) {
            lastPersistedDocumentsJsonRef.current = normalizedPayloadJson;
            lastPersistedDocumentsContentJsonRef.current =
              serializeWorkspaceDocumentsContent(normalizedDocuments);
            latestKnownRemoteUpdatedAtRef.current =
              result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
            ignoredRemotePayloadJsonRef.current = null;
            setDocuments(normalizedDocuments);
            setDocumentLayout(normalizedLayout);
          } else {
            lastPersistedDocumentsJsonRef.current = nextPayloadJson;
            lastPersistedDocumentsContentJsonRef.current = nextDocumentsJson;
            latestKnownRemoteUpdatedAtRef.current =
              result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
            ignoredRemotePayloadJsonRef.current = null;
          }
          await refreshDocumentsAfterWrite(result);
          setPersistErrorMessage(null);
          setRevisionActionErrorMessage(null);
          setPersistUi("saved");
          if (savedHideTimerRef.current) {
            clearTimeout(savedHideTimerRef.current);
          }
          savedHideTimerRef.current = setTimeout(() => {
            savedHideTimerRef.current = null;
            setPersistUi("idle");
          }, PERSIST_SAVED_VISIBLE_MS);
          return true;
        } catch (error) {
          await refreshDocumentsAfterWrite(null);
          setPersistUi("idle");
          setPersistErrorMessage(
            error instanceof Error && error.message.trim() !== ""
              ? error.message
              : "Unable to save documents to the workspace backend.",
          );
          return false;
        } finally {
          isPersistingRef.current = false;
        }
      };
      const queuedPersist = persistQueueRef.current.then(runPersist, runPersist);
      persistQueueRef.current = queuedPersist.catch(() => false);
      persistInFlightRef.current = queuedPersist;
      try {
        return await queuedPersist;
      } finally {
        if (persistInFlightRef.current === queuedPersist) {
          persistInFlightRef.current = null;
        }
      }
    },
    [documentLayoutRef, refreshDocumentsAfterWrite],
  );

  const flushDocumentsPersistSnapshot = useCallback(
    async (
      snapshotDocuments: WorkspaceDocument[],
      snapshotLayout: WorkspaceDockLayoutNode<string> | null,
    ) => {
      if (previewRevisionId != null) {
        return false;
      }
      if (persistInFlightRef.current) {
        await persistInFlightRef.current;
      }
      const nextPayloadJson = serializeWorkspaceDocumentsState(snapshotDocuments, snapshotLayout);
      if (nextPayloadJson === lastPersistedDocumentsJsonRef.current) {
        return true;
      }
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
      setPersistUi("saving");
      setPersistErrorMessage(null);
      return await persistDocuments(snapshotDocuments, snapshotLayout);
    },
    [persistDocuments, previewRevisionId],
  );

  const flushPendingDocumentsPersist = useCallback(async () => {
    if (previewRevisionId != null) {
      return false;
    }
    return await flushDocumentsPersistSnapshot(
      documentsRef.current,
      documentLayoutRef.current,
    );
  }, [documentLayoutRef, flushDocumentsPersistSnapshot, previewRevisionId]);

  const persistDocumentLayoutOnly = useCallback(
    async (nextLayout: WorkspaceDockLayoutNode<string> | null) => {
      try {
        const result = (await runAction(
          {
            action: "center.workspace.documents.layout.put",
            opts: {
              layout: nextLayout,
            },
          },
          { keepalive: true },
        )) as WorkspaceDocumentsActionResponse;
        const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
        const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
        const normalizedPayloadJson = serializeWorkspaceDocumentsState(
          normalizedDocuments,
          normalizedLayout,
        );
        const normalizedDocumentsJson =
          serializeWorkspaceDocumentsContent(normalizedDocuments);
        lastPersistedDocumentsJsonRef.current = normalizedPayloadJson;
        lastPersistedDocumentsContentJsonRef.current = normalizedDocumentsJson;
        latestKnownRemoteUpdatedAtRef.current =
          result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
        ignoredRemotePayloadJsonRef.current = null;
        documentLayoutRef.current = normalizedLayout;
        setDocumentLayout(normalizedLayout);
        await refreshDocumentsAfterWrite(result);
        setPersistErrorMessage(null);
        setRevisionActionErrorMessage(null);
        setPersistUi("saved");
        if (savedHideTimerRef.current) {
          clearTimeout(savedHideTimerRef.current);
        }
        savedHideTimerRef.current = setTimeout(() => {
          savedHideTimerRef.current = null;
          setPersistUi("idle");
        }, PERSIST_SAVED_VISIBLE_MS);
      } catch (error) {
        setPersistUi("idle");
        setPersistErrorMessage(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to save document pane layout to the workspace backend.",
        );
      }
    },
    [refreshDocumentsAfterWrite],
  );

  const persistDocumentConnectionsPatch = useCallback(
    async (targetDocumentId: string, nextConnections: WorkspaceDocumentConnection[]) => {
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
      setPersistUi("saving");
      setPersistErrorMessage(null);
      try {
        const result = (await runAction({
          action: "center.workspace.documents.patch",
          opts: {
            documentId: targetDocumentId,
            patch: {
              connections: nextConnections,
            },
          },
        })) as WorkspaceDocumentsActionResponse;
        const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
        const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
        lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
          normalizedDocuments,
          normalizedLayout,
        );
        lastPersistedDocumentsContentJsonRef.current =
          serializeWorkspaceDocumentsContent(normalizedDocuments);
        latestKnownRemoteUpdatedAtRef.current =
          result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
        ignoredRemotePayloadJsonRef.current = null;
        setRemoteChange(null);
        setRemoteChangeActionErrorMessage(null);
        documentsRef.current = normalizedDocuments;
        documentLayoutRef.current = normalizedLayout;
        setDocuments(normalizedDocuments);
        setDocumentLayout(normalizedLayout);
        await refreshDocumentsAfterWrite(result);
        setPersistErrorMessage(null);
        setRevisionActionErrorMessage(null);
        setPersistUi("saved");
        if (savedHideTimerRef.current) {
          clearTimeout(savedHideTimerRef.current);
        }
        savedHideTimerRef.current = setTimeout(() => {
          savedHideTimerRef.current = null;
          setPersistUi("idle");
        }, PERSIST_SAVED_VISIBLE_MS);
      } catch (error) {
        setPersistUi("idle");
        setPersistErrorMessage(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to save document connections to the workspace backend.",
        );
      }
    },
    [refreshDocumentsAfterWrite],
  );

  const setActiveEditScope = useCallback(
    (nextScope: string | null) => {
      const previousScope = activeEditScopeRef.current;
      if (previousScope === nextScope) {
        return;
      }
      const previousDocumentsSnapshot = documentsRef.current;
      const previousLayoutSnapshot = documentLayoutRef.current;
      activeEditScopeRef.current = nextScope;
      if (previousScope != null) {
        void flushDocumentsPersistSnapshot(previousDocumentsSnapshot, previousLayoutSnapshot);
      }
    },
    [flushDocumentsPersistSnapshot],
  );

  const clearActiveEditScope = useCallback(
    (scope: string) => {
      if (activeEditScopeRef.current !== scope) {
        return;
      }
      setActiveEditScope(null);
    },
    [setActiveEditScope],
  );

  const checkpointBeforeNavigation = useCallback(() => {
    activeEditScopeRef.current = null;
    void flushPendingDocumentsPersist();
  }, [flushPendingDocumentsPersist]);

  useEffect(() => {
    if (!isAuthReady || !isAuthenticated) {
      return;
    }
    if (documentsQuery.status !== "success" || hasBootstrappedBackendRef.current) {
      return;
    }
    hasBootstrappedBackendRef.current = true;
    const remoteDocuments = normalizeWorkspaceDocumentsList(documentsQuery.data.documents);
    const remoteLayout = normalizeWorkspaceDocumentsLayout(documentsQuery.data.layout);
    if (documentsQuery.data.exists) {
      lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
        remoteDocuments,
        remoteLayout,
      );
      lastPersistedDocumentsContentJsonRef.current =
        serializeWorkspaceDocumentsContent(remoteDocuments);
      latestKnownRemoteUpdatedAtRef.current = documentsQuery.data.updatedAt ?? null;
      ignoredRemotePayloadJsonRef.current = null;
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      setDocuments(remoteDocuments);
      setDocumentLayout(remoteLayout);
      setDocumentsReady(true);
      setPersistErrorMessage(null);
      clearLegacyStoredDocumentsData();
      return;
    }
    const seedDocuments = DEFAULT_DOCUMENTS;
    lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(seedDocuments, null);
    lastPersistedDocumentsContentJsonRef.current =
      serializeWorkspaceDocumentsContent(seedDocuments);
    latestKnownRemoteUpdatedAtRef.current = documentsQuery.data.updatedAt ?? null;
    ignoredRemotePayloadJsonRef.current = null;
    setRemoteChange(null);
    setRemoteChangeActionErrorMessage(null);
    setDocuments(seedDocuments);
    setDocumentLayout(null);
    setDocumentsReady(true);
    clearLegacyStoredDocumentsData();
    // Seed the local empty-state view without writing a synthetic full collection.
    // The first real user edit will persist through the normal document save path.
  }, [
    documentsQuery.data,
    documentsQuery.status,
    isAuthReady,
    isAuthenticated,
  ]);

  useEffect(() => {
    if (
      !documentsReady ||
      previewRevisionId != null ||
      documentsQuery.status !== "success" ||
      !hasBootstrappedBackendRef.current
    ) {
      return;
    }
    const remoteDocuments = normalizeWorkspaceDocumentsList(documentsQuery.data.documents);
    const remoteLayout = normalizeWorkspaceDocumentsLayout(documentsQuery.data.layout);
    const remotePayloadJson = serializeWorkspaceDocumentsState(remoteDocuments, remoteLayout);
    const remoteDocumentsJson = serializeWorkspaceDocumentsContent(remoteDocuments);
    const currentPayloadJson = serializeWorkspaceDocumentsState(
      documentsRef.current,
      documentLayoutRef.current,
    );
    const currentDocumentsJson = serializeWorkspaceDocumentsContent(documentsRef.current);
    const remoteUpdatedAt = documentsQuery.data.updatedAt?.trim() || undefined;
    if (remotePayloadJson === currentPayloadJson) {
      lastPersistedDocumentsJsonRef.current = remotePayloadJson;
      lastPersistedDocumentsContentJsonRef.current =
        remoteDocumentsJson;
      latestKnownRemoteUpdatedAtRef.current =
        remoteUpdatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      return;
    }
    if (remotePayloadJson === lastPersistedDocumentsJsonRef.current) {
      lastPersistedDocumentsContentJsonRef.current =
        remoteDocumentsJson;
      latestKnownRemoteUpdatedAtRef.current =
        remoteUpdatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      return;
    }
    if (ignoredRemotePayloadJsonRef.current === remotePayloadJson) {
      return;
    }
    if (!isRemoteTimestampNewer(remoteUpdatedAt, latestKnownRemoteUpdatedAtRef.current)) {
      return;
    }
    if (
      activeEditScopeRef.current == null &&
      currentDocumentsJson === lastPersistedDocumentsContentJsonRef.current
    ) {
      const preservedLayout = documentLayoutRef.current;
      lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
        remoteDocuments,
        preservedLayout,
      );
      lastPersistedDocumentsContentJsonRef.current = remoteDocumentsJson;
      latestKnownRemoteUpdatedAtRef.current =
        remoteUpdatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      documentsRef.current = remoteDocuments;
      setDocuments(remoteDocuments);
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      return;
    }
    if (
      activeEditScopeRef.current == null &&
      currentPayloadJson === lastPersistedDocumentsJsonRef.current
    ) {
      lastPersistedDocumentsJsonRef.current = remotePayloadJson;
      lastPersistedDocumentsContentJsonRef.current =
        remoteDocumentsJson;
      latestKnownRemoteUpdatedAtRef.current =
        remoteUpdatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      documentsRef.current = remoteDocuments;
      documentLayoutRef.current = remoteLayout;
      setDocuments(remoteDocuments);
      setDocumentLayout(remoteLayout);
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      return;
    }
    setRemoteChange((current) =>
      current?.payloadJson === remotePayloadJson
        ? current
        : {
            documents: remoteDocuments,
            layout: remoteLayout,
            payloadJson: remotePayloadJson,
            updatedAt: remoteUpdatedAt,
            detectedAt: nowIso(),
          },
    );
    setRemoteChangeActionErrorMessage(null);
  }, [
    documentsQuery.data,
    documentsQuery.status,
    documentsReady,
    previewRevisionId,
  ]);

  useEffect(() => {
    if (!documentsReady || previewRevisionId != null) {
      return;
    }
    const nextPayloadJson = serializeWorkspaceDocumentsState(documents, documentLayout);
    if (nextPayloadJson === lastPersistedDocumentsJsonRef.current) {
      return;
    }
    setPersistUi("saving");
    setPersistErrorMessage(null);
    if (savedHideTimerRef.current) {
      clearTimeout(savedHideTimerRef.current);
      savedHideTimerRef.current = null;
    }
    if (saveDebounceTimerRef.current) {
      clearTimeout(saveDebounceTimerRef.current);
    }
    saveDebounceTimerRef.current = setTimeout(() => {
      saveDebounceTimerRef.current = null;
      void persistDocuments(documentsRef.current, documentLayoutRef.current);
    }, PERSIST_SAVE_DEBOUNCE_MS);
    return () => {
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
    };
  }, [documentLayout, documents, documentsReady, persistDocuments, previewRevisionId]);

  useEffect(() => {
    return () => {
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
      }
      if (branchSaveDebounceTimerRef.current) {
        clearTimeout(branchSaveDebounceTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
      }
      const nextPayloadJson = serializeWorkspaceDocumentsState(
        documentsRef.current,
        documentLayoutRef.current,
      );
      if (
        documentsReady &&
        previewRevisionId == null &&
        nextPayloadJson !== lastPersistedDocumentsJsonRef.current &&
        !isPersistingRef.current
      ) {
        void persistDocuments(documentsRef.current, documentLayoutRef.current);
      }
    };
  }, [documentsReady, persistDocuments, previewRevisionId]);

  useEffect(() => {
    if (!documentsReady || documentId !== "new") {
      return;
    }
    const nextDocument = createDocument({ tags: selectedTags });
    const nextDocuments = [nextDocument, ...documentsRef.current];
    setOptimisticDocumentId(nextDocument.id);
    setDocumentsImmediate(nextDocuments);
    navigate(
      buildWorkspaceDocumentsPath(nextDocument.id),
      replaceWorkspaceDocumentsFilterSearch(search, {
        status: "active",
        tags: selectedTags,
      }),
    );
    void persistDocuments(nextDocuments, documentLayoutRef.current);
  }, [
    documentId,
    documentsReady,
    navigate,
    persistDocuments,
    search,
    selectedTags,
    setDocumentsImmediate,
  ]);

  useEffect(() => {
    if (optimisticDocumentId == null) {
      return;
    }
    if (routeDocumentId === optimisticDocumentId || !documentsById.has(optimisticDocumentId)) {
      setOptimisticDocumentId(null);
    }
  }, [documentsById, optimisticDocumentId, routeDocumentId]);

  useEffect(() => {
    setHistoryActionErrorMessage(null);
    setInspectorView({ type: "main" });
    setRevisionActionErrorMessage(null);
    setPendingRevisionId(null);
    setPreviewRevisionId(null);
    setIsRestoringRevision(false);
    setBranchActionErrorMessage(null);
    setBranchActionInFlight(null);
    setBranchReviewInFlightId(null);
  }, [effectiveDocumentId]);

  const selectedDocument = useMemo(
    () =>
      effectiveDocumentId
        ? documentsById.get(effectiveDocumentId) ?? null
        : null,
    [documentsById, effectiveDocumentId],
  );
  const selectedDocumentQueryId = selectedDocument?.id ?? "";
  const selectedDocumentQueryOpts = useMemo(
    () => ({ documentId: selectedDocumentQueryId }),
    [selectedDocumentQueryId],
  );
  const previewRevisionQueryOpts = useMemo(
    () => ({
      documentId: selectedDocumentQueryId,
      revisionId: previewRevisionId ?? "",
    }),
    [previewRevisionId, selectedDocumentQueryId],
  );
  const branchesQuery = useActionQuery<
    "center.workspace.documents.branches.list",
    { documentId: string },
    WorkspaceDocumentBranchesActionResponse
  >(
    "center.workspace.documents.branches.list",
    selectedDocumentQueryOpts,
    {
      enabled:
        isAuthReady &&
        isAuthenticated &&
        documentsReady &&
        selectedDocument != null,
    },
  );
  useEffect(() => {
    if (!selectedDocument) {
      clearSelectionSource("workspace.documents.current");
      return;
    }
    replaceSelectionSource("workspace.documents.current", [buildWorkspaceEntitySelectionItem({
      entity: { entityType: "center.document", entityId: selectedDocument.id },
      label: selectedDocument.title.trim() || "Untitled",
      path: buildWorkspaceDocumentsPath(selectedDocument.id),
      source: "workspace.documents.current",
      meta: {
        tags: selectedDocument.tags,
        archived: selectedDocument.archivedAt != null,
        time: resolveWorkspaceDocumentTimeIso(selectedDocument),
      },
    })]);
  }, [clearSelectionSource, replaceSelectionSource, selectedDocument]);
  const revisionsQuery = useActionQuery<
    "center.workspace.documents.revisions.list",
    { documentId: string },
    WorkspaceDocumentRevisionsActionResponse
  >(
    "center.workspace.documents.revisions.list",
    selectedDocumentQueryOpts,
    {
      enabled:
        isAuthReady &&
        isAuthenticated &&
        documentsReady &&
        selectedDocument != null,
    },
  );
  const previewRevisionQuery = useActionQuery<
    "center.workspace.documents.revisions.get",
    { documentId: string; revisionId: string },
    WorkspaceDocumentRevisionActionResponse
  >(
    "center.workspace.documents.revisions.get",
    previewRevisionQueryOpts,
    {
      enabled:
        isAuthReady &&
        isAuthenticated &&
        documentsReady &&
        selectedDocument != null &&
        previewRevisionId != null,
    },
  );
  const previewDocument = useMemo(
    () =>
      previewRevisionId != null
        ? normalizeWorkspaceDocument(previewRevisionQuery.data?.document) ?? null
        : null,
    [previewRevisionId, previewRevisionQuery.data?.document],
  );
  const activeBranch = useMemo(() => {
    if (!activeBranchId) {
      return null;
    }
    return branchesQuery.data?.branches.find((branch) => branch.id === activeBranchId) ?? null;
  }, [activeBranchId, branchesQuery.data?.branches]);
  useEffect(() => {
    if (!activeBranch) {
      return;
    }
    setBranchDraftsById((current) => {
      if (current[activeBranch.id]) {
        return current;
      }
      const draftDocument = normalizeWorkspaceDocument(activeBranch.draftDocument);
      return draftDocument ? { ...current, [activeBranch.id]: draftDocument } : current;
    });
    setBranchActionErrorMessage(null);
  }, [activeBranch]);
  const activeBranchDraftDocument = useMemo(() => {
    if (!activeBranch) {
      return null;
    }
    return branchDraftsById[activeBranch.id] ?? normalizeWorkspaceDocument(activeBranch.draftDocument);
  }, [activeBranch, branchDraftsById]);
  const canEditActiveBranch =
    activeBranch != null &&
    activeBranch.status === "draft" &&
    clerkUserId != null &&
    activeBranch.proposerClerkUserId === clerkUserId;
  const displayedDocument = activeBranchDraftDocument ?? previewDocument ?? selectedDocument;
  const isPreviewingRevision = previewRevisionId != null && previewDocument != null;
  useEffect(() => {
    if (!selectedDocument || previewRevisionId == null) {
      clearSelectionSource("workspace.documents.revision");
      return;
    }
    replaceSelectionSource("workspace.documents.revision", [{
      key: `document-revision:${selectedDocument.id}:${previewRevisionId}`,
      entityType: "document-revision",
      entityId: previewRevisionId,
      label: `${selectedDocument.title.trim() || "Untitled"} revision`,
      path: buildWorkspaceDocumentsPath(selectedDocument.id),
      source: "workspace.documents.revision",
      meta: {
        documentId: selectedDocument.id,
      },
    }]);
  }, [clearSelectionSource, previewRevisionId, replaceSelectionSource, selectedDocument]);
  const historyState = historyQuery.data ?? {
    headCommitId: null,
    canUndo: false,
    canRedo: false,
    redoDepth: 0,
  };
  const selectedEmbedDocument = useMemo(() => {
    if (inspectorView.type !== "embed") {
      return null;
    }
    if (previewDocument?.id === inspectorView.documentId) {
      return previewDocument;
    }
    if (selectedDocument?.id === inspectorView.documentId) {
      return selectedDocument;
    }
    return documentsById.get(inspectorView.documentId) ?? null;
  }, [documentsById, inspectorView, previewDocument, selectedDocument]);
  const selectedEmbed = useMemo(() => {
    if (!selectedEmbedDocument || inspectorView.type !== "embed") {
      return null;
    }
    return (
      selectedEmbedDocument.embeds.find((embed) => embed.id === inspectorView.embedId) ?? null
    );
  }, [inspectorView, selectedEmbedDocument]);
  const linkChooserSelection = linkChooserModal.isOpen
    ? readWorkspaceDocumentSelectionFromModal(linkChooserModal.getParam)
    : null;
  const pendingLinkChooser = linkChooserSelection ? { selection: linkChooserSelection } : null;
  const embedRemovalSelection = embedRemovalModal.isOpen
    ? readWorkspaceDocumentSelectionFromModal(embedRemovalModal.getParam)
    : null;
  const pendingEmbedRemoval =
    embedRemovalSelection != null
      ? {
          embedId: embedRemovalModal.getParam(DOCUMENT_MODAL_EMBED_ID_PARAM)?.trim() ?? "",
          selection: embedRemovalSelection,
        }
      : null;
  const documentLinkRemovalSelection = documentLinkRemovalModal.isOpen
    ? readWorkspaceDocumentSelectionFromModal(documentLinkRemovalModal.getParam)
    : null;
  const pendingDocumentLinkRemoval =
    documentLinkRemovalSelection != null
      ? {
          targetDocumentId:
            documentLinkRemovalModal.getParam(DOCUMENT_MODAL_LINK_TARGET_ID_PARAM)?.trim() ?? "",
          selection: documentLinkRemovalSelection,
        }
      : null;
  const pendingEmbedRemovalTarget = useMemo(() => {
    if (!selectedDocument || pendingEmbedRemoval == null) {
      return null;
    }
    return (
      selectedDocument.embeds.find((embed) => embed.id === pendingEmbedRemoval.embedId) ?? null
    );
  }, [pendingEmbedRemoval, selectedDocument]);
  const pendingDocumentLinkRemovalTarget = useMemo(() => {
    if (!selectedDocument || pendingDocumentLinkRemoval == null) {
      return null;
    }
    return (
      documentsById.get(pendingDocumentLinkRemoval.targetDocumentId) ??
      null
    );
  }, [documentsById, pendingDocumentLinkRemoval, selectedDocument]);

  const visibleDocuments = useMemo(() => {
    const statusFiltered =
      documentsStatusFilter === "archived"
        ? documents.filter((document) => document.archivedAt != null)
        : documents.filter((document) => document.archivedAt == null);
    const tagFiltered =
      selectedTags.length === 0
        ? statusFiltered
        : statusFiltered.filter((document) =>
            selectedTags.every((tag) => document.tags.includes(tag)),
          );
    const dateFiltered =
      documentsDateRange.dateFrom == null && documentsDateRange.dateTo == null
        ? tagFiltered
        : tagFiltered.filter((document) =>
            workspaceDocumentMatchesLocalDateRange(
              document,
              documentsDateRange.dateFrom,
              documentsDateRange.dateTo,
            ),
          );
    return sortWorkspaceDocumentsForDisplay(dateFiltered);
  }, [
    documents,
    documentsDateRange.dateFrom,
    documentsDateRange.dateTo,
    documentsStatusFilter,
    selectedTags,
  ]);
  const linkableDocuments = useMemo(
    () =>
      documents.filter(
        (document) =>
          document.archivedAt == null &&
          document.id !== selectedDocument?.id,
      ),
    [documents, selectedDocument?.id],
  );
  const availableTags = useMemo(
    () =>
      [...new Set(documents.flatMap((document) => document.tags))]
        .filter(Boolean)
        .sort((left, right) => left.localeCompare(right)),
    [documents],
  );
  const currentDocumentsPath = useMemo(
    () =>
      documentId && documentId !== "new"
        ? buildWorkspaceDocumentsPath(documentId)
        : buildWorkspaceDocumentsPath(),
    [documentId],
  );
  useEffect(() => {
    setRevisionRenderLimit(DOCUMENT_REVISION_BATCH_SIZE);
  }, [activeBranchId, selectedDocument?.id]);
  const documentRevisions = useMemo(
    () => revisionsQuery.data?.revisions ?? [],
    [revisionsQuery.data?.revisions],
  );
  const revisionRows = useMemo(
    () =>
      documentRevisions.length > 0
        ? documentRevisions
        : selectedDocument
          ? [
              {
                id: `source:${selectedDocument.id}`,
                documentId: selectedDocument.id,
                title: selectedDocument.title,
                createdAt: selectedDocument.currentRevisionCreatedAt ?? selectedDocument.updatedAt,
                updatedAt: selectedDocument.updatedAt,
                archivedAt: selectedDocument.archivedAt ?? null,
                isCurrent: activeBranch == null,
              } satisfies WorkspaceDocumentRevisionSummary,
            ]
          : [],
    [activeBranch, documentRevisions, selectedDocument],
  );
  const visibleRevisionRows = useMemo(
    () => revisionRows.slice(0, revisionRenderLimit),
    [revisionRenderLimit, revisionRows],
  );
  const hasHiddenRevisionRows = visibleRevisionRows.length < revisionRows.length;
  const openDocumentIdsInLayout = useMemo(
    () => collectWorkspaceDockItemIds(documentLayout),
    [documentLayout],
  );
  const visibleAssistantEntities = useMemo(
    () =>
      openDocumentIdsInLayout
        .filter((itemId) => documentsById.has(itemId))
        .map((documentId) => ({
          entityType: "center.document",
          entityId: documentId,
        })),
    [documentsById, openDocumentIdsInLayout],
  );
  useRegisterWorkspaceVisibleEntities(visibleAssistantEntities);
  const firstVisibleOpenDocumentId = useMemo(() => {
    if (visibleDocuments.length === 0) {
      return null;
    }
    const visibleDocumentIds = new Set(visibleDocuments.map((document) => document.id));
    return (
      openDocumentIdsInLayout.find((itemId) => visibleDocumentIds.has(itemId)) ??
      visibleDocuments[0]?.id ??
      null
    );
  }, [openDocumentIdsInLayout, visibleDocuments]);
  const itemsFilterActive =
    selectedTags.length === 1 && selectedTags[0] === ITEM_DOCUMENT_TAG;
  const modelsFilterActive =
    selectedTags.length === 1 && selectedTags[0] === MODEL_DOCUMENT_TAG;
  const historyActionsDisabled =
    !documentsReady ||
    isPreviewingRevision ||
    isApplyingHistory ||
    persistUi === "saving" ||
    historyQuery.status === "pending";
  useEffect(() => {
    setDocumentLayout((currentLayout) => {
      const nextLayout = filterWorkspaceDockLayout(currentLayout, (itemId) => documentIds.has(itemId));
      return JSON.stringify(nextLayout) === JSON.stringify(currentLayout) ? currentLayout : nextLayout;
    });
  }, [documentIds]);

  useEffect(() => {
    if (!documentsReady || selectedDocument == null) {
      return;
    }
    setDocumentLayout((currentLayout) => {
      const nextLayout = applyDocumentColumnLayout(
        currentLayout,
        selectedDocument.id,
      );
      if (JSON.stringify(nextLayout) === JSON.stringify(currentLayout)) {
        return currentLayout;
      }
      return nextLayout;
    });
  }, [documentsReady, selectedDocument]);

  useEffect(() => {
    if (
      suppressRouteFallbackNavigation ||
      !documentsReady ||
      documentId === "new" ||
      selectedDocument != null ||
      firstVisibleOpenDocumentId == null
    ) {
      return;
    }
    navigate(
      buildWorkspaceDocumentsPath(firstVisibleOpenDocumentId),
      replaceWorkspaceDocumentsFilterSearch(search, {
        status: documentsStatusFilter,
        tags: selectedTags,
      }),
    );
  }, [
    documentId,
    documentsReady,
    documentsStatusFilter,
    firstVisibleOpenDocumentId,
    navigate,
    search,
    selectedDocument,
    selectedTags,
    suppressRouteFallbackNavigation,
  ]);

  useEffect(() => {
    if (suppressRouteFallbackNavigation || !selectedDocument) {
      return;
    }
    const selectedVisible = visibleDocuments.some((document) => document.id === selectedDocument.id);
    if (selectedVisible) {
      return;
    }
    const fallback = visibleDocuments[0];
    navigate(
      fallback ? buildWorkspaceDocumentsPath(fallback.id) : buildWorkspaceDocumentsPath(),
      replaceWorkspaceDocumentsFilterSearch(search, {
        status: documentsStatusFilter,
        tags: selectedTags,
      }),
    );
  }, [
    documentsStatusFilter,
    navigate,
    search,
    selectedDocument,
    selectedTags,
    suppressRouteFallbackNavigation,
    visibleDocuments,
  ]);

  useEffect(() => {
    if (inspectorView.type === "embed" && selectedEmbed == null) {
      setInspectorView({ type: "main" });
    }
  }, [inspectorView, selectedEmbed]);

  useEffect(() => {
    if (pendingEmbedRemoval != null && pendingEmbedRemovalTarget == null) {
      embedRemovalModal.close();
    }
  }, [embedRemovalModal.close, pendingEmbedRemoval, pendingEmbedRemovalTarget]);

  useEffect(() => {
    if (
      pendingDocumentLinkRemoval != null &&
      pendingDocumentLinkRemovalTarget == null
    ) {
      documentLinkRemovalModal.close();
    }
  }, [documentLinkRemovalModal.close, pendingDocumentLinkRemoval, pendingDocumentLinkRemovalTarget]);

  useEffect(() => {
    if (pendingLinkChooser == null) {
      return;
    }
    if (
      linkTargetDocumentId &&
      linkableDocuments.some((document) => document.id === linkTargetDocumentId)
    ) {
      return;
    }
    setLinkTargetDocumentId(linkableDocuments[0]?.id ?? "");
  }, [linkTargetDocumentId, linkableDocuments, pendingLinkChooser]);

  useEffect(() => {
    if (pendingRevisionId == null) {
      return;
    }
    if (previewRevisionQuery.status === "pending") {
      return;
    }
    if (previewRevisionQuery.error) {
      setRevisionActionErrorMessage(
        previewRevisionQuery.error instanceof Error &&
          previewRevisionQuery.error.message.trim() !== ""
          ? previewRevisionQuery.error.message
          : "Unable to preview document revision.",
      );
      setPreviewRevisionId(null);
    }
    setPendingRevisionId((current) => (current === pendingRevisionId ? null : current));
  }, [pendingRevisionId, previewRevisionQuery.error, previewRevisionQuery.status]);

  const navigateToDocumentRoute = useCallback(
    (
      nextDocumentId?: string,
      filters?: {
        status?: WorkspaceDocumentsStatusFilter;
        tags?: string[];
        dateFrom?: string | null;
        dateTo?: string | null;
        openMode?: WorkspaceDocumentsOpenMode | null;
      },
    ) => {
      checkpointBeforeNavigation();
      navigate(
        buildWorkspaceDocumentsPath(nextDocumentId),
        replaceWorkspaceDocumentsFilterSearch(
          search,
          filters ?? {
            status: documentsStatusFilter,
            tags: selectedTags,
            openMode: null,
          },
        ),
      );
    },
    [checkpointBeforeNavigation, documentsStatusFilter, navigate, search, selectedTags],
  );

  const commitDocumentLayoutImmediately = useCallback(
    (nextLayout: WorkspaceDockLayoutNode<string> | null) => {
      if (
        serializeWorkspaceDocumentsState(documentsRef.current, nextLayout) ===
        serializeWorkspaceDocumentsState(documentsRef.current, documentLayoutRef.current)
      ) {
        return;
      }
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
      documentLayoutRef.current = nextLayout;
      setDocumentLayout(nextLayout);
      setPersistUi("saving");
      setPersistErrorMessage(null);
      void persistDocumentLayoutOnly(nextLayout);
    },
    [persistDocumentLayoutOnly],
  );

  const setDocumentLayoutOptimistically = useCallback(
    (nextLayout: WorkspaceDockLayoutNode<string> | null) => {
      if (
        serializeWorkspaceDocumentsState(documentsRef.current, nextLayout) ===
        serializeWorkspaceDocumentsState(documentsRef.current, documentLayoutRef.current)
      ) {
        return;
      }
      documentLayoutRef.current = nextLayout;
      setDocumentLayout(nextLayout);
    },
    [],
  );

  const viewDocument = useCallback(
    (
      targetDocumentId: string,
      options: {
        event?: WorkspaceDocumentOpenGesture;
        mode?: WorkspaceDocumentsOpenMode;
        preserveFilters?: boolean;
      } = {},
    ) => {
      const mode = options.mode ?? documentColumnModeFromGesture(options.event);
      void mode;
      const targetDocument = documentsById.get(targetDocumentId);
      const preserveFilters = options.preserveFilters === true;
      const nextTags = preserveFilters
        ? selectedTags
        : targetDocument && selectedTags.every((tag) => targetDocument.tags.includes(tag))
          ? selectedTags
          : [];
      setOptimisticDocumentId(targetDocumentId);
      navigateToDocumentRoute(targetDocumentId, {
        status: preserveFilters ? documentsStatusFilter : "active",
        tags: nextTags,
        dateFrom: preserveFilters ? undefined : null,
        dateTo: preserveFilters ? undefined : null,
        openMode: null,
      });
      setDocumentLayoutOptimistically(
        applyDocumentColumnLayout(
          documentLayoutRef.current,
          targetDocumentId,
        ),
      );
    },
    [
      documentsById,
      documentsStatusFilter,
      navigateToDocumentRoute,
      selectedTags,
      setDocumentLayoutOptimistically,
    ],
  );

  const selectDocument = useCallback(
    (id: string, event?: MouseEvent<HTMLButtonElement>) => {
      viewDocument(id, { event, preserveFilters: true });
    },
    [viewDocument],
  );

  const updateDockSplitSizes = useCallback((splitId: string, sizes: number[]) => {
    commitDocumentLayoutImmediately(
      updateWorkspaceDockSplitSizes(documentLayoutRef.current, splitId, sizes),
    );
  }, [commitDocumentLayoutImmediately]);

  const closeOpenDocument = useCallback(
    (targetDocumentId: string) => {
      const nextLayout = removeWorkspaceDockItem(documentLayoutRef.current, targetDocumentId);
      commitDocumentLayoutImmediately(nextLayout);
      documentsEditorHandlesRef.current.delete(targetDocumentId);
      if (documentId === targetDocumentId) {
        navigateToDocumentRoute(readFirstWorkspaceDockItemId(nextLayout) ?? undefined);
      }
    },
    [commitDocumentLayoutImmediately, documentId, navigateToDocumentRoute],
  );

  const clearDocumentsDateRangeFilter = useCallback(() => {
    checkpointBeforeNavigation();
    navigate(
      currentDocumentsPath,
      replaceWorkspaceDocumentsFilterSearch(search, {
        status: documentsStatusFilter,
        tags: selectedTags,
        dateFrom: null,
        dateTo: null,
        openMode: null,
      }),
    );
  }, [
    checkpointBeforeNavigation,
    currentDocumentsPath,
    documentsStatusFilter,
    navigate,
    search,
    selectedTags,
  ]);

  const submitFormDocument = useCallback(
    async (formDocumentId: string, values: Record<string, unknown>) => {
      const flushed = await flushPendingDocumentsPersist();
      if (!flushed) {
        throw new Error("Unable to sync the latest form state before submitting.");
      }
      const result = (await runAction({
        action: "center.workspace.documents.forms.submit",
        opts: {
          formDocumentId,
          values,
        },
      })) as WorkspaceDocumentsActionResponse;
      const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
      const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
      const createdDocument = normalizeWorkspaceDocument(result.document);
      lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
        normalizedDocuments,
        normalizedLayout,
      );
      latestKnownRemoteUpdatedAtRef.current =
        result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      setDocuments(normalizedDocuments);
      setDocumentLayout(normalizedLayout);
      await refreshDocumentsAfterWrite(result);
      setPersistErrorMessage(null);
      if (createdDocument) {
        navigate(
          buildWorkspaceDocumentsPath(createdDocument.id),
          replaceWorkspaceDocumentsFilterSearch(search, {
            status: "active",
            tags: [],
          }),
        );
      }
    },
    [flushPendingDocumentsPersist, navigate, refreshDocumentsAfterWrite, search],
  );

  const setDocumentArchivedState = useCallback(
    (targetDocumentId: string, archived: boolean) => {
      setDocuments((current) =>
        updateDocument(current, targetDocumentId, {
          archivedAt: archived ? nowIso() : null,
        }),
      );
      if (archived) {
        closeOpenDocument(targetDocumentId);
      }
    },
    [closeOpenDocument],
  );

  const showMainInspector = useCallback(() => {
    setInspectorView({ type: "main" });
  }, []);

  const previewRevision = useCallback(
    (revisionId: string) => {
      if (!selectedDocument || pendingRevisionId === revisionId) {
        return;
      }
      if (selectedDocument.currentRevisionId === revisionId) {
        setPreviewRevisionId(null);
        setRevisionActionErrorMessage(null);
        return;
      }
      setRevisionActionErrorMessage(null);
      setPendingRevisionId(revisionId);
      setPreviewRevisionId(revisionId);
    },
    [pendingRevisionId, selectedDocument],
  );

  const stopPreviewingRevision = useCallback(() => {
    setPreviewRevisionId(null);
    setRevisionActionErrorMessage(null);
  }, []);

  const restorePreviewRevision = useCallback(async () => {
    if (!selectedDocument || previewRevisionId == null || isRestoringRevision) {
      return;
    }
    setIsRestoringRevision(true);
    setRevisionActionErrorMessage(null);
    try {
      const result = (await runAction({
        action: "center.workspace.documents.revisions.setCurrent",
        opts: {
          documentId: selectedDocument.id,
          revisionId: previewRevisionId,
        },
      })) as WorkspaceDocumentsActionResponse;
      const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
      const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
      lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
        normalizedDocuments,
        normalizedLayout,
      );
      latestKnownRemoteUpdatedAtRef.current =
        result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      setRemoteChange(null);
      setRemoteChangeActionErrorMessage(null);
      setDocuments(normalizedDocuments);
      setDocumentLayout(normalizedLayout);
      await refreshDocumentsAfterWrite(result);
      setPreviewRevisionId(null);
    } catch (error) {
      setRevisionActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to restore document revision.",
      );
    } finally {
      setIsRestoringRevision(false);
    }
  }, [isRestoringRevision, previewRevisionId, refreshDocumentsAfterWrite, selectedDocument]);

  const updateActiveBranchDraft = useCallback((patch: Partial<WorkspaceDocument>) => {
    if (!activeBranch || !activeBranchDraftDocument || !canEditActiveBranch) {
      return;
    }
    setBranchDraftsById((current) => ({
      ...current,
      [activeBranch.id]: {
        ...activeBranchDraftDocument,
        ...patch,
        updatedAt: nowIso(),
      },
    }));
    setDirtyBranchDraftIds((current) => ({ ...current, [activeBranch.id]: true }));
    setBranchActionErrorMessage(null);
  }, [activeBranch, activeBranchDraftDocument, canEditActiveBranch]);

  const saveActiveBranchDraft = useCallback(async () => {
    if (!activeBranch || !activeBranchDraftDocument || !canEditActiveBranch || branchActionInFlight) {
      return null;
    }
    setBranchActionInFlight("save");
    setBranchActionErrorMessage(null);
    try {
      const result = (await runAction({
        action: "center.workspace.documents.branches.update",
        opts: {
          branchId: activeBranch.id,
          document: activeBranchDraftDocument,
        },
      })) as { branch?: WorkspaceDocumentBranch };
      const savedBranch = result.branch ?? null;
      const savedDraft = normalizeWorkspaceDocument(savedBranch?.draftDocument) ?? activeBranchDraftDocument;
      setBranchDraftsById((current) => ({ ...current, [activeBranch.id]: savedDraft }));
      setDirtyBranchDraftIds((current) => ({ ...current, [activeBranch.id]: false }));
      await branchesQuery.refetch();
      return savedBranch;
    } catch (error) {
      setBranchActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to save the safe copy.",
      );
      return null;
    } finally {
      setBranchActionInFlight(null);
    }
  }, [activeBranch, activeBranchDraftDocument, branchActionInFlight, branchesQuery, canEditActiveBranch]);

  useEffect(() => {
    if (
      !activeBranch ||
      !activeBranchDraftDocument ||
      !canEditActiveBranch ||
      branchActionInFlight != null ||
      !dirtyBranchDraftIds[activeBranch.id]
    ) {
      return;
    }
    if (branchSaveDebounceTimerRef.current) {
      clearTimeout(branchSaveDebounceTimerRef.current);
    }
    branchSaveDebounceTimerRef.current = setTimeout(() => {
      branchSaveDebounceTimerRef.current = null;
      void saveActiveBranchDraft();
    }, PERSIST_SAVE_DEBOUNCE_MS);
    return () => {
      if (branchSaveDebounceTimerRef.current) {
        clearTimeout(branchSaveDebounceTimerRef.current);
        branchSaveDebounceTimerRef.current = null;
      }
    };
  }, [
    activeBranch,
    activeBranchDraftDocument,
    branchActionInFlight,
    canEditActiveBranch,
    dirtyBranchDraftIds,
    saveActiveBranchDraft,
  ]);

  const submitActiveBranchDraft = useCallback(async () => {
    if (!activeBranch || !activeBranchDraftDocument || !canEditActiveBranch || branchActionInFlight) {
      return;
    }
    setBranchActionInFlight("submit");
    setBranchActionErrorMessage(null);
    try {
      await runAction({
        action: "center.workspace.documents.branches.update",
        opts: {
          branchId: activeBranch.id,
          document: activeBranchDraftDocument,
        },
      });
      await runAction({
        action: "center.workspace.documents.branches.submit",
        opts: {
          branchId: activeBranch.id,
        },
      });
      setDirtyBranchDraftIds((current) => ({ ...current, [activeBranch.id]: false }));
      await branchesQuery.refetch();
    } catch (error) {
      setBranchActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to send the safe copy for review.",
      );
    } finally {
      setBranchActionInFlight(null);
    }
  }, [activeBranch, activeBranchDraftDocument, branchActionInFlight, branchesQuery, canEditActiveBranch]);

  const mergeDocumentBranch = useCallback(async (branchId: string) => {
    if (branchReviewInFlightId != null) {
      return;
    }
    setBranchReviewInFlightId(branchId);
    setBranchActionErrorMessage(null);
    try {
      await runAction({
        action: "center.workspace.documents.branches.merge",
        opts: { branchId },
      });
      await refreshDocumentsAfterWrite(null);
      await documentsQuery.refetch();
      await branchesQuery.refetch();
    } catch (error) {
      setBranchActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to merge the proposed changes.",
      );
    } finally {
      setBranchReviewInFlightId(null);
    }
  }, [branchReviewInFlightId, branchesQuery, documentsQuery, refreshDocumentsAfterWrite]);

  const rejectDocumentBranch = useCallback(async (branchId: string) => {
    if (branchReviewInFlightId != null) {
      return;
    }
    setBranchReviewInFlightId(branchId);
    setBranchActionErrorMessage(null);
    try {
      await runAction({
        action: "center.workspace.documents.branches.reject",
        opts: {
          branchId,
          reason: "Needs more work before merging.",
        },
      });
      await branchesQuery.refetch();
    } catch (error) {
      setBranchActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to reject the proposed changes.",
      );
    } finally {
      setBranchReviewInFlightId(null);
    }
  }, [branchReviewInFlightId, branchesQuery]);

  const downloadRemoteDocuments = useCallback(() => {
    if (!remoteChange || remoteChangeActionInFlight != null) {
      return;
    }
    setRemoteChangeActionInFlight("download");
    setRemoteChangeActionErrorMessage(null);
    try {
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
        saveDebounceTimerRef.current = null;
      }
      lastPersistedDocumentsJsonRef.current = remoteChange.payloadJson;
      latestKnownRemoteUpdatedAtRef.current =
        remoteChange.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
      ignoredRemotePayloadJsonRef.current = null;
      documentsRef.current = remoteChange.documents;
      documentLayoutRef.current = remoteChange.layout;
      setDocuments(remoteChange.documents);
      setDocumentLayout(remoteChange.layout);
      setPersistUi("idle");
      setPersistErrorMessage(null);
      setRemoteChange(null);
    } finally {
      setRemoteChangeActionInFlight(null);
    }
  }, [remoteChange, remoteChangeActionInFlight]);

  const keepLocalDocuments = useCallback(async () => {
    if (!remoteChange || remoteChangeActionInFlight != null) {
      return;
    }
    setRemoteChangeActionInFlight("local");
    setRemoteChangeActionErrorMessage(null);
    ignoredRemotePayloadJsonRef.current = remoteChange.payloadJson;
    const snapshotDocuments = documentsRef.current;
    const snapshotLayout = documentLayoutRef.current;
    setRemoteChange(null);
    setPersistUi("saving");
    try {
      const saved = await persistDocuments(snapshotDocuments, snapshotLayout);
      if (!saved) {
        setRemoteChange(remoteChange);
        setRemoteChangeActionErrorMessage("Unable to keep the local version.");
      }
    } catch (error) {
      setRemoteChange(remoteChange);
      setRemoteChangeActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to keep the local version.",
      );
    } finally {
      setRemoteChangeActionInFlight(null);
    }
  }, [persistDocuments, remoteChange, remoteChangeActionInFlight]);

  const mergeRemoteDocumentsWithAgent = useCallback(async () => {
    if (!remoteChange || remoteChangeActionInFlight != null) {
      return;
    }
    setRemoteChangeActionInFlight("merge");
    setRemoteChangeActionErrorMessage(null);
    const localState = {
      documents: documentsRef.current,
      layout: documentLayoutRef.current,
    };
    const remoteState = {
      documents: remoteChange.documents,
      layout: remoteChange.layout,
      updatedAt: remoteChange.updatedAt ?? null,
    };
    try {
      const raw = (await runAction({
        action: "center.workspace.assistant.send",
        opts: {
          presetId: "workspace-api",
          message: [
            "Use the /inapp-workspace-api skill. Merge the local frontend workspace document state with the newer backend document state.",
            "Do not blindly overwrite either side. Compare the two states, preserve intentional local edits, include remote changes, then use the workspace API to write the merged document library back.",
            selectedDocument
              ? `The currently viewed document is ${selectedDocument.title.trim() || "Untitled"} (${selectedDocument.id}).`
              : "No single document is currently selected.",
          ].join("\n\n"),
          sources: [
            {
              kind: "workspace-document-merge-candidates",
              data: {
                selectedDocumentId: selectedDocument?.id ?? null,
                local: localState,
                remote: remoteState,
              },
            },
          ],
        },
      })) as { thread?: { id?: string }; sid?: string; wsPath?: string };
      const threadId = raw.thread?.id?.trim();
      const sid = raw.sid?.trim();
      if (!threadId || !sid) {
        throw new Error("Assistant did not return a merge session.");
      }
      const params = new URLSearchParams();
      params.set("assistantSid", sid);
      if (raw.wsPath?.trim()) {
        params.set("assistantWsPath", raw.wsPath.trim());
      }
      navigate(buildWorkspaceChatsPath(threadId), params.toString());
    } catch (error) {
      setRemoteChangeActionErrorMessage(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to start the merge agent.",
      );
    } finally {
      setRemoteChangeActionInFlight(null);
    }
  }, [navigate, remoteChange, remoteChangeActionInFlight, selectedDocument]);

  const applyHistoryAction = useCallback(
    async (action: "center.workspace.documents.history.undo" | "center.workspace.documents.history.redo") => {
      if (isApplyingHistory || previewRevisionId != null) {
        return;
      }
      try {
        const flushed = await flushPendingDocumentsPersist();
        if (!flushed) {
          setHistoryActionErrorMessage("Unable to sync the latest document state before using history.");
          return;
        }
      } catch (error) {
        setHistoryActionErrorMessage(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to save the latest document state before using history.",
        );
        return;
      }
      setIsApplyingHistory(true);
      setHistoryActionErrorMessage(null);
      setRevisionActionErrorMessage(null);
      try {
        const result = (await runAction({
          action,
        })) as WorkspaceDocumentsActionResponse;
        const normalizedDocuments = normalizeWorkspaceDocumentsList(result.documents);
        const normalizedLayout = normalizeWorkspaceDocumentsLayout(result.layout);
        lastPersistedDocumentsJsonRef.current = serializeWorkspaceDocumentsState(
          normalizedDocuments,
          normalizedLayout,
        );
        latestKnownRemoteUpdatedAtRef.current =
          result.updatedAt ?? latestKnownRemoteUpdatedAtRef.current;
        ignoredRemotePayloadJsonRef.current = null;
        setRemoteChange(null);
        setRemoteChangeActionErrorMessage(null);
        setDocuments(normalizedDocuments);
        setDocumentLayout(normalizedLayout);
        await refreshDocumentsAfterWrite(result);
        setPreviewRevisionId(null);
        setPendingRevisionId(null);
      } catch (error) {
        setHistoryActionErrorMessage(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to move through workspace history.",
        );
      } finally {
        setIsApplyingHistory(false);
      }
    },
    [flushPendingDocumentsPersist, isApplyingHistory, previewRevisionId, refreshDocumentsAfterWrite],
  );

  const undoWorkspaceHistory = useCallback(() => {
    void applyHistoryAction("center.workspace.documents.history.undo");
  }, [applyHistoryAction]);

  const redoWorkspaceHistory = useCallback(() => {
    void applyHistoryAction("center.workspace.documents.history.redo");
  }, [applyHistoryAction]);

  const documentUndoScope = useMemo(
    () => ({
      id: "workspace.documents.history",
      label: "Documents",
      priority: 10,
      active: documentsReady && isAuthenticated,
      canUndo: !historyActionsDisabled && historyState.canUndo,
      canRedo: !historyActionsDisabled && historyState.canRedo,
      undoLabel: "Undo document change",
      redoLabel: "Redo document change",
      onUndo: undoWorkspaceHistory,
      onRedo: redoWorkspaceHistory,
    }),
    [
      documentsReady,
      historyActionsDisabled,
      historyState.canRedo,
      historyState.canUndo,
      isAuthenticated,
      redoWorkspaceHistory,
      undoWorkspaceHistory,
    ],
  );
  const documentsTopBarFilters = useMemo(() => {
    if (!documentsReady || !isAuthenticated) {
      return null;
    }
    const dateRangeActive =
      documentsDateRange.dateFrom != null || documentsDateRange.dateTo != null;
    if (!dateRangeActive) {
      return null;
    }
    return (
      <div
        style={{
          display: "flex",
          flexWrap: "nowrap",
          alignItems: "center",
          gap: "0.45rem",
          minWidth: 0,
          justifyContent: "flex-start",
        }}
      >
        <WorkspaceDocumentsDateFilter
          dateFrom={documentsDateRange.dateFrom}
          dateTo={documentsDateRange.dateTo}
          onClear={clearDocumentsDateRangeFilter}
        />
      </div>
    );
  }, [
    documentsReady,
    isAuthenticated,
    documentsDateRange.dateFrom,
    documentsDateRange.dateTo,
    clearDocumentsDateRangeFilter,
  ]);

  const documentColumnToggleItems = useMemo(
    () => [
      {
        id: "documents",
        label: showDocumentsList ? "Hide documents list" : "Show documents list",
        icon: <LuPanelLeft />,
        pressed: showDocumentsList,
      },
      {
        id: "revisions",
        label: showRevisionsColumn ? "Hide revisions column" : "Show revisions column",
        icon: <LuPanelRight />,
        pressed: showRevisionsColumn,
      },
    ],
    [showDocumentsList, showRevisionsColumn],
  );

  const handleToggleDocumentColumn = useCallback((id: string) => {
    if (id === "documents") {
      setShowDocumentsList((current) => !current);
    }
    if (id === "revisions") {
      setShowRevisionsColumn((current) => !current);
    }
  }, []);

  const documentColumnControls = useMemo(
    () => ({
      ariaLabel: "Document columns",
      idPrefix: "document-column",
      items: documentColumnToggleItems,
      onToggle: handleToggleDocumentColumn,
    }),
    [documentColumnToggleItems, handleToggleDocumentColumn],
  );

  useWorkspaceUndoScope(documentUndoScope);
  useWorkspaceColumnControls(documentColumnControls);
  useWorkspaceTopBarFilters(documentsTopBarFilters);

  const openComponentLibrary = useCallback((selection: DocumentsSelectionPayload) => {
    viewDocument(selection.documentId, { preserveFilters: true });
    linkChooserModal.close();
    setInspectorView({ type: "componentLibrary", selection });
  }, [linkChooserModal.close, viewDocument]);

  const openEmbeddedComponent = useCallback((sourceDocumentId: string, embedId: string) => {
    viewDocument(sourceDocumentId, { preserveFilters: true });
    setInspectorView({ type: "embed", documentId: sourceDocumentId, embedId });
  }, [viewDocument]);

  const openSearchSession = useCallback((sessionId: string) => {
    setInspectorView({ type: "searchSession", sessionId });
  }, []);

  const openLinkedDocument = useCallback(
    (targetDocumentId: string, event?: WorkspaceDocumentOpenGesture) => {
      viewDocument(targetDocumentId, { event });
    },
    [viewDocument],
  );

  const openLinkChooser = useCallback(
    (selection: DocumentsSelectionPayload) => {
      viewDocument(selection.documentId, { preserveFilters: true });
      linkChooserModal.open(workspaceDocumentSelectionModalParams(selection));
      setLinkTargetDocumentId(linkableDocuments.find((document) => document.id !== selection.documentId)?.id ?? "");
    },
    [linkChooserModal.open, linkableDocuments, viewDocument],
  );

  const requestEmbeddedComponentRemoval = useCallback(
    (embedId: string, selection: DocumentsSelectionPayload) => {
      embedRemovalModal.open({
        [DOCUMENT_MODAL_EMBED_ID_PARAM]: embedId,
        ...workspaceDocumentSelectionModalParams(selection),
      });
    },
    [embedRemovalModal.open],
  );

  const requestDocumentLinkRemoval = useCallback(
    (targetDocumentId: string, selection: DocumentsSelectionPayload) => {
      documentLinkRemovalModal.open({
        [DOCUMENT_MODAL_LINK_TARGET_ID_PARAM]: targetDocumentId,
        ...workspaceDocumentSelectionModalParams(selection),
      });
    },
    [documentLinkRemovalModal.open],
  );

  const confirmEmbeddedComponentRemoval = useCallback(() => {
    if (!selectedDocument || pendingEmbedRemoval == null) {
      embedRemovalModal.close();
      return;
    }
    const unlinked =
      getEditorHandleForDocument(pendingEmbedRemoval.selection.documentId)?.unlinkSelection(
        pendingEmbedRemoval.selection,
      ) ?? false;
    if (!unlinked) {
      embedRemovalModal.close();
      return;
    }
    setDocuments((current) => {
      const document = current.find((entry) => entry.id === selectedDocument.id);
      if (!document) {
        return current;
      }
      return updateDocument(current, selectedDocument.id, {
        embeds: document.embeds.filter((embed) => embed.id !== pendingEmbedRemoval.embedId),
      });
    });
    embedRemovalModal.close();
    setInspectorView({ type: "main" });
  }, [embedRemovalModal.close, pendingEmbedRemoval, selectedDocument]);

  const confirmDocumentLinkRemoval = useCallback(() => {
    if (pendingDocumentLinkRemoval == null) {
      documentLinkRemovalModal.close();
      return;
    }
    const unlinked =
      getEditorHandleForDocument(pendingDocumentLinkRemoval.selection.documentId)?.unlinkSelection(
        pendingDocumentLinkRemoval.selection,
      ) ?? false;
    documentLinkRemovalModal.close();
    if (!unlinked) {
      return;
    }
    setInspectorView({ type: "main" });
  }, [documentLinkRemovalModal.close, pendingDocumentLinkRemoval]);

  const updateSelectedEmbed = useCallback(
    (embedId: string, nextEmbed: WorkspaceDocumentEmbed) => {
      const targetDocumentId =
        inspectorView.type === "embed" ? inspectorView.documentId : selectedDocument?.id ?? null;
      if (!targetDocumentId) {
        return;
      }
      setDocuments((current) => {
        const document = current.find((entry) => entry.id === targetDocumentId);
        if (!document) {
          return current;
        }
        return updateDocument(current, targetDocumentId, {
          embeds: document.embeds.map((embed) =>
            embed.id === embedId
              ? {
                  ...nextEmbed,
                  updatedAt: nowIso(),
                }
              : embed,
          ),
        });
      });
    },
    [inspectorView, selectedDocument],
  );

  const createEmbedFromSelection = useCallback(
    (type: WorkspaceDocumentEmbedType) => {
      if (!selectedDocument || inspectorView.type !== "componentLibrary") {
        return;
      }
      const nextEmbed = createWorkspaceDocumentEmbed({
        label: inspectorView.selection.text,
        type,
      });
      const linked = getEditorHandleForDocument(inspectorView.selection.documentId)?.linkSelectionToComponent(
        inspectorView.selection,
        nextEmbed.id,
      );
      if (!linked) {
        return;
      }
      setDocuments((current) => {
        const document = current.find((entry) => entry.id === selectedDocument.id);
        if (!document) {
          return current;
        }
        return updateDocument(current, selectedDocument.id, {
          embeds: [...document.embeds, nextEmbed],
        });
      });
      setInspectorView({
        type: "embed",
        documentId: selectedDocument.id,
        embedId: nextEmbed.id,
        componentLibraryReturnSelection: inspectorView.selection,
      });
    },
    [inspectorView, selectedDocument],
  );

  const createDocumentLinkFromSelection = useCallback(() => {
    if (pendingLinkChooser == null || !linkTargetDocumentId) {
      return;
    }
    const linked =
      getEditorHandleForDocument(pendingLinkChooser.selection.documentId)?.linkSelectionToHref(
        pendingLinkChooser.selection,
        buildDocumentDocumentHref(linkTargetDocumentId),
      ) ?? false;
    if (!linked) {
      return;
    }
    linkChooserModal.close();
  }, [linkChooserModal.close, linkTargetDocumentId, pendingLinkChooser]);

  const createItemFromSelection = useCallback(
    ({
      selection,
      title,
      bodyHtml,
    }: {
      selection: DocumentsSelectionPayload;
      title: string;
      bodyHtml: string;
    }) => {
      const titleSeed = normalizeItemTitleSeed(selection.text);
      const nextItem = createDocument({
        title: title.trim() || titleSeed || "Untitled item",
        tags: [ITEM_DOCUMENT_TAG],
        bodyHtml: bodyHtml.trim() === "" ? "<p></p>" : bodyHtml,
      });
      const linked =
        getEditorHandleForDocument(selection.documentId)?.linkSelectionToHref(
          selection,
          buildDocumentDocumentHref(nextItem.id),
        ) ?? false;
      if (!linked) {
        return false;
      }
      setDocuments((current) => [nextItem, ...current]);
      return true;
    },
    [getEditorHandleForDocument],
  );

  const revisionsInspectorContent = (
    <>
      {revisionActionErrorMessage ? (
        <WorkspaceErrorToast actionName="workspace.documents.revisions" message={revisionActionErrorMessage} />
      ) : null}
      {previewRevisionId != null ? (
        <div
          className="flex-none"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.45rem",
            paddingTop: WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VALUE,
            paddingBottom: "0.5rem",
            paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
            paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
            borderBottom: "1px solid var(--workspace-border)",
          }}
        >
          <span
            style={{
              ...mutedTextStyle,
              fontSize: "0.72rem",
              lineHeight: 1.4,
              flex: "1 1 10rem",
              minWidth: 0,
            }}
          >
            {previewRevisionQuery.status === "pending"
              ? "Loading revision preview..."
              : "Previewing a historical revision. Restore to make it current."}
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              size="sm"
              disabled={previewRevisionQuery.status === "pending"}
              onClick={stopPreviewingRevision}
            >
              Back to current
            </WorkspaceButton>
            <WorkspaceButton
              type="button"
              appearance="primary"
              size="sm"
              disabled={
                isRestoringRevision ||
                previewRevisionQuery.status === "pending" ||
                previewDocument == null
              }
              onClick={() => void restorePreviewRevision()}
            >
              {isRestoringRevision ? "Restoring..." : "Restore"}
            </WorkspaceButton>
          </div>
        </div>
      ) : null}
      {revisionsQuery.error ? (
        <WorkspaceErrorToast
          actionName="workspace.documents.revisions"
          message={revisionsQuery.error instanceof Error ? revisionsQuery.error.message : "Unable to load revisions."}
        />
      ) : (revisionsQuery.status === "pending" || branchesQuery.status === "pending") &&
        documentRevisions.length === 0 &&
        !branchesQuery.data?.branches.length ? (
        <WorkspaceInlineLoading
          label="Loading revisions"
          detail="Fetching document history."
          style={{ margin: 0 }}
        />
      ) : revisionRows.length > 0 || branchesQuery.data?.branches.length ? (
        <WorkspaceListView selectionSource="workspace.documents.revisions">
          {visibleRevisionRows.map((revision) => {
            const isPreviewRow = previewRevisionId === revision.id;
            const isSourceFallback = revision.id.startsWith("source:");
            const disabled = isSourceFallback || pendingRevisionId === revision.id || isRestoringRevision;
            const revisionTimeLabel = formatRevisionAbsoluteLabel(revision.createdAt);
            const revisionStatusLabel = revision.isCurrent
              ? activeBranch == null
                ? "Current"
                : "Source"
              : isPreviewRow
                ? "Preview"
                : pendingRevisionId === revision.id
                  ? "Loading..."
                  : "Open";
            return (
              <WorkspaceListItem
                key={revision.id}
                selectionEntity={{
                  entityType: "center.documentRevision",
                  entityId: revision.id,
                  label: revisionTimeLabel,
                  path: buildWorkspaceDocumentsPath(revision.documentId),
                  text: revisionStatusLabel,
                }}
              >
                <WorkspaceButton
                  type="button"
                  appearance="documentListItem"
                  selected={(revision.isCurrent && activeBranch == null) || isPreviewRow}
                  disabled={disabled}
                  onClick={() => {
                    if (!isSourceFallback) {
                      previewRevision(revision.id);
                    }
                  }}
                  title={revisionTimeLabel}
                  style={{ opacity: disabled ? 0.72 : 1 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.5rem",
                      minWidth: 0,
                      width: "100%",
                    }}
                  >
                    <span
                      style={{
                        ...WORKSPACE_LIST_ITEM_SECONDARY_STYLE,
                        ...mutedTextStyle,
                        flex: 1,
                        minWidth: 0,
                        fontSize: "0.76rem",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                      title={revisionTimeLabel}
                    >
                      {revisionTimeLabel}
                    </span>
                    <ContentContextItem
                      brand={revisionStatusLabel === "Current" ? "--center-brand-gold-muted" : undefined}
                      accent={
                        revisionStatusLabel === "Current"
                          ? undefined
                          : revision.isCurrent || isPreviewRow
                            ? "green"
                            : "default"
                      }
                      style={{
                        flexShrink: 0,
                        ...(revisionStatusLabel === "Current"
                          ? {}
                          : {
                              minHeight: "unset",
                              padding: "0.12rem 0.45rem",
                              fontSize: "0.68rem",
                              fontWeight: 650,
                              lineHeight: 1.2,
                            }),
                      }}
                    >
                      {revisionStatusLabel}
                    </ContentContextItem>
                  </div>
                </WorkspaceButton>
              </WorkspaceListItem>
            );
          })}
          {hasHiddenRevisionRows ? (
            <WorkspaceListItem>
              <div style={{ padding: "0.5rem 0.35rem" }}>
                <WorkspaceButton
                  type="button"
                  appearance="chrome"
                  size="sm"
                  onClick={() => setRevisionRenderLimit((current) => current + DOCUMENT_REVISION_BATCH_SIZE)}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  Show more revisions
                </WorkspaceButton>
              </div>
            </WorkspaceListItem>
          ) : null}
          {branchesQuery.data?.branches.length ? (
            <WorkspaceListItem>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.35rem 0.25rem",
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.72rem",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: "1.4rem",
                    height: "1px",
                    background: "var(--workspace-border-strong)",
                  }}
                />
                <span>Ownership handoff</span>
              </div>
            </WorkspaceListItem>
          ) : null}
          {branchesQuery.data?.branches.map((branch) => {
            const draftDocument = normalizeWorkspaceDocument(branch.draftDocument);
            const isSelectedBranch = branch.id === activeBranchId;
            const reviewInFlight = branchReviewInFlightId === branch.id;
            const canReviewBranch =
              branch.status === "submitted" &&
              branch.proposerClerkUserId !== clerkUserId &&
              (branch.reviewOwnerClerkUserId == null || branch.reviewOwnerClerkUserId === clerkUserId);
            return (
              <WorkspaceListItem
                key={branch.id}
                selectionEntity={{
                  entityType: "center.documentBranch",
                  entityId: branch.id,
                  label: draftDocument?.title.trim() || "Safe copy",
                  path: `${buildWorkspaceDocumentsPath(branch.documentId)}${replaceWorkspaceDocumentsBranchSearch(search, branch.id)}`,
                  text: branch.status,
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gap: "0.55rem",
                    borderRadius: "0.65rem",
                    border: isSelectedBranch
                      ? "1px solid color-mix(in srgb, var(--workspace-accent-cyan) 62%, var(--workspace-border))"
                      : "1px solid var(--workspace-border)",
                    background: isSelectedBranch ? "var(--workspace-panel)" : "var(--workspace-panel-soft)",
                    padding: "0.72rem",
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        buildWorkspaceDocumentsPath(branch.documentId),
                        replaceWorkspaceDocumentsBranchSearch(search, branch.id),
                      )
                    }
                    style={{
                      display: "grid",
                      gap: "0.22rem",
                      border: 0,
                      background: "transparent",
                      color: "inherit",
                      padding: 0,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <strong style={{ color: "var(--workspace-text)", fontSize: "0.86rem" }}>
                      {draftDocument?.title.trim() || "Safe copy"}
                    </strong>
                    <span style={{ ...mutedTextStyle, fontSize: "0.7rem" }}>
                      {branch.proposerClerkUserId === clerkUserId ? "Your copy" : `Copy by ${branch.proposerClerkUserId}`} ·{" "}
                      {branch.status} · {formatRevisionRelativeLabel(branch.updatedAt)}
                      {branch.isStale ? " · stale" : ""}
                    </span>
                  </button>
                  {canReviewBranch ? (
                    <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                      <WorkspaceButton
                        type="button"
                        appearance="secondaryOutline"
                        size="sm"
                        disabled={branchReviewInFlightId != null}
                        onClick={() => void mergeDocumentBranch(branch.id)}
                      >
                        {reviewInFlight ? "Reviewing..." : "Merge"}
                      </WorkspaceButton>
                      <WorkspaceButton
                        type="button"
                        appearance="chrome"
                        size="sm"
                        disabled={branchReviewInFlightId != null}
                        onClick={() => void rejectDocumentBranch(branch.id)}
                      >
                        Reject
                      </WorkspaceButton>
                    </div>
                  ) : null}
                  {branch.mergeFailureReason ? (
                    <span style={{ ...mutedTextStyle, color: "var(--workspace-accent-red)", fontSize: "0.7rem" }}>
                      {branch.mergeFailureReason}
                    </span>
                  ) : null}
                </div>
              </WorkspaceListItem>
            );
          })}
        </WorkspaceListView>
      ) : (
        <p style={{ ...mutedTextStyle, margin: 0 }}>
          Revisions appear here after the first autosave.
        </p>
      )}
    </>
  );

  const revisionsInspectorPanel = (
    <>
      <WorkspaceColumnHeader
        title="Revisions"
        splitColumnSide="right"
        leading={<LuHistory size={17} aria-hidden />}
      />
      <div
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
      >
        {revisionsInspectorContent}
      </div>
    </>
  );

  const documentInspectorPanel =
    <DocumentsInspectorDockedChrome>
      {inspectorView.type === "searchSession" ? (
        <WorkspaceSearchSessionPanel
          sessionId={inspectorView.sessionId}
          onBack={showMainInspector}
        />
      ) : inspectorView.type === "componentLibrary" ? (
        <WorkspaceDocumentEmbedLibrary
          selectionText={inspectorView.selection.text}
          onBack={showMainInspector}
          onSelectType={createEmbedFromSelection}
        />
      ) : selectedEmbed ? (
        <WorkspaceDocumentEmbedInspector
          embed={selectedEmbed}
          documents={documents}
          currentDocumentId={selectedEmbedDocument?.id ?? null}
          onBack={() => {
            if (
              inspectorView.type === "embed" &&
              inspectorView.componentLibraryReturnSelection != null
            ) {
              setInspectorView({
                type: "componentLibrary",
                selection: inspectorView.componentLibraryReturnSelection,
              });
              return;
            }
            showMainInspector();
          }}
          onUpdateEmbed={(nextEmbed) => updateSelectedEmbed(selectedEmbed.id, nextEmbed)}
          onOpenEmbed={openEmbeddedComponent}
        />
      ) : (
        revisionsInspectorPanel
      )}
    </DocumentsInspectorDockedChrome>;

  const emptyMessage =
    documentId && documentId !== "new"
      ? "Document not found."
      : "Select a document or create a new one.";
  const archiveTarget =
    archiveDocumentModal.isOpen
      ? documentsById.get(archiveDocumentModal.getParam(DOCUMENT_MODAL_DOCUMENT_ID_PARAM)?.trim() ?? "") ?? null
      : null;
  const dateRangeFilterActive =
    documentsDateRange.dateFrom != null || documentsDateRange.dateTo != null;
  const listEmptyMessage = (() => {
    if (itemsFilterActive) {
      return "No items yet.";
    }
    if (modelsFilterActive) {
      return "No models yet.";
    }
    if (selectedTags.length > 0 && dateRangeFilterActive) {
      return "No documents match the selected tags and date range.";
    }
    if (selectedTags.length > 0) {
      return "No documents match the selected tags.";
    }
    if (dateRangeFilterActive) {
      return "No documents in this date range.";
    }
    return "No documents yet.";
  })();

  useWorkspaceModalRenderer(
    "workspace.documents.link-selection",
    useCallback(
      () =>
        pendingLinkChooser ? (
          <WorkspaceModalDialog
            open={linkChooserModal.isOpen}
            onClose={linkChooserModal.close}
            title="Link selection"
            description={
              <div style={{ display: "grid", gap: "0.85rem" }}>
                <div>
                  <div style={{ ...mutedTextStyle, fontSize: "0.72rem", fontWeight: 700, textTransform: "none", letterSpacing: "0.08em" }}>
                    Selected text
                  </div>
                  <div style={{ color: "var(--workspace-text)", lineHeight: 1.5 }}>
                    {pendingLinkChooser.selection.text}
                  </div>
                </div>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  <div style={{ ...mutedTextStyle, fontSize: "0.72rem", fontWeight: 700, textTransform: "none", letterSpacing: "0.08em" }}>
                    Link to document
                  </div>
                  <select
                    value={linkTargetDocumentId}
                    onChange={(event) => setLinkTargetDocumentId(event.currentTarget.value)}
                    aria-label="Link target document"
                    style={linkChooserSelectStyle}
                  >
                    {linkableDocuments.length > 0 ? (
                      linkableDocuments.map((document) => (
                        <option key={document.id} value={document.id}>
                          {(document.title.trim() || "Untitled") +
                            (isItemDocument(document)
                              ? " · item"
                              : isModelDocument(document)
                                ? " · model"
                                : "")}
                        </option>
                      ))
                    ) : (
                      <option value="">No active documents available</option>
                    )}
                  </select>
                </div>
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  <div style={{ ...mutedTextStyle, fontSize: "0.72rem", fontWeight: 700, textTransform: "none", letterSpacing: "0.08em" }}>
                    Or add a component
                  </div>
                  <WorkspaceButton
                    type="button"
                    appearance="secondaryOutline"
                    onClick={() => openComponentLibrary(pendingLinkChooser.selection)}
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      padding: "0.55rem 0.75rem",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      whiteSpace: "normal",
                      textAlign: "center",
                    }}
                  >
                    Browse component templates
                  </WorkspaceButton>
                </div>
              </div>
            }
            defaultFocusRef={linkDocumentPrimaryButtonRef}
            footer={
              <>
                <WorkspaceButton appearance="fileBrowserDialogCancel" onClick={linkChooserModal.close}>
                  Cancel
                </WorkspaceButton>
                <WorkspaceButton
                  ref={linkDocumentPrimaryButtonRef}
                  appearance="fileBrowserDialogConfirm"
                  disabled={!linkTargetDocumentId}
                  onClick={createDocumentLinkFromSelection}
                >
                  Link document
                </WorkspaceButton>
              </>
            }
          />
        ) : null,
      [
        createDocumentLinkFromSelection,
        linkChooserModal.close,
        linkChooserModal.isOpen,
        linkTargetDocumentId,
        linkableDocuments,
        openComponentLibrary,
        pendingLinkChooser,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.documents.archive",
    useCallback(
      () =>
        archiveTarget ? (
          <WorkspaceModalDialog
            open={archiveDocumentModal.isOpen}
            onClose={archiveDocumentModal.close}
            title="Archive document?"
            description={
              <>
                <strong style={{ color: "var(--workspace-text)" }}>
                  {archiveTarget.title.trim() || "Untitled"}
                </strong>{" "}
                will stay in Documents with archived status until you restore it.
              </>
            }
            defaultFocusRef={archivePrimaryButtonRef}
            footer={
              <>
                <WorkspaceButton appearance="fileBrowserDialogCancel" onClick={archiveDocumentModal.close}>
                  Cancel
                </WorkspaceButton>
                <WorkspaceButton
                  ref={archivePrimaryButtonRef}
                  appearance="fileBrowserDialogConfirm"
                  onClick={() => {
                    setDocumentArchivedState(archiveTarget.id, true);
                    archiveDocumentModal.close();
                  }}
                >
                  Archive
                </WorkspaceButton>
              </>
            }
          />
        ) : null,
      [
        archiveDocumentModal.close,
        archiveDocumentModal.isOpen,
        archiveTarget,
        setDocumentArchivedState,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.documents.remove-embed",
    useCallback(
      () =>
        pendingEmbedRemovalTarget ? (
          <WorkspaceModalDialog
            open={embedRemovalModal.isOpen}
            onClose={embedRemovalModal.close}
            title="Remove embed?"
            description={
              <>
                Remove the linked{" "}
                <strong style={{ color: "var(--workspace-text)" }}>
                  {pendingEmbedRemovalTarget.type}
                </strong>{" "}
                for{" "}
                <strong style={{ color: "var(--workspace-text)" }}>
                  {pendingEmbedRemovalTarget.label?.trim() || "selected text"}
                </strong>
                ?
              </>
            }
            defaultFocusRef={removeEmbedPrimaryButtonRef}
            footer={
              <>
                <WorkspaceButton appearance="fileBrowserDialogCancel" onClick={embedRemovalModal.close}>
                  Cancel
                </WorkspaceButton>
                <WorkspaceButton
                  ref={removeEmbedPrimaryButtonRef}
                  appearance="fileBrowserDialogConfirm"
                  onClick={confirmEmbeddedComponentRemoval}
                >
                  Remove
                </WorkspaceButton>
              </>
            }
          />
        ) : null,
      [
        confirmEmbeddedComponentRemoval,
        embedRemovalModal.close,
        embedRemovalModal.isOpen,
        pendingEmbedRemovalTarget,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.documents.remove-document-link",
    useCallback(
      () =>
        pendingDocumentLinkRemovalTarget ? (
          <WorkspaceModalDialog
            open={documentLinkRemovalModal.isOpen}
            onClose={documentLinkRemovalModal.close}
            title="Remove document link?"
            description={
              <>
                Remove the link to{" "}
                <strong style={{ color: "var(--workspace-text)" }}>
                  {pendingDocumentLinkRemovalTarget.title.trim() || "Untitled"}
                </strong>
                ?
              </>
            }
            defaultFocusRef={removeEmbedPrimaryButtonRef}
            footer={
              <>
                <WorkspaceButton appearance="fileBrowserDialogCancel" onClick={documentLinkRemovalModal.close}>
                  Cancel
                </WorkspaceButton>
                <WorkspaceButton
                  ref={removeEmbedPrimaryButtonRef}
                  appearance="fileBrowserDialogConfirm"
                  onClick={confirmDocumentLinkRemoval}
                >
                  Remove
                </WorkspaceButton>
              </>
            }
          />
        ) : null,
      [
        confirmDocumentLinkRemoval,
        documentLinkRemovalModal.close,
        documentLinkRemovalModal.isOpen,
        pendingDocumentLinkRemovalTarget,
      ],
    ),
  );

  if (!isAuthReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="documents"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        listTitle="Documents"
        detailTitle="Document editor"
        label="Loading session."
      />
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (!documentsReady && documentsQuery.error) {
    return (
      <WorkspaceErrorToast
        actionName="workspace.documents"
        message={
          documentsQuery.error instanceof Error
            ? documentsQuery.error.message
            : "Unable to load documents from the workspace backend."
        }
      />
    );
  }

  if (!documentsReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="documents"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        listTitle="Documents"
        detailTitle="Document editor"
        label="Loading documents from the workspace backend."
      />
    );
  }

  return (
    <>
    <div
      style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .center-workspace-documents-page-scroll {
          flex: 1;
          min-height: 0;
          overflow-x: hidden;
          overflow-y: auto;
          padding: clamp(2.25rem, 3.2vw, 3rem) clamp(1.5rem, 2.5vw, 2.5rem)
            clamp(2.5rem, 3.1vw, 2.85rem);
          background: var(--workspace-bg);
        }
        .center-workspace-documents-page-center {
          --center-workspace-documents-page-max: 56rem;
          --center-workspace-documents-sheet-pad-x: clamp(2.5rem, 4.5vw, 3rem);
          --center-workspace-documents-sheet-pad-y-start: clamp(3rem, 6.5vh, 3.75rem);
          --center-workspace-documents-sheet-pad-y-end: clamp(3.75rem, 7.5vh, 5rem);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: safe center;
          min-height: 100%;
          box-sizing: border-box;
        }
        .center-workspace-documents-page-sheet {
          width: min(100%, var(--center-workspace-documents-page-max));
          max-width: var(--center-workspace-documents-page-max);
          position: relative;
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          min-height: min(380mm, calc(100vh - 7.5rem));
          padding: var(--center-workspace-documents-sheet-pad-y-start)
            var(--center-workspace-documents-sheet-pad-x) var(--center-workspace-documents-sheet-pad-y-end);
          border-radius: 1.35rem;
          background: linear-gradient(
            180deg,
            var(--workspace-surface-elevated) 0%,
            var(--workspace-panel) 40%,
            var(--workspace-panel) 100%
          );
          border: 1px solid var(--workspace-border-soft);
          box-shadow:
            0 1px 0 rgba(255, 255, 255, 0.05) inset,
            0 12px 32px rgba(0, 0, 0, 0.36),
            var(--workspace-shadow);
          overflow: hidden;
        }
        .center-workspace-documents-attachments {
          width: min(100%, var(--center-workspace-documents-page-max));
          max-width: var(--center-workspace-documents-page-max);
          box-sizing: border-box;
          padding-left: 0;
          padding-right: 0;
          margin-top: calc(1rem + var(--workspace-column-content-y-gap));
          margin-left: auto;
          margin-right: auto;
          padding-bottom: 0.5rem;
          flex-shrink: 0;
          align-self: center;
        }
        .center-workspace-documents-prosemirror {
          color: var(--workspace-text-soft);
          flex: 1;
          min-height: 100%;
          outline: none;
          line-height: 1.72;
          font-size: 0.95rem;
          font-family: var(--workspace-editor-font);
          letter-spacing: 0.002em;
          caret-color: var(--workspace-accent-cyan);
          box-sizing: border-box;
          tab-size: 2;
        }
        /* Replace UA bright focus ring on contenteditable with a quiet edge */
        .center-workspace-documents-prosemirror:focus,
        .center-workspace-documents-prosemirror:focus-visible,
        .center-workspace-documents-prosemirror.ProseMirror-focused {
          outline: none !important;
          box-shadow: none !important;
        }
        .center-workspace-documents-prosemirror > *:first-child {
          margin-top: 0;
        }
        .center-workspace-documents-prosemirror::selection,
        .center-workspace-documents-prosemirror *::selection {
          background: rgba(164, 136, 224, 0.28);
        }
        .center-workspace-slash-command-valid {
          position: relative;
          display: inline;
          padding: 0;
          border-radius: 0;
          color: #f472b6;
          background: transparent;
          box-shadow: none;
          font-weight: 700;
          cursor: help;
          white-space: nowrap;
        }
        .center-workspace-entity-reference {
          position: relative;
          display: inline;
          padding: 0;
          border-radius: 0;
          color: #38bdf8;
          background: transparent;
          box-shadow: none;
          font-weight: 700;
          cursor: default;
          white-space: nowrap;
        }
        .center-workspace-slash-command-valid:hover,
        .center-workspace-entity-reference:hover {
          z-index: 90;
        }
        .center-workspace-slash-command-valid:hover {
          color: #f9a8d4;
          text-decoration: underline;
          text-decoration-thickness: 0.08em;
          text-underline-offset: 0.14em;
        }
        .center-workspace-entity-reference:hover {
          color: #7dd3fc;
          text-decoration: underline;
          text-decoration-thickness: 0.08em;
          text-underline-offset: 0.14em;
        }
        .center-workspace-documents-prosemirror p,
        .center-workspace-documents-prosemirror blockquote,
        .center-workspace-documents-prosemirror h1,
        .center-workspace-documents-prosemirror h2,
        .center-workspace-documents-prosemirror h3 {
          margin: 0 0 0.8rem;
        }
        .center-workspace-documents-prosemirror ul,
        .center-workspace-documents-prosemirror ol {
          margin: 0 0 0.8rem;
          padding-left: 1.6rem;
          list-style-position: outside;
        }
        .center-workspace-documents-prosemirror ul {
          list-style-type: disc;
        }
        .center-workspace-documents-prosemirror ol {
          list-style-type: decimal;
        }
        .center-workspace-documents-prosemirror li {
          margin: 0 0 0.26rem;
          display: list-item;
        }
        .center-workspace-documents-prosemirror li:last-child {
          margin-bottom: 0;
        }
        .center-workspace-documents-prosemirror li::marker {
          color: var(--workspace-accent-cyan);
        }
        .center-workspace-documents-prosemirror li > p {
          margin: 0 0 0.28rem;
        }
        .center-workspace-documents-prosemirror li > p:last-child {
          margin-bottom: 0;
        }
        .center-workspace-documents-prosemirror h1,
        .center-workspace-documents-prosemirror h2,
        .center-workspace-documents-prosemirror h3 {
          position: relative;
          padding-left: 2rem;
          color: var(--workspace-text);
          line-height: 1.25;
          font-weight: 600;
          letter-spacing: -0.012em;
        }
        .center-workspace-documents-prosemirror h1 {
          font-size: 1.2rem;
        }
        .center-workspace-documents-prosemirror h2 {
          font-size: 1.05rem;
        }
        .center-workspace-documents-prosemirror h3 {
          font-size: 0.98rem;
        }
        .center-workspace-documents-prosemirror h1::before,
        .center-workspace-documents-prosemirror h2::before,
        .center-workspace-documents-prosemirror h3::before {
          position: absolute;
          left: 0;
          top: 0;
          color: var(--workspace-accent-purple);
          font-weight: 700;
        }
        .center-workspace-documents-prosemirror h1::before {
          content: "#";
        }
        .center-workspace-documents-prosemirror h2::before {
          content: "##";
        }
        .center-workspace-documents-prosemirror h3::before {
          content: "###";
        }
        .center-workspace-documents-prosemirror blockquote {
          position: relative;
          margin-left: 0;
          padding: 0.1rem 0 0.1rem 1.8rem;
          border-left: none;
          color: var(--workspace-text-soft);
          background: linear-gradient(90deg, rgba(224, 102, 184, 0.08), transparent 70%);
        }
        .center-workspace-documents-prosemirror blockquote::before {
          content: ">";
          position: absolute;
          left: 0.25rem;
          top: 0;
          color: var(--workspace-accent-pink);
          font-weight: 700;
        }
        .center-workspace-documents-prosemirror strong {
          color: var(--workspace-accent-yellow);
        }
        .center-workspace-documents-prosemirror em {
          color: var(--workspace-accent-pink);
        }
        .center-workspace-documents-prosemirror code {
          padding: 0.08rem 0.32rem;
          border: 1px solid var(--workspace-border-soft);
          border-radius: 0.35rem;
          background: rgba(164, 136, 224, 0.12);
          color: var(--workspace-accent-green);
          font-family: var(--workspace-editor-font);
          font-size: 0.92em;
        }
        .center-workspace-documents-prosemirror pre {
          margin: 0 0 0.8rem;
          padding: 0.9rem 1rem;
          border: 1px solid var(--workspace-border);
          border-radius: 0.7rem;
          overflow-x: auto;
          background: var(--workspace-surface-strong);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
        }
        .center-workspace-documents-prosemirror pre code {
          padding: 0;
          border: none;
          border-radius: 0;
          background: transparent;
          color: var(--workspace-text-soft);
        }
        .center-workspace-documents-prosemirror a.center-workspace-documents-component-link {
          color: var(--workspace-accent-cyan);
          text-decoration: none;
          border-bottom: 1px solid rgba(34, 211, 238, 0.4);
          box-shadow: inset 0 -0.08rem 0 rgba(34, 211, 238, 0.08);
          cursor: pointer;
          transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
        }
        .center-workspace-documents-prosemirror a.center-workspace-documents-component-link:hover {
          color: var(--workspace-text);
          border-color: var(--workspace-accent-cyan);
          background: rgba(34, 211, 238, 0.12);
        }
        @keyframes center-workspace-persist-spin {
          to {
            transform: rotate(360deg);
          }
        }
        .center-workspace-persist-spin {
          animation: center-workspace-persist-spin 0.65s linear infinite;
          display: block;
        }
      `}</style>
      <WorkspaceListDetailView
        storageKey="documents"
        initialSizes={[28, 72]}
        minWidths={[220, 320]}
        items={visibleDocuments}
        getItemId={(document) => document.id}
        getItemEntity={(document) => ({ entityType: "center.document", entityId: document.id })}
        getItemEntityLabel={(document) => document.title.trim() || "Untitled"}
        getItemEntityPath={(document) => buildWorkspaceDocumentsPath(document.id)}
        getItemEntityText={(document) => formatWorkspaceDate(resolveWorkspaceDocumentTimeIso(document))}
        selectedItemId={selectedDocument?.id ?? null}
        onSelectItem={selectDocument}
        selectOnPointerDown
        listSectionKey={workspaceDocumentMonthSectionKey}
        listSectionLabel={formatWorkspaceDocumentMonthSectionLabel}
        listHeader={
          <>
            <WorkspaceColumnHeader
              title="Documents"
              splitColumnSide="left"
              leading={<FiMenu />}
              actions={
                <WorkspaceButton
                  type="button"
                  appearance="chrome"
                  size="xs"
                  onClick={() => navigate(buildWorkspaceDocumentsPath("new"), search)}
                  disabled={documentId === "new"}
                  aria-label="New document"
                  title="New document"
                  icon={<FiPlus aria-hidden />}
                  style={{
                    opacity: documentId === "new" ? 0.65 : 1,
                    cursor: documentId === "new" ? "default" : "pointer",
                  }}
                />
              }
            />
            {(activeBranch ? null : persistErrorMessage) || historyActionErrorMessage ? (
              <div
                style={{
                  display: "grid",
                  gap: "0.45rem",
                  padding: "0.55rem 0",
                }}
              >
                {!activeBranch && persistErrorMessage ? (
                  <WorkspaceErrorToast actionName="workspace.documents.persist" message={persistErrorMessage} />
                ) : null}
                {historyActionErrorMessage ? (
                  <WorkspaceErrorToast actionName="workspace.documents.history" message={historyActionErrorMessage} />
                ) : null}
              </div>
            ) : null}
            {remoteChange ? (
              <div
                role="status"
                style={{
                  display: "grid",
                  gap: "0.6rem",
                  padding: "0.75rem",
                  margin: "0.2rem 0 0.35rem",
                  border:
                    "1px solid color-mix(in srgb, var(--workspace-accent-yellow) 42%, var(--workspace-border))",
                  borderRadius: "0.75rem",
                  background:
                    "linear-gradient(180deg, color-mix(in srgb, var(--workspace-accent-yellow) 10%, var(--workspace-panel)) 0%, var(--workspace-panel-soft) 100%)",
                  boxShadow: "0 1px 0 rgba(255,255,255,0.05) inset",
                }}
              >
                <div style={{ display: "grid", gap: "0.25rem", minWidth: 0 }}>
                  <strong style={{ color: "var(--workspace-text)", fontSize: "0.82rem" }}>
                    Newer remote version available
                  </strong>
                  <span style={{ ...mutedTextStyle, lineHeight: 1.45 }}>
                    The backend changed after this view loaded
                    {remoteChange.updatedAt ? ` (${formatWorkspaceDate(remoteChange.updatedAt)})` : ""}.
                  </span>
                </div>
                {remoteChangeActionErrorMessage ? (
                  <WorkspaceErrorToast
                    actionName="workspace.documents.remoteChange"
                    message={remoteChangeActionErrorMessage}
                  />
                ) : null}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                  <WorkspaceButton
                    type="button"
                    appearance="chrome"
                    size="sm"
                    icon={<FiDownload aria-hidden />}
                    disabled={remoteChangeActionInFlight != null}
                    onClick={downloadRemoteDocuments}
                  >
                    Download remote
                  </WorkspaceButton>
                  <WorkspaceButton
                    type="button"
                    appearance="chrome"
                    size="sm"
                    icon={<FiCheck aria-hidden />}
                    disabled={remoteChangeActionInFlight != null}
                    onClick={() => void keepLocalDocuments()}
                  >
                    Keep local
                  </WorkspaceButton>
                  <WorkspaceButton
                    type="button"
                    appearance="agentic"
                    size="sm"
                    icon={<FiGitMerge aria-hidden />}
                    disabled={remoteChangeActionInFlight != null}
                    onClick={() => void mergeRemoteDocumentsWithAgent()}
                  >
                    Merge
                  </WorkspaceButton>
                </div>
              </div>
            ) : null}
          </>
        }
        listEmpty={
          <WorkspaceColumnEmptyState icon={<FiFileText size={22} aria-hidden />}>
            {listEmptyMessage}
          </WorkspaceColumnEmptyState>
        }
        listVisible={surface !== "routeHelp"}
        renderListItem={(document) => {
          const documentTitle = document.title.trim() || "Untitled";
          const listTags = displayableDocumentTags(document).slice(0, 2);
          return (
            <WorkspaceListRow
              title={documentTitle}
              titleText={documentTitle}
              accessory={
                listTags.length > 0 ? (
                  <span
                    style={{
                      display: "inline-flex",
                      gap: "0.3rem",
                      alignItems: "center",
                      minWidth: 0,
                      maxWidth: "100%",
                    }}
                  >
                    {listTags.map((tag) => (
                      <WorkspaceDocumentTagChip key={tag} tag={tag} compact />
                    ))}
                  </span>
                ) : null
              }
            />
          );
        }}
        getItemContextMenuItems={(document) =>
          document.archivedAt == null
            ? [
                {
                  id: "archive",
                  label: "Archive document",
                  tone: "danger",
                  onSelect: () =>
                    archiveDocumentModal.open({
                      [DOCUMENT_MODAL_DOCUMENT_ID_PARAM]: document.id,
                    }),
                },
              ]
            : [
                {
                  id: "restore",
                  label: "Restore document",
                  onSelect: () => setDocumentArchivedState(document.id, false),
                },
              ]
        }
        rightEmpty={
          <WorkspaceColumnEmptyState
            icon={
              documentId && documentId !== "new" ? (
                <FiAlertCircle size={22} aria-hidden />
              ) : (
                <FiFileText size={22} aria-hidden />
              )
            }
          >
            {emptyMessage}
          </WorkspaceColumnEmptyState>
        }
        rightPanel={
          displayedDocument ? (
            <WorkspacePersistedColumnSplit
              storageKey={
                surface === "routeHelp"
                  ? "documents-route-help-detail-v2"
                  : "documents-detail-no-utility"
              }
              initialSizes={surface === "routeHelp" ? [68, 32] : [76, 24]}
              minWidths={surface === "routeHelp" ? [220, 140] : [360, 220]}
              leftPadding="0"
              leftPanelOverflow="hidden"
              rightPanelOverflow="hidden"
              contentPanel="left"
              primaryPanel="left"
              collapseSupportingBelowPx={720}
              rightRail={{
                widthPx: WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
                snapTriggerPx: WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
                defaultExpandedPct: surface === "routeHelp" ? 32 : 24,
                render: (expand) => (
                  <WorkspaceGridColumn
                    side="right"
                    label="Revisions"
                    onExpand={expand}
                    expandAriaLabel="Expand revisions column"
                    expandTitle="Expand revisions"
                  />
                ),
              }}
              leftPanel={
                <WorkspaceDockLayout
                  layout={documentLayout}
                  activeItemId={selectedDocument?.id ?? null}
                  empty={<p style={{ ...mutedTextStyle, margin: 0 }}>Open a document to start a split layout.</p>}
                  onSelectItem={selectDocument}
                  onMoveItem={() => {}}
                  onResizeSplit={updateDockSplitSizes}
                  renderItem={({ itemId, isActive }) => {
                    const columnDocument = documentsById.get(itemId);
                    if (!columnDocument) {
                      return null;
                    }
                    return (
                      <MemoizedWorkspaceDocumentDockColumn
                        document={columnDocument}
                        documents={documents}
                        availableTags={availableTags}
                        activeDocument={
                          isActive && displayedDocument != null ? displayedDocument : columnDocument
                        }
                        isActive={isActive}
                        isPreviewingRevision={isActive && isPreviewingRevision}
                        persistUi={persistUi}
                        canClose={openDocumentIdsInLayout.length > 1}
                        onFocus={() => selectDocument(itemId)}
                        onClose={() => closeOpenDocument(itemId)}
                        onUpdateTitle={(title) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ title });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { title }),
                            );
                          }
                        }}
                        onUpdateBody={(bodyHtml) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ bodyHtml });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { bodyHtml }),
                            );
                          }
                        }}
                        onUpdateComments={(comments) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ comments });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { comments }),
                            );
                          }
                        }}
                        onUpdateTime={(timeIso) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ time: timeIso });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { time: timeIso }),
                            );
                          }
                        }}
                        onUpdateTags={(tags) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft(documentPatchForTags(activeBranchDraftDocument ?? columnDocument, tags));
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(
                                current,
                                itemId,
                                documentPatchForTags(columnDocument, tags),
                              ),
                            );
                          }
                        }}
                        onAddConnection={(connection) => {
                          if (isActive && activeBranch) {
                            const draftDocument = activeBranchDraftDocument ?? columnDocument;
                            const nextDocument = addWorkspaceDocumentConnection(draftDocument, connection);
                            if (nextDocument !== draftDocument) {
                              updateActiveBranchDraft({ connections: nextDocument.connections });
                            }
                          } else {
                            const currentDocument = documentsRef.current.find(
                              (candidate) => candidate.id === itemId,
                            );
                            if (!currentDocument) {
                              return;
                            }
                            const nextDocument = addWorkspaceDocumentConnection(
                              currentDocument,
                              connection,
                            );
                            if (nextDocument === currentDocument) {
                              return;
                            }
                            const nextDocuments = updateDocument(documentsRef.current, itemId, {
                              connections: nextDocument.connections,
                            });
                            lastPersistedDocumentsJsonRef.current =
                              serializeWorkspaceDocumentsState(
                                nextDocuments,
                                documentLayoutRef.current,
                              );
                            lastPersistedDocumentsContentJsonRef.current =
                              serializeWorkspaceDocumentsContent(nextDocuments);
                            setDocumentsImmediate(nextDocuments);
                            void persistDocumentConnectionsPatch(itemId, nextDocument.connections);
                          }
                        }}
                        onRemoveConnection={(entity) => {
                          if (isActive && activeBranch) {
                            const draftDocument = activeBranchDraftDocument ?? columnDocument;
                            const nextDocument = removeWorkspaceDocumentConnection(draftDocument, entity);
                            if (nextDocument !== draftDocument) {
                              updateActiveBranchDraft({ connections: nextDocument.connections });
                            }
                          } else {
                            const currentDocument = documentsRef.current.find(
                              (candidate) => candidate.id === itemId,
                            );
                            if (!currentDocument) {
                              return;
                            }
                            const nextDocument = removeWorkspaceDocumentConnection(
                              currentDocument,
                              entity,
                            );
                            if (nextDocument === currentDocument) {
                              return;
                            }
                            const nextDocuments = updateDocument(documentsRef.current, itemId, {
                              connections: nextDocument.connections,
                            });
                            lastPersistedDocumentsJsonRef.current =
                              serializeWorkspaceDocumentsState(
                                nextDocuments,
                                documentLayoutRef.current,
                              );
                            lastPersistedDocumentsContentJsonRef.current =
                              serializeWorkspaceDocumentsContent(nextDocuments);
                            setDocumentsImmediate(nextDocuments);
                            void persistDocumentConnectionsPatch(itemId, nextDocument.connections);
                          }
                        }}
                        onUpdateForm={(form) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ form });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { form }),
                            );
                          }
                        }}
                        onUpdateSchedule={(schedule) => {
                          if (isActive && activeBranch) {
                            updateActiveBranchDraft({ schedule });
                          } else {
                            setDocumentsImmediate((current) =>
                              updateDocument(current, itemId, { schedule }),
                            );
                          }
                        }}
                        onSubmitForm={(values) => submitFormDocument(itemId, values)}
                        onUndo={undoWorkspaceHistory}
                        onRedo={redoWorkspaceHistory}
                        onEnterEditScope={setActiveEditScope}
                        onLeaveEditScope={clearActiveEditScope}
                        onOpenLinkChooser={openLinkChooser}
                        onCreateItemFromSelection={createItemFromSelection}
                        onOpenComponent={openEmbeddedComponent}
                        onOpenDocumentLink={openLinkedDocument}
                        onOpenSearchSession={openSearchSession}
                        onRequestRemoveComponent={requestEmbeddedComponentRemoval}
                        onRequestRemoveDocumentLink={requestDocumentLinkRemoval}
                        onReady={(handle) => {
                          if (handle) {
                            documentsEditorHandlesRef.current.set(itemId, handle);
                          } else {
                            documentsEditorHandlesRef.current.delete(itemId);
                          }
                        }}
                        branch={isActive ? activeBranch : null}
                        branchActionInFlight={isActive ? branchActionInFlight : null}
                        branchErrorMessage={isActive ? branchActionErrorMessage : null}
                        branchReviewInFlight={
                          isActive && activeBranch != null
                            ? branchReviewInFlightId === activeBranch.id
                            : false
                        }
                        canEditBranch={isActive && canEditActiveBranch}
                        canReviewBranch={
                          isActive &&
                          activeBranch != null &&
                          activeBranch.proposerClerkUserId !== clerkUserId &&
                          (activeBranch.reviewOwnerClerkUserId == null ||
                            activeBranch.reviewOwnerClerkUserId === clerkUserId)
                        }
                        onMergeBranch={() => {
                          if (activeBranch) {
                            void mergeDocumentBranch(activeBranch.id);
                          }
                        }}
                        onRejectBranch={() => {
                          if (activeBranch) {
                            void rejectDocumentBranch(activeBranch.id);
                          }
                        }}
                        onSubmitBranch={() => void submitActiveBranchDraft()}
                        dragHandleProps={null}
                        navigate={navigate}
                        search={search}
                      />
                    );
                  }}
                />
              }
              rightPanel={showRevisionsColumn ? documentInspectorPanel : null}
              rightEmpty={null}
            />
          ) : null
        }
      />
    </div>
    </>
  );
}
