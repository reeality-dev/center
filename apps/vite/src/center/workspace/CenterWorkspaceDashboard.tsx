import {
  useActionQuery,
  useActionQueryCacheSnapshot,
  useActionQueryKey,
  useActionQueryRootKey,
} from "@center/center";
import { runAction } from "@center/center/action-client";
import useToast from "@center/view-reactor/toasts/hooks/useToast";
import { useQueryClient } from "@tanstack/react-query";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  ProseMirrorStarterKit,
  createProseMirrorMarkdownHighlightExtension,
  useProseMirrorEditor,
} from "@center/prosemirror";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FiArchive } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

import { AgenticActionButton, type AgenticActionContract } from "./AgenticActionButton.js";
import {
  isWorkspaceKeyNotUnlockedError,
  WorkspaceDocumentsEditorStyles,
  type WorkspaceDocument,
} from "./CenterWorkspaceDocuments.js";
import { getWorkspaceEditorCursorOverlayPosition } from "./WorkspaceEditorOverlays.js";
import {
  WorkspaceEntityReferenceMark,
  WorkspaceEntityReferenceMenu,
  insertWorkspaceEntityReferenceInEditor,
  readWorkspaceEntityMentionMatch,
  useWorkspaceEntityReferenceHighlight,
  useWorkspaceEntityReferenceMenuState,
  type WorkspaceEntityReference,
  type WorkspaceEntityMentionMatch,
} from "./WorkspaceEntityReferences.js";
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
import { isAppFeatureEnabled } from "../../appFeatures.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { normalizeAgentSession, WorkspaceAgentSessionSummary, type WorkspaceAgentSession } from "./WorkspaceAgentSessionSummary.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceWidgetsPath,
  WORKSPACE_WIDGETS_TEMPLATE_SEARCH_PARAM,
} from "./parseWorkspacePath.js";
import { getRegisteredUserComponentNames, CenterWidget } from "./UserComponent.js";
import { WorkspaceEntityBoundary } from "./WorkspaceEntityBoundary.js";
import { WorkspaceTimeRangePopover } from "./WorkspaceTimeRangePopover.js";
import { CenterSelect } from "./WorkspaceUiPrimitives.js";
import { useWorkspaceFriendDisplayMode } from "./workspaceFriendDisplayMode.js";
import { useWorkspaceEditorUndoScope } from "./WorkspaceUndoContext.js";

type WidgetDashboard = {
  id: string;
  name: string;
  title: string;
  startIso: string;
  endIso: string;
};

type WidgetView = {
  id: string;
  /** Stable key used when persisting the view (defaults to `dashboard-widget-${slot+1}` on the server). */
  name?: string;
  title: string;
  componentName: string;
  targetSurface: string;
  userQuery: string;
  size?: WidgetSize;
  status: string;
  model?: string;
};

type WidgetCacheEntry = {
  id: string;
  viewId: string;
  componentName: string;
  targetSurface: string;
  scopeKey: string;
  startIso: string;
  endIso: string;
  status: "running" | "complete" | "error";
  props?: Record<string, unknown> | null;
  lastError?: string | null;
  updatedAt: string;
};

type WidgetLibraryPayload = {
  dashboards?: WidgetDashboard[];
  views?: WidgetView[];
  cacheEntries?: WidgetCacheEntry[];
  templates?: unknown[];
};

type WorkspaceDocumentsPayload = {
  exists?: boolean;
  documents?: unknown;
  layout?: unknown;
  updatedAt?: string | null;
};

type DashboardQuickNoteInitialState = {
  documents: WorkspaceDocument[];
  activeNoteDocumentId: string | null;
  editorContent: string;
  layout: unknown;
  shouldPersistInitialCleanup: boolean;
};

type QuickNoteSlashCommandState = {
  match: WorkspaceSlashCommandMatch;
  position: { left: number; top: number };
};

type QuickNoteEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: { left: number; top: number };
};

type WidgetTemplateRow = {
  id: string;
  name: string;
  displayName: string;
};

type SlotRunResult = {
  view?: WidgetView;
  cacheEntry?: WidgetCacheEntry;
  chat?: unknown;
  error?: string | null;
};

type SlotContractResult = AgenticActionContract;
type WidgetSize = "standard" | "wide" | "tall" | "large";

const DASHBOARD_ID = "home";
const DASHBOARD_WIDGET_SURFACE_RE = /^dashboard\.widgets\.(\d+)$/;
const QUICK_NOTE_DOCUMENT_TAG = "quick-note";
const EMPTY_DOCUMENT_BODY_HTML = "<p></p>";
const QUICK_NOTE_SAVE_DEBOUNCE_MS = 400;
const QUICK_NOTE_SAVED_VISIBLE_MS = 1400;
const QUICK_NOTE_SAVED_TOAST_MESSAGE = "Quick note saved";
const QUICK_NOTE_ACTIVE_ID_STORAGE_PREFIX = "center-dashboard-quick-note:active-id:";
const QUICK_NOTE_CONTENT_STORAGE_PREFIX = "center-dashboard-quick-note:content:";

const shellStyle: CSSProperties = {
  width: "100%",
  maxWidth: "72rem",
  display: "grid",
  gap: "1rem",
};

const humanShellStyle: CSSProperties = {
  width: "100%",
  flex: "1 1 auto",
  minHeight: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "clamp(0.75rem, 4vw, 2rem)",
  boxSizing: "border-box",
};

const humanQuickNoteStyle: CSSProperties = {
  width: "min(100%, 44rem)",
};

const headerStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  alignItems: "end",
  flexWrap: "wrap",
};

const gridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(15rem, 1fr))",
  gridAutoFlow: "dense",
  gap: "0.8rem",
  alignItems: "stretch",
};

const quickNoteShellStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  minHeight: 0,
  border: "1px solid var(--workspace-border-strong)",
  borderRadius: "0.5rem",
  background: "var(--workspace-panel-quiet)",
  boxShadow: "var(--workspace-shadow)",
  overflow: "hidden",
};

const quickNoteHeaderStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.6rem",
  padding: "0.5rem 0.65rem",
  borderBottom: "1px solid var(--workspace-border-soft)",
  background: "var(--workspace-surface)",
};

const quickNoteEditorShellStyle: CSSProperties = {
  position: "relative",
  minHeight: "13rem",
  padding: "0.85rem 0.95rem",
  boxSizing: "border-box",
  cursor: "text",
};

const quickNotePlaceholderStyle: CSSProperties = {
  position: "absolute",
  top: "0.85rem",
  left: "0.95rem",
  right: "0.95rem",
  pointerEvents: "none",
  color: "var(--workspace-text-muted)",
  fontFamily: "var(--workspace-editor-font)",
  fontSize: "0.9rem",
  lineHeight: 1.55,
};

const quickNoteModalShellStyle: CSSProperties = {
  ...quickNoteShellStyle,
  border: "none",
  borderRadius: 0,
  background: "transparent",
  boxShadow: "none",
};

const quickNoteModalEditorShellStyle: CSSProperties = {
  ...quickNoteEditorShellStyle,
  minHeight: "18rem",
  padding: "0.85rem 0",
};

/** Layout for `<CenterWidget />` inside the absolute slot so builtins can flex to the slot height. */
const dashboardUserComponentStyle: CSSProperties = {
  width: "100%",
  height: "100%",
  minWidth: 0,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
};

/** Fixed height so every dashboard widget cell matches. */
const DASHBOARD_WIDGET_BOX = {
  height: "16rem",
  minHeight: "16rem",
} as const;

/**
 * Clip bounds only — no second border/background (builtin widgets already render card chrome).
 */
const slotFrameStyle: CSSProperties = {
  margin: 0,
  border: "none",
  borderRadius: "0.5rem",
  background: "transparent",
  padding: 0,
  position: "relative",
  boxSizing: "border-box",
  overflow: "hidden",
};

const slotLayerBase: CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: "100%",
  height: "100%",
  boxSizing: "border-box",
  overflow: "auto",
  zIndex: 0,
};

/** Flush: `CenterWidget` fills the slot; widget supplies padding + border. */
const slotLayerFlushStyle: CSSProperties = {
  ...slotLayerBase,
  padding: 0,
};

const slotInsetCardStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  width: "100%",
  border: "1px solid var(--workspace-border-strong)",
  borderRadius: "0.5rem",
  background: "var(--workspace-panel-quiet)",
  padding: "0.65rem",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  gap: "0.5rem",
  overflow: "hidden",
};

/** Scrollable column inside inset card (settings / prompt column). */
const slotInsetCardScrollBodyStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  overflowX: "hidden",
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "0.5rem",
};

const slotSettingsPaneShellStyle: CSSProperties = {
  ...slotLayerFlushStyle,
  height: "100%",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  overflow: "hidden",
};

const slotOverlayStyle: CSSProperties = {
  position: "absolute",
  top: "0.42rem",
  right: "0.42rem",
  zIndex: 4,
  display: "flex",
  gap: "0.06rem",
  alignItems: "center",
  padding: 0,
  transition: "opacity 0.12s ease",
  background: "transparent",
};

/** Borderless icon control for dashboard widget overlay (tooltip via native `title`). */
const dashboardWidgetIconButtonClassName =
  "inline-flex shrink-0 items-center justify-center !min-h-0 !min-w-0 gap-0 border-0 bg-transparent p-px leading-none text-[var(--workspace-text-muted)] shadow-none hover:!bg-transparent hover:text-[var(--workspace-text-soft)] hover:!shadow-none disabled:opacity-45";

/** Cog control while settings / prompt column is open (same icon, stronger emphasis). */
const dashboardWidgetSettingsIconActiveClassName =
  "!text-[var(--workspace-tool-active-fg)] hover:!text-[var(--workspace-tool-active-fg)]";

const DASHBOARD_WIDGET_ICON_PX = 13;

function ReloadGlyph() {
  return (
    <svg
      width={DASHBOARD_WIDGET_ICON_PX}
      height={DASHBOARD_WIDGET_ICON_PX}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </svg>
  );
}

function CogGlyph() {
  return (
    <svg
      width={DASHBOARD_WIDGET_ICON_PX}
      height={DASHBOARD_WIDGET_ICON_PX}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
    </svg>
  );
}

/** Single dashed shell for “Add stat” (no extra margin layer beyond grid gap). */
const addWidgetSlotStyle: CSSProperties = {
  ...DASHBOARD_WIDGET_BOX,
  margin: 0,
  border: "1px dashed rgba(148, 163, 184, 0.42)",
  borderRadius: "0.5rem",
  background: "rgba(15, 23, 42, 0.4)",
  padding: "0.65rem",
  display: "grid",
  gap: "0.65rem",
  alignContent: "start",
  boxSizing: "border-box",
};

const mutedStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text-muted)",
  fontSize: "0.8rem",
  lineHeight: 1.45,
};

const fieldStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid var(--workspace-border-strong)",
  borderRadius: "0.4rem",
  background: "var(--workspace-surface)",
  color: "var(--workspace-text)",
  font: "inherit",
  fontSize: "0.86rem",
  lineHeight: 1.45,
  padding: "0.5rem 0.6rem",
};

const WIDGET_SIZE_OPTIONS: Array<{ value: WidgetSize; label: string }> = [
  { value: "standard", label: "Standard" },
  { value: "wide", label: "Wide" },
  { value: "tall", label: "Tall" },
  { value: "large", label: "Large" },
];

function normalizeWidgetSize(value: unknown): WidgetSize {
  return value === "wide" || value === "tall" || value === "large" || value === "standard"
    ? value
    : "standard";
}

function dashboardWidgetBoxStyle(size: WidgetSize): CSSProperties {
  const height = size === "tall" || size === "large" ? "32.8rem" : size === "wide" ? "18.6rem" : DASHBOARD_WIDGET_BOX.height;
  const gridColumn = size === "wide" || size === "large" ? "span 2" : "span 1";
  return {
    height,
    minHeight: height,
    gridColumn,
  };
}

function dashboardSlotOuterStyle(size: WidgetSize): CSSProperties {
  return {
    ...dashboardWidgetBoxStyle(size),
    display: "grid",
    alignContent: "stretch",
    minWidth: 0,
  };
}

function contributionPath(slotIndex: number): string {
  return `dashboard.widgets.${slotIndex}`;
}

/** Matches `dashboardSlotViewName` in `center-workspace-widgets` for upserts when `name` is absent from the API payload. */
function defaultDashboardSlotViewName(slotIndex: number): string {
  return `dashboard-widget-${slotIndex + 1}`;
}

function parseDashboardWidgetSlotIndex(targetSurface: string): number | null {
  const match = DASHBOARD_WIDGET_SURFACE_RE.exec(targetSurface);
  if (!match) {
    return null;
  }
  return Number.parseInt(match[1], 10);
}

function rangeFallback(): { startIso: string; endIso: string } {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function normalizeDashboards(value: unknown): WidgetDashboard[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Partial<WidgetDashboard>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.name !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.startIso !== "string" ||
      typeof raw.endIso !== "string"
    ) {
      return [];
    }
    return [raw as WidgetDashboard];
  });
}

function normalizeViews(value: unknown): WidgetView[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Partial<WidgetView>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.componentName !== "string" ||
      typeof raw.targetSurface !== "string" ||
      typeof raw.userQuery !== "string" ||
      typeof raw.status !== "string"
    ) {
      return [];
    }
    const view: WidgetView = {
      ...(raw as WidgetView),
      size: normalizeWidgetSize(raw.size),
    };
    if (typeof raw.name === "string" && raw.name.trim() !== "") {
      view.name = raw.name;
    }
    if (typeof raw.model === "string" && raw.model.trim() !== "") {
      view.model = raw.model;
    }
    return [view];
  });
}

function normalizeCacheEntries(value: unknown): WidgetCacheEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Partial<WidgetCacheEntry>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.viewId !== "string" ||
      typeof raw.componentName !== "string" ||
      typeof raw.targetSurface !== "string" ||
      typeof raw.scopeKey !== "string" ||
      typeof raw.startIso !== "string" ||
      typeof raw.endIso !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    if (raw.status !== "running" && raw.status !== "complete" && raw.status !== "error") {
      return [];
    }
    return [raw as WidgetCacheEntry];
  });
}

const REGISTERED_BUILTIN_COMPONENT_NAMES = new Set(getRegisteredUserComponentNames());

function normalizeWidgetTemplates(value: unknown): WidgetTemplateRow[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WidgetTemplateRow>;
    if (typeof raw.id !== "string" || typeof raw.name !== "string" || typeof raw.displayName !== "string") {
      return [];
    }
    return [{ id: raw.id, name: raw.name, displayName: raw.displayName }];
  });
}

function humanizeBuiltinComponentKey(name: string): string {
  return name
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

type GenerationComponentKind = "builtin" | "user" | "unknown";

function resolveDashboardGenerationComponent(
  componentName: string,
  templates: WidgetTemplateRow[],
): {
  kind: GenerationComponentKind;
  label: string;
  templateId?: string;
} {
  const template = templates.find((row) => row.name === componentName);
  if (template) {
    if (template.id.startsWith("builtin-")) {
      return {
        kind: "builtin",
        label: template.displayName,
      };
    }
    return {
      kind: "user",
      label: template.displayName,
      templateId: template.id,
    };
  }
  if (REGISTERED_BUILTIN_COMPONENT_NAMES.has(componentName)) {
    return {
      kind: "builtin",
      label: humanizeBuiltinComponentKey(componentName),
    };
  }
  return {
    kind: "unknown",
    label: componentName,
  };
}

function DashboardSlotGenerationMeta({
  componentName,
  templates,
  onOpenInWidgets,
}: {
  componentName: string;
  templates: WidgetTemplateRow[];
  onOpenInWidgets?: (templateId: string) => void;
}) {
  const info = useMemo(
    () => resolveDashboardGenerationComponent(componentName, templates),
    [componentName, templates],
  );
  return (
    <div
      style={{
        borderTop: "1px solid rgba(148, 163, 184, 0.2)",
        paddingTop: "0.45rem",
        marginTop: "0.25rem",
        flexShrink: 0,
        fontSize: "0.72rem",
        lineHeight: 1.45,
        color: "var(--workspace-text-muted)",
      }}
    >
      {info.kind === "user" && info.templateId && onOpenInWidgets ? (
        <WorkspaceButton
          type="button"
          appearance="linkSubtle"
          size="sm"
          title={componentName}
          onClick={() => onOpenInWidgets(info.templateId!)}
          style={{ fontSize: "inherit", padding: 0, verticalAlign: "baseline", minHeight: 0, height: "auto" }}
        >
          {info.label}
        </WorkspaceButton>
      ) : (
        <span style={{ color: "var(--workspace-text-soft)" }} title={componentName}>
          {info.label}
          {info.kind === "unknown" ? (
            <span style={{ color: "var(--workspace-text-muted)" }}> · not in library</span>
          ) : null}
        </span>
      )}
    </div>
  );
}

function findRangeEntry(
  entries: WidgetCacheEntry[],
  view: WidgetView | null,
  targetSurface: string,
  startIso: string,
  endIso: string,
): WidgetCacheEntry | null {
  if (!view) return null;
  return (
    entries.find(
      (entry) =>
        entry.viewId === view.id &&
        entry.targetSurface === targetSurface &&
        entry.scopeKey === targetSurface &&
        entry.startIso === startIso &&
        entry.endIso === endIso,
    ) ?? null
  );
}

/** Matches `chatIdForCacheEntry` in `center-workspace-widgets`. */
function widgetViewPropsChatId(cacheEntryId: string): string {
  return `widget-view-props:${cacheEntryId}`;
}

function DashboardSlot({
  slotIndex,
  view,
  entry,
  running,
  error,
  session,
  templates,
  onOpenWidgetTemplate,
  onNavigateWithinWorkspace,
  onGenerate,
  onRefresh,
  onPreviewContract,
  onDelete,
  deleting,
}: {
  slotIndex: number;
  view: WidgetView;
  entry: WidgetCacheEntry | null;
  running: boolean;
  error: string | null;
  session: WorkspaceAgentSession | null;
  templates: WidgetTemplateRow[];
  onOpenWidgetTemplate?: (templateId: string) => void;
  /** Workspace pathname navigation (e.g. agents session for this stat’s cache run). */
  onNavigateWithinWorkspace?: (pathname: string, search?: string) => void;
  onGenerate: (slotIndex: number, prompt: string, size?: WidgetSize) => Promise<void>;
  onRefresh: (slotIndex: number) => Promise<void>;
  onPreviewContract: (slotIndex: number, prompt?: string, size?: WidgetSize) => Promise<SlotContractResult>;
  onDelete?: () => void | Promise<void>;
  deleting?: boolean;
}) {
  /** `true` = generated component / waiting&error (default); `false` = prompt editor. */
  const [showChart, setShowChart] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [prompt, setPrompt] = useState(view?.userQuery ?? "");
  const [size, setSize] = useState<WidgetSize>(normalizeWidgetSize(view?.size));

  useEffect(() => {
    setPrompt(view?.userQuery ?? "");
    setSize(normalizeWidgetSize(view?.size));
  }, [view?.id, view?.size, view?.userQuery]);

  useEffect(() => {
    if (showChart) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowChart(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showChart]);

  const freshProps = view && entry?.status === "complete" && entry.props ? entry.props : null;
  const hasStaleView = Boolean(view && !freshProps && !running);
  const canGenerate = prompt.trim() !== "" && !running;
  const propsRunAgentSessionPath =
    entry && (entry.status === "complete" || entry.status === "error") && onNavigateWithinWorkspace
      ? buildWorkspaceChatsPath(widgetViewPropsChatId(entry.id))
      : null;

  /** Refresh / Prompt|Chart - same hover behavior for chart and prompt columns. */
  const overlayVisible = hovered;

  const generationSessionLink =
    propsRunAgentSessionPath && onNavigateWithinWorkspace ? (
      <div style={{ flexShrink: 0 }}>
        <WorkspaceButton
          type="button"
          appearance="linkSubtle"
          size="sm"
          onClick={() => onNavigateWithinWorkspace(propsRunAgentSessionPath)}
          style={{ padding: 0, minHeight: 0, height: "auto", fontSize: "0.72rem" }}
        >
          Chat for this run
        </WorkspaceButton>
      </div>
    ) : null;

  const promptEditor = (
    <div style={slotInsetCardScrollBodyStyle}>
      <label
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.35rem",
          color: "var(--workspace-text-soft)",
          fontSize: "0.82rem",
          flexShrink: 0,
        }}
      >
        What should this show?
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.currentTarget.value)}
          style={{
            ...fieldStyle,
            minHeight: "5rem",
            width: "100%",
            boxSizing: "border-box",
            resize: "vertical",
            maxHeight: "12rem",
          }}
          placeholder="e.g. Show how much I slept using a bar chart."
        />
      </label>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-end",
          gap: "0.45rem",
          flexWrap: "wrap",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "grid",
            gap: "0.25rem",
            minWidth: "8rem",
            flex: "1 1 8rem",
            color: "var(--workspace-text-soft)",
            fontSize: "0.76rem",
          }}
        >
          <span>Size</span>
          <CenterSelect
            value={size}
            onChange={(value) => setSize(normalizeWidgetSize(value))}
            options={WIDGET_SIZE_OPTIONS}
            ariaLabel="Dashboard stat size"
            fullWidth
          />
        </div>
        <div style={{ flexShrink: 0, paddingBottom: "0.02rem" }}>
          <AgenticActionButton
            disabled={!canGenerate}
            contractTitle={`Regenerate dashboard stat ${slotIndex + 1}`}
            loadContract={() => onPreviewContract(slotIndex, prompt, size)}
            onRun={() => onGenerate(slotIndex, prompt, size)}
            size="sm"
          >
            {running ? "Generating" : "Regenerate"}
          </AgenticActionButton>
        </div>
      </div>
      <DashboardSlotGenerationMeta
        componentName={view.componentName}
        templates={templates}
        onOpenInWidgets={onOpenWidgetTemplate}
      />
      {generationSessionLink}
      {onDelete ? (
        <div style={{ flexShrink: 0, paddingTop: "0.35rem", borderTop: "1px solid rgba(148, 163, 184, 0.2)" }}>
          <WorkspaceButton
            type="button"
            appearance="fileFormDanger"
            size="sm"
            disabled={running || deleting}
            onClick={() => void onDelete()}
            style={{ width: "100%" }}
          >
            {deleting ? "Removing…" : "Remove from dashboard"}
          </WorkspaceButton>
        </div>
      ) : null}
      {error ? <WorkspaceErrorToast actionName="workspace.dashboard.agent" message={error} /> : null}
      {session ? (
        <div style={{ flexShrink: 0 }}>
          <WorkspaceAgentSessionSummary session={session} />
        </div>
      ) : null}
    </div>
  );

  const slotControls = (
    <>
      <AgenticActionButton
        disabled={running}
        iconOnly
        iconOnlyAppearance="custom"
        className={dashboardWidgetIconButtonClassName}
        contractTitle={`Refresh dashboard stat ${slotIndex + 1}`}
        tooltip={running ? "Refreshing…" : "Refresh stat"}
        runLabel={running ? `Refreshing dashboard stat ${slotIndex + 1}` : `Refresh dashboard stat ${slotIndex + 1}`}
        loadContract={() => onPreviewContract(slotIndex)}
        onRun={() => onRefresh(slotIndex)}
        size="sm"
      >
        <ReloadGlyph />
      </AgenticActionButton>
      <WorkspaceButton
        type="button"
        appearance="custom"
        className={`${dashboardWidgetIconButtonClassName}${showChart ? "" : ` ${dashboardWidgetSettingsIconActiveClassName}`}`}
        icon={<CogGlyph />}
        title={showChart ? "Stat prompt and settings" : "Back to chart"}
        aria-label={
          showChart
            ? `Open prompt and settings for dashboard stat ${slotIndex + 1}`
            : `Return to chart for dashboard stat ${slotIndex + 1}`
        }
        onClick={() => {
          setShowChart((prev) => !prev);
        }}
      />
    </>
  );

  let body: ReactNode;
  if (!showChart) {
    body = (
      <div style={slotSettingsPaneShellStyle} role="region" aria-label="Dashboard stat prompt">
        <div style={slotInsetCardStyle}>{promptEditor}</div>
      </div>
    );
  } else if (freshProps) {
    body = (
      <div style={slotLayerFlushStyle}>
        <CenterWidget name={view.componentName} {...freshProps} style={dashboardUserComponentStyle} />
      </div>
    );
  } else {
    body = (
      <div
        style={{
          ...slotLayerFlushStyle,
          height: "100%",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
        aria-live="polite"
      >
        <div style={{ ...slotInsetCardStyle, flex: 1, justifyContent: "center" }}>
          <p style={{ ...mutedStyle, margin: 0 }}>
            {entry?.status === "error"
              ? entry.lastError ?? "Generation failed."
              : hasStaleView
                ? "Refresh this stat for the selected date range."
                : "Waiting for generated data."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceEntityBoundary
      entity={{ entityType: "center.widget.view", entityId: view.id }}
      label={view.title}
      path={buildWorkspaceWidgetsPath()}
      text={view.userQuery}
      as="section"
      style={dashboardSlotOuterStyle(normalizeWidgetSize(view.size))}
      aria-label={`Dashboard stat ${slotIndex + 1}`}
    >
      <div
        style={{ ...slotFrameStyle, ...dashboardWidgetBoxStyle(normalizeWidgetSize(view.size)) }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div
          style={{
            ...slotOverlayStyle,
            opacity: overlayVisible ? 1 : 0,
            pointerEvents: overlayVisible ? "auto" : "none",
          }}
        >
          {slotControls}
        </div>
        {body}
      </div>
    </WorkspaceEntityBoundary>
  );
}

function AddWidgetSlot({
  slotIndex,
  running,
  error,
  session,
  onGenerate,
  onPreviewContract,
}: {
  slotIndex: number;
  running: boolean;
  error: string | null;
  session: WorkspaceAgentSession | null;
  onGenerate: (slotIndex: number, prompt: string, size?: WidgetSize) => Promise<void>;
  onPreviewContract: (slotIndex: number, prompt?: string, size?: WidgetSize) => Promise<SlotContractResult>;
}) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState<WidgetSize>("wide");

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const canGenerate = prompt.trim() !== "" && !running;

  const addInnerStyle: CSSProperties = {
    ...addWidgetSlotStyle,
    ...dashboardWidgetBoxStyle(size),
    placeItems: open ? "stretch" : "center",
    overflow: open ? "auto" : "hidden",
  };

  return (
    <section style={dashboardSlotOuterStyle(size)} aria-label="Add dashboard stat">
      <div style={addInnerStyle}>
        {!open ? (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            onClick={() => setOpen(true)}
            style={{ width: "100%", justifyContent: "center" }}
          >
            Add stat
          </WorkspaceButton>
        ) : (
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <label style={{ display: "grid", gap: "0.35rem", color: "var(--workspace-text-soft)", fontSize: "0.82rem" }}>
              What should this show?
              <textarea
                value={prompt}
                onChange={(event) => setPrompt(event.currentTarget.value)}
                rows={3}
                style={fieldStyle}
                placeholder="e.g. Show how much I slept using a bar chart."
              />
            </label>
            <div style={{ display: "grid", gap: "0.35rem", color: "var(--workspace-text-soft)", fontSize: "0.82rem" }}>
              <span>Size</span>
              <CenterSelect
                value={size}
                onChange={(value) => setSize(normalizeWidgetSize(value))}
                options={WIDGET_SIZE_OPTIONS}
                ariaLabel="Dashboard stat size"
                fullWidth
              />
            </div>
            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              <AgenticActionButton
                disabled={!canGenerate}
                contractTitle={`Generate dashboard stat ${slotIndex + 1}`}
                loadContract={() => onPreviewContract(slotIndex, prompt, size)}
                onRun={() => onGenerate(slotIndex, prompt, size)}
              >
                {running ? "Generating" : "Generate stat"}
              </AgenticActionButton>
              <WorkspaceButton type="button" appearance="chrome" disabled={running} onClick={() => setOpen(false)}>
                Cancel
              </WorkspaceButton>
            </div>
          </div>
        )}

        {error ? <WorkspaceErrorToast actionName="workspace.dashboard.agent" message={error} /> : null}
        {session ? (
          <details>
            <summary style={{ ...mutedStyle, cursor: "pointer" }}>Run info</summary>
            <div style={{ marginTop: "0.55rem" }}>
              <WorkspaceAgentSessionSummary session={session} />
            </div>
          </details>
        ) : null}
      </div>
    </section>
  );
}

function isWorkspaceDocument(value: unknown): value is WorkspaceDocument {
  if (typeof value !== "object" || value == null) {
    return false;
  }
  const document = value as Partial<WorkspaceDocument>;
  return (
    typeof document.id === "string" &&
    typeof document.title === "string" &&
    typeof document.bodyHtml === "string" &&
    Array.isArray(document.tags) &&
    Array.isArray(document.todos) &&
    Array.isArray(document.embeds) &&
    Array.isArray(document.comments) &&
    typeof document.updatedAt === "string"
  );
}

function normalizeDashboardDocuments(value: unknown): WorkspaceDocument[] {
  return Array.isArray(value) ? value.filter(isWorkspaceDocument) : [];
}

function mergeDashboardDocumentsPreservingMissing(
  nextDocuments: WorkspaceDocument[],
  baseDocuments: WorkspaceDocument[],
): WorkspaceDocument[] {
  const nextDocumentIds = new Set(nextDocuments.map((document) => document.id));
  return [
    ...nextDocuments,
    ...baseDocuments.filter((document) => !nextDocumentIds.has(document.id)),
  ];
}

function nowIso(): string {
  return new Date().toISOString();
}

function dashboardNoteTextFromHtml(html: string): string {
  if (typeof document === "undefined") {
    return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  const element = document.createElement("div");
  element.innerHTML = html;
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
}

function isDashboardNoteEmpty(html: string): boolean {
  return dashboardNoteTextFromHtml(html) === "";
}

function isQuickNoteLikeDocument(document: WorkspaceDocument): boolean {
  return document.archivedAt == null && document.tags.includes(QUICK_NOTE_DOCUMENT_TAG);
}

function isQuickNoteDocument(document: WorkspaceDocument): boolean {
  return document.archivedAt == null && document.tags.includes(QUICK_NOTE_DOCUMENT_TAG);
}

function normalizeQuickNoteTags(tags: string[]): string[] {
  const nextTags = tags.filter((tag) => tag !== QUICK_NOTE_DOCUMENT_TAG);
  return [...nextTags, QUICK_NOTE_DOCUMENT_TAG];
}

function normalizeQuickNoteDocuments(documents: WorkspaceDocument[]): {
  documents: WorkspaceDocument[];
  changed: boolean;
} {
  let changed = false;
  const nextDocuments: WorkspaceDocument[] = [];
  for (const document of documents) {
    if (!isQuickNoteLikeDocument(document)) {
      nextDocuments.push(document);
      continue;
    }
    if (isDashboardNoteEmpty(document.bodyHtml)) {
      changed = true;
      continue;
    }
    const nextTags = normalizeQuickNoteTags(document.tags);
    const title = document.title.trim() && document.title !== "Quick draft" ? document.title : "Quick note";
    const tagChanged = nextTags.length !== document.tags.length ||
      nextTags.some((tag, index) => tag !== document.tags[index]);
    if (!tagChanged && title === document.title) {
      nextDocuments.push(document);
      continue;
    }
    changed = true;
    nextDocuments.push({
      ...document,
      title,
      tags: nextTags,
      updatedAt: nowIso(),
    });
  }
  return { documents: nextDocuments, changed };
}

function shouldPersistQuickNoteInitialCleanup(
  changed: boolean,
  activeNoteDocumentId: string | null,
  editorContent: string,
): boolean {
  return changed && activeNoteDocumentId != null && !isDashboardNoteEmpty(editorContent);
}

function quickNoteActiveIdStorageKey(workspaceId: string): string {
  return `${QUICK_NOTE_ACTIVE_ID_STORAGE_PREFIX}${workspaceId}`;
}

function quickNoteContentStorageKey(workspaceId: string, documentId: string): string {
  return `${QUICK_NOTE_CONTENT_STORAGE_PREFIX}${workspaceId}:${documentId}`;
}

function readStoredQuickNoteDocumentId(workspaceId: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(quickNoteActiveIdStorageKey(workspaceId))?.trim() || null;
  } catch {
    return null;
  }
}

function readStoredQuickNoteDocumentContent(workspaceId: string, documentId: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage.getItem(quickNoteContentStorageKey(workspaceId, documentId));
  } catch {
    return null;
  }
}

function readDashboardQuickNoteInitialState(
  payload: WorkspaceDocumentsPayload | undefined,
  workspaceStorageKey: string,
): DashboardQuickNoteInitialState | null {
  if (!payload) {
    return null;
  }
  const normalized = normalizeQuickNoteDocuments(normalizeDashboardDocuments(payload.documents));
  let nextDocuments = normalized.documents;
  let shouldPersistInitialCleanup = normalized.changed;
  const storedNoteId = readStoredQuickNoteDocumentId(workspaceStorageKey);
  const storedNote =
    storedNoteId != null
      ? nextDocuments.find((document) => document.id === storedNoteId && isQuickNoteDocument(document)) ?? null
      : null;
  const storedNoteContent =
    storedNote != null ? readStoredQuickNoteDocumentContent(workspaceStorageKey, storedNote.id) : null;
  const editorContent =
    storedNote != null
      ? storedNoteContent != null &&
        (!isDashboardNoteEmpty(storedNoteContent) || isDashboardNoteEmpty(storedNote.bodyHtml))
        ? storedNoteContent
        : storedNote.bodyHtml
      : EMPTY_DOCUMENT_BODY_HTML;
  if (storedNote != null && storedNote.bodyHtml !== editorContent) {
    nextDocuments = nextDocuments.map((document) =>
      document.id === storedNote.id
        ? updateQuickNoteDocument(document, { bodyHtml: editorContent })
        : document,
    );
    shouldPersistInitialCleanup = true;
  }
  const activeNoteDocumentId = storedNote?.id ?? null;
  return {
    documents: nextDocuments,
    activeNoteDocumentId,
    editorContent,
    layout: payload.layout ?? null,
    shouldPersistInitialCleanup: shouldPersistQuickNoteInitialCleanup(
      shouldPersistInitialCleanup,
      activeNoteDocumentId,
      editorContent,
    ),
  };
}

function writeStoredQuickNoteDocumentId(workspaceId: string, documentId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(quickNoteActiveIdStorageKey(workspaceId), documentId);
  } catch {
    // Ignore local storage write failures; the saved document tag is the durable fallback.
  }
}

function removeStoredQuickNoteDocumentId(workspaceId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(quickNoteActiveIdStorageKey(workspaceId));
  } catch {
    // Ignore cleanup failures.
  }
}

function writeStoredQuickNoteDocumentContent(workspaceId: string, documentId: string, bodyHtml: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(quickNoteContentStorageKey(workspaceId, documentId), bodyHtml);
  } catch {
    // Ignore local storage write failures; the action save remains the durable store.
  }
}

function removeStoredQuickNoteDocumentContent(workspaceId: string, documentId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(quickNoteContentStorageKey(workspaceId, documentId));
  } catch {
    // Ignore cleanup failures.
  }
}

function formatQuickNoteTitle(date: Date): string {
  return `Quick note - ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date)}`;
}

function createQuickNoteDocument(bodyHtml: string): WorkspaceDocument {
  const createdAt = nowIso();
  return {
    id: crypto.randomUUID(),
    title: "Quick note",
    bodyHtml,
    tags: [QUICK_NOTE_DOCUMENT_TAG],
    todos: [],
    embeds: [],
    comments: [],
    archivedAt: null,
    time: createdAt,
    updatedAt: createdAt,
    currentRevisionId: null,
    currentRevisionCreatedAt: null,
  };
}

function updateQuickNoteDocument(
  document: WorkspaceDocument,
  patch: Partial<Pick<WorkspaceDocument, "title" | "bodyHtml" | "tags" | "time">>,
): WorkspaceDocument {
  return {
    ...document,
    ...patch,
    updatedAt: nowIso(),
  };
}

function DashboardQuickNoteEditor({
  content,
  readOnly,
  autoFocus,
  canFileNote,
  onChange,
  onFileNote,
  onFocus,
}: {
  content: string;
  readOnly: boolean;
  autoFocus: boolean;
  canFileNote: boolean;
  onChange: (nextHtml: string) => void;
  onFileNote: () => void;
  onFocus: () => void;
}) {
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const didAutoFocusRef = useRef(false);
  const lastPublishedContentRef = useRef(content);
  const [slashCommandState, setSlashCommandState] = useState<QuickNoteSlashCommandState | null>(null);
  const [entityMentionState, setEntityMentionState] = useState<QuickNoteEntityMentionState | null>(null);
  const [selectedSlashCommandIndex, setSelectedSlashCommandIndex] = useState(0);
  const [dismissedSlashCommandKey, setDismissedSlashCommandKey] = useState<string | null>(null);
  const [entityMentionEntities, setEntityMentionEntities] = useState<WorkspaceEntityReference[]>([]);
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(entityMentionState?.match.query ?? null);
  const { commands: slashCommands } = useWorkspaceSlashCommands({ enabled: !readOnly, includeSearch: true });
  const slashCommandHighlight = useWorkspaceSlashCommandHighlight(slashCommands);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  const visibleSlashCommands = useMemo(
    () => filterWorkspaceSlashCommands(slashCommands, slashCommandState?.match ?? null, 8),
    [slashCommandState?.match, slashCommands],
  );
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor({
    extensions: [
      ProseMirrorStarterKit,
      markdownHighlight,
      WorkspaceEntityReferenceMark,
      entityReferenceHighlight.extension,
      slashCommandHighlight.extension,
    ],
    content,
    editable: !readOnly,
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
    id: "workspace.dashboard.quick-note",
    label: "quick note",
    editor,
    readOnly,
    priority: 130,
  });

  const refreshSlashCommandMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || readOnly) {
      setSlashCommandState(null);
      return;
    }
    const match = readWorkspaceSlashCommandMatchFromState(editor.state);
    if (!match) {
      setDismissedSlashCommandKey(null);
      setSlashCommandState(null);
      return;
    }
    const matchKey = workspaceSlashCommandMatchKey(match);
    if (matchKey === dismissedSlashCommandKey) {
      setSlashCommandState(null);
      return;
    }
    if (dismissedSlashCommandKey != null) {
      setDismissedSlashCommandKey(null);
    }
    if (filterWorkspaceSlashCommands(slashCommands, match, 8).length === 0) {
      setSlashCommandState(null);
      return;
    }
    const position = getWorkspaceEditorCursorOverlayPosition(editor, editorFrameRef.current, slashMenuRef.current);
    if (!position) {
      setSlashCommandState(null);
      return;
    }
    setSlashCommandState({ match, position });
  }, [dismissedSlashCommandKey, editor, readOnly, slashCommands]);

  const refreshEntityMentionMenu = useCallback(() => {
    if (!editor || !editorFrameRef.current || readOnly) {
      setEntityMentionState(null);
      return;
    }
    const match = readWorkspaceEntityMentionMatch(editor);
    if (!match) {
      setEntityMentionState(null);
      return;
    }
    const position = getWorkspaceEditorCursorOverlayPosition(editor, editorFrameRef.current, entityMenuRef.current);
    if (!position) {
      setEntityMentionState(null);
      return;
    }
    setEntityMentionState({ match, position });
  }, [editor, readOnly]);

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

  const dismissSlashCommandMenu = useCallback(() => {
    if (!slashCommandState) {
      return;
    }
    setDismissedSlashCommandKey(workspaceSlashCommandMatchKey(slashCommandState.match));
    setSlashCommandState(null);
  }, [slashCommandState]);

  useDismissWorkspaceSlashCommandMenu({
    open: slashCommandState != null,
    menuRef: slashMenuRef,
    onDismiss: dismissSlashCommandMenu,
  });

  const selectSlashCommand = useCallback(
    (command: WorkspaceSlashCommandEntry) => {
      if (!editor || slashCommandState?.match.from == null || slashCommandState.match.to == null) {
        return;
      }
      const completed = completeWorkspaceSlashCommandInEditor({
        editor,
        match: slashCommandState.match,
        command,
      });
      if (!completed) {
        return;
      }
      setDismissedSlashCommandKey(
        completedWorkspaceSlashCommandMatchKey({
          from: completed.from,
          command,
        }),
      );
      setSlashCommandState(null);
      setSelectedSlashCommandIndex(0);
    },
    [editor, slashCommandState],
  );

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    slashCommandHighlight.refresh(editor);
    entityReferenceHighlight.refresh(editor);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(refreshSlashCommandMenu);
    }
  }, [
    editor,
    entityReferenceHighlight,
    refreshSlashCommandMenu,
    slashCommandHighlight,
    slashCommands,
  ]);

  useEffect(() => {
    setSelectedSlashCommandIndex(0);
  }, [slashCommandState?.match.query]);

  useEffect(() => {
    if (!editor || !autoFocus || readOnly || didAutoFocusRef.current || typeof window === "undefined") {
      return;
    }
    let userInteracted = false;
    const markUserInteracted = () => {
      userInteracted = true;
    };
    const focusIfSafe = (force = false) => {
      if (didAutoFocusRef.current || (force && userInteracted)) {
        return;
      }
      const activeElement = document.activeElement;
      if (
        !force &&
        (
          activeElement == null ||
          activeElement !== document.body &&
          activeElement !== editor.view.dom &&
          !editorFrameRef.current?.contains(activeElement)
        )
      ) {
        return;
      }
      editor.commands.focus("end");
      if (editor.isFocused) {
        didAutoFocusRef.current = true;
      }
      onFocus();
    };
    document.addEventListener("pointerdown", markUserInteracted, true);
    document.addEventListener("keydown", markUserInteracted, true);
    const frame = window.requestAnimationFrame(() => focusIfSafe(false));
    const shortDelay = window.setTimeout(() => focusIfSafe(false), 120);
    const settledDelay = window.setTimeout(() => focusIfSafe(true), 360);
    return () => {
      document.removeEventListener("pointerdown", markUserInteracted, true);
      document.removeEventListener("keydown", markUserInteracted, true);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(shortDelay);
      window.clearTimeout(settledDelay);
    };
  }, [autoFocus, editor, onFocus, readOnly]);

  useEffect(() => {
    if (!editor || content === lastPublishedContentRef.current) {
      return;
    }
    lastPublishedContentRef.current = content;
    if (editor.getHTML() !== content) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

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
        if (
          (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) ||
          event.key === "Tab"
        ) {
          const selected =
            entityMentionEntities[entityMentionMenu.selectedIndex] ??
            entityMentionEntities[0];
          if (selected) {
            event.preventDefault();
            insertEntityReference(selected);
            return;
          }
        }
      }
      if (slashCommandState && visibleSlashCommands.length > 0) {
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
        if (
          (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) ||
          event.key === "Tab"
        ) {
          event.preventDefault();
          const selected =
            visibleSlashCommands[selectedSlashCommandIndex] ??
            visibleSlashCommands[0];
          if (selected) {
            selectSlashCommand(selected);
          }
          return;
        }
      }
      if (event.key === "Escape" && (slashCommandState != null || entityMentionState != null)) {
        event.preventDefault();
        setSlashCommandState(null);
        setEntityMentionState(null);
        return;
      }
      if (
        event.key.toLowerCase() === "s" &&
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey
      ) {
        event.preventDefault();
        if (canFileNote) {
          onFileNote();
        }
        return;
      }
      if (event.key === "Enter" && event.metaKey && canFileNote) {
        event.preventDefault();
        onFileNote();
      }
    };
    editorDom.addEventListener("keydown", onKeyDown, true);
    return () => {
      editorDom.removeEventListener("keydown", onKeyDown, true);
    };
  }, [
    editor,
    entityMentionEntities,
    entityMentionMenu,
    entityMentionState,
    insertEntityReference,
    canFileNote,
    onFileNote,
    selectSlashCommand,
    selectedSlashCommandIndex,
    slashCommandState,
    visibleSlashCommands,
  ]);

  return (
    <div ref={editorFrameRef} style={{ position: "relative" }}>
      {slashCommandState && visibleSlashCommands.length > 0 ? (
        <WorkspaceSlashCommandMenu
          position={slashCommandState.position}
          commands={visibleSlashCommands}
          selectedIndex={selectedSlashCommandIndex}
          menuRef={slashMenuRef}
          footerText="Enter inserts reference"
          onHover={setSelectedSlashCommandIndex}
          onSelect={selectSlashCommand}
        />
      ) : null}
      <WorkspaceEntityReferenceMenu
        query={entityMentionState?.match.query ?? ""}
        open={entityMentionState != null}
        selectedIndex={entityMentionMenu.selectedIndex}
        anchor={entityMentionState?.position ?? null}
        menuRef={entityMenuRef}
        onEntitiesChange={setEntityMentionEntities}
        onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
        onSelect={insertEntityReference}
      />
      <ProseMirrorMarkdownTokenStyles />
      <ProseMirrorEditorContent editor={editor} onFocus={onFocus} />
    </div>
  );
}

export function DashboardQuickNote({
  autoFocus = true,
  label = "Quick note",
  variant = "dashboard",
  onFiled,
}: {
  autoFocus?: boolean;
  label?: string;
  variant?: "dashboard" | "modal";
  onFiled?: () => void;
}) {
  const { isAuthReady, isAuthenticated, workspace } = useCenterSession();
  const { createToast } = useToast();
  const queryClient = useQueryClient();
  const workspaceStorageKey = workspace?.id?.trim() || "default";
  const documentsQueryKey = useActionQueryKey("center.workspace.documents.get", undefined);
  const documentsQueryRootKey = useActionQueryRootKey("center.workspace.documents.get");
  const documentsHistoryQueryRootKey = useActionQueryRootKey(
    "center.workspace.documents.history.get",
  );
  const cachedDocumentsPayload = useActionQueryCacheSnapshot<
    "center.workspace.documents.get",
    undefined,
    WorkspaceDocumentsPayload
  >("center.workspace.documents.get", undefined);
  const initialQuickNoteState = useMemo(
    () => readDashboardQuickNoteInitialState(cachedDocumentsPayload, workspaceStorageKey),
    [cachedDocumentsPayload, workspaceStorageKey],
  );
  const documentsQuery = useActionQuery<"center.workspace.documents.get", undefined, WorkspaceDocumentsPayload>(
    "center.workspace.documents.get",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );
  const [documents, setDocuments] = useState<WorkspaceDocument[]>(
    () => initialQuickNoteState?.documents ?? [],
  );
  const [activeNoteDocumentId, setActiveNoteDocumentId] = useState<string | null>(
    () => initialQuickNoteState?.activeNoteDocumentId ?? null,
  );
  const [editorContent, setEditorContent] = useState(
    () => initialQuickNoteState?.editorContent ?? EMPTY_DOCUMENT_BODY_HTML,
  );
  const [persistUi, setPersistUi] = useState<"idle" | "saving" | "saved">("idle");
  const [isFilingNote, setIsFilingNote] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const documentsRef = useRef<WorkspaceDocument[]>(initialQuickNoteState?.documents ?? []);
  const activeNoteDocumentIdRef = useRef<string | null>(
    initialQuickNoteState?.activeNoteDocumentId ?? null,
  );
  const editorContentRef = useRef(initialQuickNoteState?.editorContent ?? EMPTY_DOCUMENT_BODY_HTML);
  const isFilingNoteRef = useRef(false);
  const layoutRef = useRef<unknown>(initialQuickNoteState?.layout ?? null);
  const initializedWorkspaceKeyRef = useRef<string | null>(
    initialQuickNoteState != null ? workspaceStorageKey : null,
  );
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPersistDocumentsRef = useRef<WorkspaceDocument[] | null>(null);
  const persistQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const persistSequenceRef = useRef(0);
  const shouldPersistInitialCleanupRef = useRef(
    initialQuickNoteState?.shouldPersistInitialCleanup ?? false,
  );

  const cacheDocumentsState = useCallback(
    (nextDocuments: WorkspaceDocument[], savedPayload?: WorkspaceDocumentsPayload) => {
      queryClient.setQueryData<WorkspaceDocumentsPayload>(documentsQueryKey, (current) => {
        const currentDocuments = normalizeDashboardDocuments(current?.documents);
        const nextDocumentIds = new Set(nextDocuments.map((document) => document.id));
        const currentDocumentsForMerge = currentDocuments.filter(
          (document) => !isQuickNoteLikeDocument(document) || nextDocumentIds.has(document.id),
        );
        const mergedDocuments = mergeDashboardDocumentsPreservingMissing(
          nextDocuments,
          currentDocumentsForMerge,
        );
        return {
          exists: current?.exists ?? true,
          documents: savedPayload?.documents ?? mergedDocuments,
          layout: savedPayload?.layout ?? layoutRef.current ?? current?.layout ?? null,
          updatedAt: savedPayload?.updatedAt ?? current?.updatedAt ?? null,
        };
      });
    },
    [documentsQueryKey, queryClient],
  );

  const refreshWorkspaceDocumentsQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: documentsQueryRootKey });
    void queryClient.invalidateQueries({ queryKey: documentsHistoryQueryRootKey });
    void queryClient.refetchQueries({ queryKey: documentsQueryRootKey, type: "active" });
    void queryClient.refetchQueries({ queryKey: documentsHistoryQueryRootKey, type: "active" });
  }, [documentsHistoryQueryRootKey, documentsQueryRootKey, queryClient]);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  useEffect(() => {
    activeNoteDocumentIdRef.current = activeNoteDocumentId;
  }, [activeNoteDocumentId]);

  useEffect(() => {
    editorContentRef.current = editorContent;
  }, [editorContent]);

  useEffect(() => {
    layoutRef.current = documentsQuery.data?.layout ?? null;
  }, [documentsQuery.data?.layout]);

  useEffect(() => {
    if (!isWorkspaceKeyNotUnlockedError(documentsQuery.error)) {
      return;
    }
    const nextDocuments: WorkspaceDocument[] = [];
    setDocuments(nextDocuments);
    documentsRef.current = nextDocuments;
    setActiveNoteDocumentId(null);
    activeNoteDocumentIdRef.current = null;
    setEditorContent(EMPTY_DOCUMENT_BODY_HTML);
    editorContentRef.current = EMPTY_DOCUMENT_BODY_HTML;
    layoutRef.current = null;
    initializedWorkspaceKeyRef.current = null;
    pendingPersistDocumentsRef.current = null;
    setErrorMessage(null);
  }, [documentsQuery.error]);

  useEffect(() => {
    if (
      documentsQuery.status !== "success" ||
      initializedWorkspaceKeyRef.current === workspaceStorageKey
    ) {
      return;
    }
    initializedWorkspaceKeyRef.current = workspaceStorageKey;
    const normalized = normalizeQuickNoteDocuments(normalizeDashboardDocuments(documentsQuery.data.documents));
    let nextDocuments = normalized.documents;
    let shouldPersistInitialCleanup = normalized.changed;
    const storedNoteId = readStoredQuickNoteDocumentId(workspaceStorageKey);
    const storedNote =
      storedNoteId != null
        ? nextDocuments.find((document) => document.id === storedNoteId && isQuickNoteDocument(document)) ?? null
        : null;
    const storedNoteContent =
      storedNote != null ? readStoredQuickNoteDocumentContent(workspaceStorageKey, storedNote.id) : null;
    const nextEditorContent =
      storedNote != null
        ? storedNoteContent != null &&
          (!isDashboardNoteEmpty(storedNoteContent) || isDashboardNoteEmpty(storedNote.bodyHtml))
          ? storedNoteContent
          : storedNote.bodyHtml
        : EMPTY_DOCUMENT_BODY_HTML;
    if (storedNote != null && storedNote.bodyHtml !== nextEditorContent) {
      nextDocuments = nextDocuments.map((document) =>
        document.id === storedNote.id
          ? updateQuickNoteDocument(document, { bodyHtml: nextEditorContent })
          : document,
      );
      shouldPersistInitialCleanup = true;
      cacheDocumentsState(nextDocuments);
    }
    setDocuments(nextDocuments);
    documentsRef.current = nextDocuments;
    const nextActiveNoteId = storedNote?.id ?? null;
    setActiveNoteDocumentId(nextActiveNoteId);
    activeNoteDocumentIdRef.current = nextActiveNoteId;
    setEditorContent(nextEditorContent);
    editorContentRef.current = nextEditorContent;
    if (nextActiveNoteId != null) {
      writeStoredQuickNoteDocumentId(workspaceStorageKey, nextActiveNoteId);
    } else {
      removeStoredQuickNoteDocumentId(workspaceStorageKey);
    }
    shouldPersistInitialCleanupRef.current = shouldPersistQuickNoteInitialCleanup(
      shouldPersistInitialCleanup,
      nextActiveNoteId,
      nextEditorContent,
    );
    setErrorMessage(null);
  }, [cacheDocumentsState, documentsQuery.data, documentsQuery.status, workspaceStorageKey]);

  useEffect(() => {
    if (activeNoteDocumentId == null || !isDashboardNoteEmpty(editorContent)) {
      return;
    }
    const storedNoteContent = readStoredQuickNoteDocumentContent(workspaceStorageKey, activeNoteDocumentId);
    if (storedNoteContent == null || isDashboardNoteEmpty(storedNoteContent)) {
      return;
    }
    const nextDocuments = documentsRef.current.map((document) =>
      document.id === activeNoteDocumentId
        ? updateQuickNoteDocument(document, { bodyHtml: storedNoteContent })
        : document,
    );
    setDocuments(nextDocuments);
    documentsRef.current = nextDocuments;
    setEditorContent(storedNoteContent);
    editorContentRef.current = storedNoteContent;
    cacheDocumentsState(nextDocuments);
  }, [activeNoteDocumentId, cacheDocumentsState, editorContent, workspaceStorageKey]);

  useEffect(() => {
    const flushPendingPersist = () => {
      const pendingDocuments = pendingPersistDocumentsRef.current;
      if (!pendingDocuments) {
        return;
      }
      pendingPersistDocumentsRef.current = null;
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", flushPendingPersist);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("pagehide", flushPendingPersist);
      }
      flushPendingPersist();
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
      if (savedHideTimerRef.current) {
        clearTimeout(savedHideTimerRef.current);
      }
    };
  }, []);

  const showFiledToast = useCallback(() => {
    createToast("success", QUICK_NOTE_SAVED_TOAST_MESSAGE);
  }, [createToast]);

  const persistDocuments = useCallback((
    nextDocuments: WorkspaceDocument[],
    immediate = false,
    onSaved?: (savedPayload: WorkspaceDocumentsPayload | null) => void,
    onFailed?: () => void,
  ) => {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    if (savedHideTimerRef.current) {
      clearTimeout(savedHideTimerRef.current);
      savedHideTimerRef.current = null;
    }
    setPersistUi("saving");
    setErrorMessage(null);
    const normalized = normalizeQuickNoteDocuments(nextDocuments);
    const documentsForSave = normalized.documents;
    pendingPersistDocumentsRef.current = documentsForSave;
    const sequence = ++persistSequenceRef.current;
    const write = () => {
      persistTimerRef.current = null;
      if (pendingPersistDocumentsRef.current === documentsForSave) {
        pendingPersistDocumentsRef.current = null;
      }
      const queuedPersist = persistQueueRef.current.then(async () => {
        const latestPayload = await runAction<
          "center.workspace.documents.get",
          undefined,
          WorkspaceDocumentsPayload
        >({
          action: "center.workspace.documents.get",
        });
        const latestDocuments = normalizeDashboardDocuments(latestPayload.documents);
        const latestNormalized = normalizeQuickNoteDocuments(latestDocuments).documents;
        const nextDocumentIds = new Set(documentsForSave.map((document) => document.id));
        const latestDocumentsForMerge = latestNormalized.filter(
          (document) => !isQuickNoteLikeDocument(document) || nextDocumentIds.has(document.id),
        );
        const documentsToPersist = normalizeQuickNoteDocuments(
          mergeDashboardDocumentsPreservingMissing(
            documentsForSave,
            latestDocumentsForMerge,
          ),
        ).documents;
        return await runAction<
          "center.workspace.documents.put",
          { documents: WorkspaceDocument[]; layout: unknown },
          WorkspaceDocumentsPayload
        >({
          action: "center.workspace.documents.put",
          opts: {
            documents: documentsToPersist,
            layout: latestPayload.layout ?? layoutRef.current ?? null,
          },
        });
      });
      persistQueueRef.current = queuedPersist.catch(() => {});
      void queuedPersist.then(
        (savedPayload) => {
          if (sequence !== persistSequenceRef.current) {
            return;
          }
          cacheDocumentsState(documentsForSave, savedPayload);
          refreshWorkspaceDocumentsQueries();
          setPersistUi("saved");
          savedHideTimerRef.current = setTimeout(() => {
            savedHideTimerRef.current = null;
            setPersistUi("idle");
          }, QUICK_NOTE_SAVED_VISIBLE_MS);
          onSaved?.(savedPayload);
        },
        (error) => {
          if (sequence !== persistSequenceRef.current) {
            return;
          }
          setPersistUi("idle");
          setErrorMessage(
            error instanceof Error && error.message.trim() !== ""
              ? error.message
              : "Unable to save quick note.",
          );
          onFailed?.();
        },
      );
    };
    if (immediate) {
      write();
      return;
    }
    persistTimerRef.current = setTimeout(write, QUICK_NOTE_SAVE_DEBOUNCE_MS);
  }, [cacheDocumentsState, refreshWorkspaceDocumentsQueries]);

  useEffect(() => {
    if (!shouldPersistInitialCleanupRef.current || documentsQuery.status !== "success") {
      return;
    }
    shouldPersistInitialCleanupRef.current = false;
    persistDocuments(documentsRef.current, true);
  }, [documentsQuery.status, persistDocuments]);

  const handleContentChange = useCallback(
    (nextHtml: string) => {
      setEditorContent(nextHtml);
      editorContentRef.current = nextHtml;
      if (initializedWorkspaceKeyRef.current !== workspaceStorageKey || documentsQuery.status !== "success") {
        return;
      }
      const currentDocuments = documentsRef.current;
      const currentNoteDocumentId = activeNoteDocumentIdRef.current;
      if (currentNoteDocumentId == null) {
        if (isDashboardNoteEmpty(nextHtml)) {
          return;
        }
        const nextNote = createQuickNoteDocument(nextHtml);
        const nextDocuments = [nextNote, ...currentDocuments];
        setActiveNoteDocumentId(nextNote.id);
        activeNoteDocumentIdRef.current = nextNote.id;
        writeStoredQuickNoteDocumentId(workspaceStorageKey, nextNote.id);
        writeStoredQuickNoteDocumentContent(workspaceStorageKey, nextNote.id, nextHtml);
        setDocuments(nextDocuments);
        documentsRef.current = nextDocuments;
        cacheDocumentsState(nextDocuments);
        persistDocuments(nextDocuments);
        return;
      }
      if (isDashboardNoteEmpty(nextHtml)) {
        const previousDocuments = currentDocuments;
        const previousEditorContent =
          currentDocuments.find((document) => document.id === currentNoteDocumentId)?.bodyHtml ??
          editorContentRef.current;
        const nextDocuments = currentDocuments.filter((document) => document.id !== currentNoteDocumentId);
        setActiveNoteDocumentId(null);
        activeNoteDocumentIdRef.current = null;
        removeStoredQuickNoteDocumentId(workspaceStorageKey);
        removeStoredQuickNoteDocumentContent(workspaceStorageKey, currentNoteDocumentId);
        setDocuments(nextDocuments);
        documentsRef.current = nextDocuments;
        cacheDocumentsState(nextDocuments);
        persistDocuments(nextDocuments, false, undefined, () => {
          setDocuments(previousDocuments);
          documentsRef.current = previousDocuments;
          setActiveNoteDocumentId(currentNoteDocumentId);
          activeNoteDocumentIdRef.current = currentNoteDocumentId;
          setEditorContent(previousEditorContent);
          editorContentRef.current = previousEditorContent;
          writeStoredQuickNoteDocumentId(workspaceStorageKey, currentNoteDocumentId);
          writeStoredQuickNoteDocumentContent(workspaceStorageKey, currentNoteDocumentId, previousEditorContent);
          cacheDocumentsState(previousDocuments);
        });
        return;
      }
      const nextDocuments = currentDocuments.map((document) =>
        document.id === currentNoteDocumentId
          ? updateQuickNoteDocument(document, { bodyHtml: nextHtml })
          : document,
      );
      writeStoredQuickNoteDocumentContent(workspaceStorageKey, currentNoteDocumentId, nextHtml);
      setDocuments(nextDocuments);
      documentsRef.current = nextDocuments;
      cacheDocumentsState(nextDocuments);
      persistDocuments(nextDocuments);
    },
    [cacheDocumentsState, documentsQuery.status, persistDocuments, workspaceStorageKey],
  );

  const fileCurrentNote = useCallback(() => {
    if (isFilingNoteRef.current) {
      return;
    }
    const currentNoteDocumentId = activeNoteDocumentIdRef.current;
    const currentEditorContent = editorContentRef.current;
    if (currentNoteDocumentId == null || isDashboardNoteEmpty(currentEditorContent)) {
      return;
    }
    const previousDocuments = documentsRef.current;
    const filedAt = new Date();
    const filedAtIso = filedAt.toISOString();
    const nextDocuments = previousDocuments.map((document) => {
      if (document.id !== currentNoteDocumentId) {
        return document;
      }
      return updateQuickNoteDocument(document, {
        title: formatQuickNoteTitle(filedAt),
        bodyHtml: currentEditorContent,
        tags: normalizeQuickNoteTags(document.tags),
        time: filedAtIso,
      });
    });
    isFilingNoteRef.current = true;
    setIsFilingNote(true);
    setDocuments(nextDocuments);
    documentsRef.current = nextDocuments;
    cacheDocumentsState(nextDocuments);
    persistDocuments(nextDocuments, true, () => {
      setIsFilingNote(false);
      isFilingNoteRef.current = false;
      setActiveNoteDocumentId(null);
      activeNoteDocumentIdRef.current = null;
      removeStoredQuickNoteDocumentId(workspaceStorageKey);
      removeStoredQuickNoteDocumentContent(workspaceStorageKey, currentNoteDocumentId);
      setEditorContent(EMPTY_DOCUMENT_BODY_HTML);
      editorContentRef.current = EMPTY_DOCUMENT_BODY_HTML;
      showFiledToast();
      onFiled?.();
    }, () => {
      setIsFilingNote(false);
      isFilingNoteRef.current = false;
      setDocuments(previousDocuments);
      documentsRef.current = previousDocuments;
      setActiveNoteDocumentId(currentNoteDocumentId);
      activeNoteDocumentIdRef.current = currentNoteDocumentId;
      setEditorContent(currentEditorContent);
      editorContentRef.current = currentEditorContent;
      writeStoredQuickNoteDocumentId(workspaceStorageKey, currentNoteDocumentId);
      writeStoredQuickNoteDocumentContent(workspaceStorageKey, currentNoteDocumentId, currentEditorContent);
      cacheDocumentsState(previousDocuments);
    });
  }, [cacheDocumentsState, onFiled, persistDocuments, showFiledToast, workspaceStorageKey]);

  const documentsReady = documentsQuery.status === "success";
  const queryErrorMessage =
    documentsQuery.error instanceof Error ? documentsQuery.error.message : null;
  const editorUnavailable = !isAuthReady || !isAuthenticated || !documentsReady;
  const editorDisabled = editorUnavailable;
  const canFileNote = activeNoteDocumentId != null && !isDashboardNoteEmpty(editorContent) && !isFilingNote;
  const persistLabel =
    errorMessage ??
    queryErrorMessage ??
    (editorUnavailable
      ? "Loading"
      : persistUi === "saving"
        ? "Saving"
        : persistUi === "saved"
          ? "Saved"
          : null);

  return (
    <section
      style={variant === "modal" ? quickNoteModalShellStyle : quickNoteShellStyle}
      aria-label={label}
    >
      <WorkspaceDocumentsEditorStyles />
      <style>{`
        .center-dashboard-quick-note .ProseMirror {
          min-height: 10.5rem;
          font-size: 0.9rem;
          line-height: 1.55;
        }
        .center-dashboard-quick-note .center-workspace-documents-prosemirror p,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror blockquote,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror h1,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror h2,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror h3,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror ul,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror ol,
        .center-dashboard-quick-note .center-workspace-documents-prosemirror pre {
          margin-bottom: 0.55rem;
        }
      `}</style>
      <header style={quickNoteHeaderStyle}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", minWidth: 0 }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.9rem", fontWeight: 600 }}>{label}</strong>
          {persistLabel != null ? (
            <span
              style={{
                color: errorMessage ? "var(--workspace-accent-red)" : "var(--workspace-text-muted)",
                fontSize: "0.72rem",
                whiteSpace: "nowrap",
              }}
            >
              {persistLabel}
            </span>
          ) : null}
        </div>
        {variant === "modal" ? (
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            size="sm"
            icon={<FiArchive size={13} aria-hidden />}
            disabled={!canFileNote}
            onClick={fileCurrentNote}
            title="File quick note"
          >
            File
          </WorkspaceButton>
        ) : null}
      </header>
      <div
        className="center-dashboard-quick-note"
        style={variant === "modal" ? quickNoteModalEditorShellStyle : quickNoteEditorShellStyle}
        onMouseDown={() => {
          if (!editorDisabled) {
            setErrorMessage(null);
          }
        }}
      >
        {isDashboardNoteEmpty(editorContent) ? (
          <div style={quickNotePlaceholderStyle}>Type anything.</div>
        ) : null}
        <DashboardQuickNoteEditor
          content={editorContent}
          readOnly={editorDisabled}
          autoFocus={autoFocus && !editorDisabled}
          canFileNote={canFileNote}
          onChange={handleContentChange}
          onFileNote={fileCurrentNote}
          onFocus={() => setErrorMessage(null)}
        />
      </div>
    </section>
  );
}

export function CenterWorkspaceDashboard({
  onNavigateToWidget,
}: {
  onNavigateToWidget?: (pathname: string, search?: string) => void;
} = {}) {
  const { role, visualOverrides } = useCenterSession();
  const [friendDisplayMode] = useWorkspaceFriendDisplayMode();
  const widgetsFeatureEnabled = isAppFeatureEnabled("widgets");
  const showQuickNoteOnly =
    !widgetsFeatureEnabled ||
    friendDisplayMode === "human" ||
    (role === "user" && visualOverrides.effectiveAppEnv === "production");
  const listQuery = useActionQuery<"center.workspace.widgets.list", undefined, WidgetLibraryPayload>(
    "center.workspace.widgets.list",
    undefined,
    { enabled: widgetsFeatureEnabled && !showQuickNoteOnly },
  );
  const dashboards = useMemo(() => normalizeDashboards(listQuery.data?.dashboards), [listQuery.data?.dashboards]);
  const views = useMemo(() => normalizeViews(listQuery.data?.views), [listQuery.data?.views]);
  const cacheEntries = useMemo(
    () => normalizeCacheEntries(listQuery.data?.cacheEntries),
    [listQuery.data?.cacheEntries],
  );
  const templates = useMemo(() => normalizeWidgetTemplates(listQuery.data?.templates), [listQuery.data?.templates]);

  const openWidgetTemplate = useCallback(
    (templateId: string) => {
      onNavigateToWidget?.(
        buildWorkspaceWidgetsPath(),
        `?${WORKSPACE_WIDGETS_TEMPLATE_SEARCH_PARAM}=${encodeURIComponent(templateId)}`,
      );
    },
    [onNavigateToWidget],
  );
  const occupiedDashboardSlots = useMemo(() => {
    const rows: { slotIndex: number; view: WidgetView }[] = [];
    for (const view of views) {
      if (view.status === "archived") {
        continue;
      }
      const slotIndex = parseDashboardWidgetSlotIndex(view.targetSurface);
      if (slotIndex === null) {
        continue;
      }
      rows.push({ slotIndex, view });
    }
    rows.sort((a, b) => a.slotIndex - b.slotIndex);
    return rows;
  }, [views]);
  const nextSlotIndex = useMemo(() => {
    if (occupiedDashboardSlots.length === 0) {
      return 0;
    }
    return Math.max(...occupiedDashboardSlots.map((row) => row.slotIndex)) + 1;
  }, [occupiedDashboardSlots]);
  const dashboard = dashboards.find((entry) => entry.id === DASHBOARD_ID) ?? null;
  const fallbackRange = useMemo(() => rangeFallback(), []);
  const [startIso, setStartIso] = useState(fallbackRange.startIso);
  const [endIso, setEndIso] = useState(fallbackRange.endIso);
  const [rangeInitialized, setRangeInitialized] = useState(false);
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const [deletingViewId, setDeletingViewId] = useState<string | null>(null);
  const [slotErrors, setSlotErrors] = useState<Record<number, string | null>>({});
  const [slotSessions, setSlotSessions] = useState<Record<number, WorkspaceAgentSession | null>>({});

  useEffect(() => {
    if (!dashboard || rangeInitialized) {
      return;
    }
    setStartIso(dashboard.startIso);
    setEndIso(dashboard.endIso);
    setRangeInitialized(true);
  }, [dashboard, rangeInitialized]);

  async function persistRange(nextStartIso: string, nextEndIso: string) {
    await runAction({
      action: "center.workspace.widgets.dashboard.upsert",
      opts: {
        dashboard: {
          id: DASHBOARD_ID,
          name: "home-dashboard",
          title: "Home dashboard",
          startIso: nextStartIso,
          endIso: nextEndIso,
        },
      },
    });
    void listQuery.refetch();
  }

  function buildSlotActionOpts(slotIndex: number, prompt?: string, size?: WidgetSize) {
    const targetSurface = contributionPath(slotIndex);
    return {
      dashboardId: DASHBOARD_ID,
      slotIndex,
      userQuery: prompt?.trim() || undefined,
      startIso,
      endIso,
      inputData: {
        contributionPath: targetSurface,
        dateRange: { startIso, endIso },
      },
      size,
      model: "openai/gpt-5.4-mini",
      force: true,
    };
  }

  async function loadSlotContract(slotIndex: number, prompt?: string, size?: WidgetSize): Promise<SlotContractResult> {
    return (await runAction({
      action: "center.workspace.widgets.dashboardSlot.contract",
      opts: buildSlotActionOpts(slotIndex, prompt, size),
    })) as SlotContractResult;
  }

  async function runSlot(slotIndex: number, prompt?: string, size?: WidgetSize) {
    setPendingSlot(slotIndex);
    setSlotErrors((current) => ({ ...current, [slotIndex]: null }));
    setSlotSessions((current) => ({ ...current, [slotIndex]: null }));
    try {
      const result = (await runAction({
        action: "center.workspace.widgets.dashboardSlot.generate",
        opts: buildSlotActionOpts(slotIndex, prompt, size),
      })) as SlotRunResult;
      setSlotErrors((current) => ({ ...current, [slotIndex]: result.error ?? null }));
      setSlotSessions((current) => ({
        ...current,
        [slotIndex]: normalizeAgentSession(result.chat),
      }));
      void listQuery.refetch();
    } catch (error) {
      setSlotErrors((current) => ({
        ...current,
        [slotIndex]: error instanceof Error ? error.message : "Unable to generate stat.",
      }));
    } finally {
      setPendingSlot(null);
    }
  }

  const archiveDashboardWidget = useCallback(
    async (view: WidgetView, slotIndex: number) => {
      if (!window.confirm(`Remove "${view.title}" from the dashboard?`)) {
        return;
      }
      setDeletingViewId(view.id);
      setSlotErrors((current) => ({ ...current, [slotIndex]: null }));
      try {
        await runAction({
          action: "center.workspace.widgets.views.upsert",
          opts: {
            view: {
              id: view.id,
              name: view.name?.trim() || defaultDashboardSlotViewName(slotIndex),
              title: view.title,
              targetSurface: view.targetSurface,
              componentName: view.componentName,
              userQuery: view.userQuery,
              status: "archived",
              size: normalizeWidgetSize(view.size),
              ...(view.model?.trim() ? { model: view.model.trim() } : {}),
            },
          },
        });
        void listQuery.refetch();
      } catch (error) {
        setSlotErrors((current) => ({
          ...current,
          [slotIndex]: error instanceof Error ? error.message : "Unable to remove stat.",
        }));
      } finally {
        setDeletingViewId(null);
      }
    },
    [listQuery],
  );

  if (showQuickNoteOnly) {
    return (
      <section style={humanShellStyle} aria-label="Quick note">
        <div style={humanQuickNoteStyle}>
          <DashboardQuickNote />
        </div>
      </section>
    );
  }

  if (listQuery.isPending) {
    return <p style={mutedStyle}>Loading dashboard.</p>;
  }

  if (listQuery.isError) {
    return (
      <WorkspaceErrorToast
        actionName="workspace.dashboard"
        message={listQuery.error instanceof Error ? listQuery.error.message : "Unable to load dashboard."}
      />
    );
  }

  return (
    <section style={shellStyle} aria-label="Dashboard stats">
      <DashboardQuickNote />
      <header style={headerStyle}>
        <div style={{ display: "grid", gap: "0.25rem" }}>
          <h2 style={{ margin: 0, color: "var(--workspace-text)", fontSize: "1.05rem" }}>
            Dashboard
          </h2>
          <p style={mutedStyle}>Choose a range, then refresh each stat when you want fresh data.</p>
        </div>
        <WorkspaceTimeRangePopover
          startIso={startIso}
          endIso={endIso}
          ariaLabel="Dashboard date range"
          onRangeChange={async (next) => {
            setStartIso(next.startIso);
            setEndIso(next.endIso);
            await persistRange(next.startIso, next.endIso);
          }}
        />
      </header>

      <div style={gridStyle}>
        {occupiedDashboardSlots.map(({ slotIndex, view }) => {
          const targetSurface = contributionPath(slotIndex);
          const entry = findRangeEntry(cacheEntries, view, targetSurface, startIso, endIso);
          return (
            <DashboardSlot
              key={targetSurface}
              slotIndex={slotIndex}
              view={view}
              entry={entry}
              running={pendingSlot === slotIndex}
              error={slotErrors[slotIndex] ?? null}
              session={slotSessions[slotIndex] ?? null}
              templates={templates}
              onOpenWidgetTemplate={onNavigateToWidget ? openWidgetTemplate : undefined}
              onNavigateWithinWorkspace={onNavigateToWidget}
              onGenerate={runSlot}
              onRefresh={(index) => runSlot(index)}
              onPreviewContract={loadSlotContract}
              onDelete={() => void archiveDashboardWidget(view, slotIndex)}
              deleting={deletingViewId === view.id}
            />
          );
        })}
        <AddWidgetSlot
          key={`add-${nextSlotIndex}`}
          slotIndex={nextSlotIndex}
          running={pendingSlot === nextSlotIndex}
          error={slotErrors[nextSlotIndex] ?? null}
          session={slotSessions[nextSlotIndex] ?? null}
          onGenerate={runSlot}
          onPreviewContract={loadSlotContract}
        />
      </div>
    </section>
  );
}
