import { UserButton } from "@clerk/clerk-react";
import { SimpleTooltip } from "@center/view-reactor/tooltip/components/Tooltip";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FocusEvent,
  type ReactNode,
} from "react";
import {
  FiCalendar,
  FiDatabase,
  FiDroplet,
  FiFileText,
  FiFolder,
  FiGrid,
  FiHelpCircle,
  FiHome,
  FiImage,
  FiLock,
  FiMenu,
  FiMessageCircle,
  FiPackage,
  FiPenTool,
  FiPieChart,
  FiRotateCcw,
  FiRotateCw,
  FiSettings,
  FiShield,
  FiUnlock,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { LuInfo } from "react-icons/lu";

import { WorkspaceButton } from "@/core/components/Button.js";

import { DevComponent } from "./DevComponent.js";
import { WorkspaceAvatar } from "./WorkspaceAvatar.js";
import { WorkspaceUserAvatarEntityBoundary } from "./WorkspaceUserAvatarEntityBoundary.js";
import {
  WorkspaceInspectorSplit,
  type WorkspaceDockedColumnView,
} from "./WorkspaceInspectorSplit.js";
import { WORKSPACE_PAGE_SPLIT_TAB_HEIGHT_PX } from "./WorkspacePageSplit.js";
import type { WorkspaceEntityDragData } from "./WorkspaceEntityBoundary.js";
import type { WorkspaceEntityDropPreviewContent } from "./WorkspaceEntityDropPreview.js";
import { CenterWorkspaceSettingsDialog } from "./CenterWorkspaceSettingsDialog.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  CENTER_PROMISE_MODAL_ID,
  CenterPromiseOnboardingDialog,
} from "./CenterPromiseOnboardingDialog.js";
import { WorkspaceSetupFlowDialog, WORKSPACE_SETUP_FLOW_MODAL_ID } from "./WorkspaceSetupFlowDialog.js";
import { InspectorProvider } from "../visual-lab/inspector.js";
import { ToolToolbar, type ToolToolbarTool } from "../visual-lab/selection-ui.js";
import {
  WorkspaceVisibleEntitiesRegistrar,
  type WorkspaceVisibleEntity,
} from "./WorkspaceAssistantContext.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFriendsPath,
  buildWorkspaceHomePath,
  parseWorkspacePath,
  type WorkspaceRoute,
} from "./parseWorkspacePath.js";
import { CENTER_PRODUCT_DISPLAY_NAMES } from "@center/center";

import { buildCenterLegalPath } from "../legal/LegalDocuments.js";
import {
  shouldUseMinimalWorkspaceChrome,
  type WorkspaceChromeMode,
} from "./workspaceChromeMode.js";
import cgsProfileUrl from "../../site/assets/cgs-profile.jpg";
import { WorkspaceCollaborationLaunchButton } from "./WorkspaceCollaborationLaunchButton.js";
import { WorkspaceChromeErrorBoundary } from "./WorkspaceChromeErrorBoundary.js";
import { WorkspaceNavigationProvider } from "./WorkspaceNavigationContext.js";
import { WorkspaceScratchpadTray } from "./WorkspaceScratchpadTray.js";
import { WorkspaceUndoProvider, useWorkspaceUndo } from "./WorkspaceUndoContext.js";
import { useModal, useWorkspaceActiveModalId, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import {
  readCenterHmrLockEnabled,
  reloadCenterHmrPage,
  setCenterHmrLockEnabled,
  useCenterHmrBlockedUpdatesWaiting,
  useCenterHmrLockEnabled,
} from "./centerHmrLock.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { centerBrandTopBarChipStyleFromAvatarColor } from "./centerBrandPalette.js";
import {
  buildWorkspaceNavEntries,
  type WorkspaceNavKey,
  type WorkspaceNavTier,
} from "./workspaceNavigation.js";
import {
  clearWorkspacePageDragData,
  primeWorkspacePageDragData,
  readWorkspacePageDragData,
  writeWorkspacePageDragData,
  type WorkspacePageDragData,
} from "./workspacePageDragData.js";
import {
  workspaceChromeImportanceStyle,
  workspaceAppShellStyle,
  workspaceLayoutStyle,
  workspaceMainColumnBodyStyle,
  workspaceMainColumnStyle,
  workspaceNavDockStyle,
  workspaceNavIconStyle,
  workspaceNavIslandsStackStyle,
  workspaceScrollColumnStyle,
  workspaceSidebarNavScrollStyle,
  workspaceSidebarStyle,
  workspaceTopBarChipAvatarStyle,
  workspaceTopBarChipLabelStyle,
  workspaceTopBarChipLayoutStyle,
  workspaceTopBarControlMinHeight,
  workspaceTopBarProfileControlShellStyle,
  workspaceTopBarStyle,
} from "./workspaceChromeStyles.js";
import type { WorkspaceEncryptionGateState } from "./WorkspaceEncryptionSetupGate.js";

export type WorkspaceLayoutProps = {
  route: WorkspaceRoute;
  title: string;
  role: string | null;
  onNavigate: (pathname: string, search?: string) => void;
  pathname?: string;
  search?: string;
  workspaceControl?: ReactNode;
  workspaceControlAttention?: boolean;
  /** Per-page action buttons / stable controls rendered in the top bar. */
  headerActions?: ReactNode;
  /** Always-visible high-importance controls that should sit next to the account/profile button. */
  topBarAccountSlot?: ReactNode;
  /** Always-visible status controls that should stay near the central tool cluster. */
  topBarStatusSlot?: ReactNode;
  compactTopBar?: boolean;
  workspaceChromeMode?: WorkspaceChromeMode;
  workspaceEncryptionGate?: WorkspaceEncryptionGateState | null;
  onWorkspaceChromeModeChange?: (mode: WorkspaceChromeMode) => void;
  suppressSidebarNavigation?: boolean;
  hideTitle?: boolean;
  runtimeErrorMessage?: string | null;
  onDismissRuntimeError?: () => void;
  suppressUtilityBands?: boolean;
  /** When `"hidden"`, the main column does not scroll; page children use flex fill and scroll inside columns (e.g. list/detail splits). */
  mainScrollOverflow?: "auto" | "hidden";
  visibleEntities?: WorkspaceVisibleEntity[];
  splitPageViews?: readonly WorkspaceSplitPageView[];
  dockedColumnViews?: readonly WorkspaceDockedColumnView[];
  canDockEntity?: (detail: WorkspaceEntityDragData) => boolean;
  getDockEntityDropPreview?: (detail: WorkspaceEntityDragData) => WorkspaceEntityDropPreviewContent | null;
  onDockEntity?: (detail: WorkspaceEntityDragData) => void;
  onWorkspacePageDrop?: (page: WorkspacePageDragData) => void;
  onOpenRouteHelp?: () => void;
  children?: ReactNode;
};

function focusRemainsInside(event: FocusEvent<HTMLElement>): boolean {
  const relatedTarget = event.relatedTarget;
  return relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget);
}

function pointInsideElementRect(element: HTMLElement | null, clientX: number, clientY: number, padding = 2): boolean {
  if (!element || !Number.isFinite(clientX) || !Number.isFinite(clientY)) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return (
    clientX >= rect.left - padding &&
    clientX <= rect.right + padding &&
    clientY >= rect.top - padding &&
    clientY <= rect.bottom + padding
  );
}

function shouldShowWorkspaceScratchpadTray(route: WorkspaceRoute): boolean {
  switch (route.kind) {
    case "admin_home":
    case "admin_workspaces":
    case "admin_workspace":
    case "admin_users":
    case "admin_user":
    case "admin_invites":
    case "admin_jobs":
    case "impersonate":
    case "register":
      return false;
    default:
      return true;
  }
}

export type WorkspaceSplitPageView = {
  page: WorkspacePageDragData["page"];
  entityId?: string | null;
};

type WorkspaceMiddleToolbarActionsContextValue = {
  setActions: (actions: ReactNode | null) => void;
};

const WorkspaceMiddleToolbarActionsContext =
  createContext<WorkspaceMiddleToolbarActionsContextValue | null>(null);

const CENTER_LOGO_URL = "/brand/center-logo.png";

export function useWorkspaceMiddleToolbarActions(actions: ReactNode | null) {
  const context = useContext(WorkspaceMiddleToolbarActionsContext);

  useEffect(() => {
    if (!context) {
      return;
    }
    context.setActions(actions);
    return () => context.setActions(null);
  }, [actions, context]);
}

type WorkspaceToolToolbarToolsContextValue = {
  setTools: (tools: readonly ToolToolbarTool[] | null) => void;
};

const WorkspaceToolToolbarToolsContext =
  createContext<WorkspaceToolToolbarToolsContextValue | null>(null);

export function useWorkspaceToolToolbarTools(tools: readonly ToolToolbarTool[] | null) {
  const context = useContext(WorkspaceToolToolbarToolsContext);

  useEffect(() => {
    if (!context) {
      return;
    }
    context.setTools(tools);
    return () => context.setTools(null);
  }, [tools, context]);
}

type WorkspaceTopBarFiltersContextValue = {
  setFilters: (filters: ReactNode | null) => void;
};

const WorkspaceTopBarFiltersContext = createContext<WorkspaceTopBarFiltersContextValue | null>(null);

/** Registers filters/secondary controls in the main workspace header row (beside page actions when present). */
export function useWorkspaceTopBarFilters(filters: ReactNode | null) {
  const context = useContext(WorkspaceTopBarFiltersContext);

  useEffect(() => {
    if (!context) {
      return;
    }
    context.setFilters(filters);
    return () => context.setFilters(null);
  }, [filters, context]);
}

type WorkspaceColumnControlsRegistration = {
  ariaLabel: string;
  idPrefix?: string;
  items: readonly unknown[];
  onToggle: (id: string) => void;
};

export function useWorkspaceColumnControls(_controls: WorkspaceColumnControlsRegistration | null) {
  // Kept for the restored backup document editor surface. The current chrome owns the fixed
  // inspector control directly, so page-specific column controls are a no-op here.
}

export type WorkspaceHistoryToolbarButtonsProps = {
  canUndo?: boolean;
  canRedo?: boolean;
  disabled?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  undoLabel?: string;
  redoLabel?: string;
};

export function WorkspaceHistoryToolbarButtons({
  canUndo,
  canRedo,
  disabled = false,
  onUndo,
  onRedo,
  undoLabel,
  redoLabel,
}: WorkspaceHistoryToolbarButtonsProps) {
  const undoContext = useWorkspaceUndo();
  const resolvedCanUndo = canUndo ?? undoContext.canUndo;
  const resolvedCanRedo = canRedo ?? undoContext.canRedo;
  const resolvedOnUndo = onUndo ?? undoContext.undo;
  const resolvedOnRedo = onRedo ?? undoContext.redo;
  const resolvedUndoLabel = undoLabel ?? undoContext.undoLabel;
  const resolvedRedoLabel = redoLabel ?? undoContext.redoLabel;
  const baseClassName =
    "box-border flex h-[1.875rem] w-[1.875rem] shrink-0 items-center justify-center rounded-full border border-transparent text-[var(--workspace-text-muted)] transition-[background-color,color,box-shadow,filter,opacity] hover:border-[var(--workspace-border-strong)] hover:bg-[var(--workspace-panel-quiet)] hover:text-[var(--workspace-text-soft)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-transparent disabled:hover:bg-transparent disabled:hover:text-[var(--workspace-text-muted)]";

  return (
    <>
      <WorkspaceButton
        aria-label="Undo"
        appearance="custom"
        className={baseClassName}
        data-workspace-undo-control=""
        disabled={disabled || !resolvedCanUndo || !resolvedOnUndo}
        onClick={resolvedOnUndo}
        title={resolvedUndoLabel}
        type="button"
      >
        <FiRotateCcw size={16} />
      </WorkspaceButton>
      <WorkspaceButton
        aria-label="Redo"
        appearance="custom"
        className={baseClassName}
        data-workspace-undo-control=""
        disabled={disabled || !resolvedCanRedo || !resolvedOnRedo}
        onClick={resolvedOnRedo}
        title={resolvedRedoLabel}
        type="button"
      >
        <FiRotateCw size={16} />
      </WorkspaceButton>
    </>
  );
}

function workspacePageDragData(data: Omit<WorkspacePageDragData, "type" | "title">, title?: string): WorkspacePageDragData {
  return title ? { type: "page", ...data, title } : { type: "page", ...data };
}

function workspacePageDragDataFromPath(path: string, title?: string): WorkspacePageDragData | null {
  const url = new URL(path, typeof window === "undefined" ? "http://workspace.local" : window.location.href);
  const route = parseWorkspacePath(url.pathname);
  if (!route) {
    return null;
  }
  switch (route.kind) {
    case "documents":
      return workspacePageDragData({ page: "documents" }, title);
    case "document":
      return workspacePageDragData({ page: "documents", entityId: route.documentId }, title);
    case "chats":
      return workspacePageDragData({ page: "chats", entityId: route.sessionId ?? null }, title);
    case "friends":
      return workspacePageDragData({ page: "friends" }, title);
    case "timeline":
      return workspacePageDragData({ page: "timeline" }, title);
    case "canvas":
      return workspacePageDragData({ page: "canvas", entityId: route.canvasId ?? null }, title);
    case "assets":
      return workspacePageDragData({ page: "assets", entityId: route.assetId ?? null }, title);
    case "queries":
      return workspacePageDragData({ page: "queries", entityId: route.queryId ?? null }, title);
    case "widgets":
      return workspacePageDragData({ page: "widgets", entityId: route.templateId ?? null }, title);
    case "visual_lab":
      return workspacePageDragData({
        page: "visual_lab",
        entityId: route.spaceId ?? null,
        ...(route.topicId ? { params: { topicId: route.topicId } } : {}),
      }, title);
    case "files":
      return workspacePageDragData({
        page: "files",
        ...(route.folder ? { params: { folder: route.folder } } : {}),
      }, title);
    case "file":
      return workspacePageDragData({ page: "files", entityId: route.fileId }, title);
    case "preview":
      return workspacePageDragData({ page: "preview" }, title);
    default:
      return null;
  }
}

function isKeyboardEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    target.isContentEditable ||
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT"
  );
}

function isWorkspaceShortcutKey(event: KeyboardEvent, key: string, code: string): boolean {
  return event.key.toLowerCase() === key || event.code === code;
}

function isWorkspaceChatComposerTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest(".agent-chat__composer") ||
      target.closest(".center-workspace-chat-composer-prosemirror"),
  );
}

const CENTER_HMR_LOCK_WAITING_STYLE = `
@keyframes center-hmr-lock-waiting-glow {
  0%, 100% {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.1),
      0 8px 18px rgba(0, 0, 0, 0.24),
      0 0 0 rgba(255, 97, 136, 0);
  }
  50% {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      0 8px 18px rgba(0, 0, 0, 0.24),
      0 0 18px rgba(255, 97, 136, 0.28);
  }
}

.center-hmr-lock-waiting {
  color: var(--workspace-accent-red) !important;
  border-color: rgba(255, 97, 136, 0.58) !important;
  background:
    radial-gradient(circle at 42% 22%, rgba(255, 255, 255, 0.12), transparent 32%),
    linear-gradient(180deg, rgba(255, 97, 136, 0.2), rgba(46, 18, 28, 0.78)) !important;
  animation: center-hmr-lock-waiting-glow 2.1s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .center-hmr-lock-waiting {
    animation: none;
  }
}

.workspace-mobile-nav-button,
.workspace-mobile-nav-backdrop,
.workspace-mobile-nav-close {
  display: none;
}

.workspace-sidebar [data-workspace-nav-stack]::-webkit-scrollbar {
  display: none;
}

[data-workspace-chrome="audio"] .workspace-topbar {
  text-transform: none;
}

[data-workspace-palette="audio"] .workspace-column-view {
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--workspace-surface-elevated) 94%, transparent),
    color-mix(in srgb, var(--workspace-surface) 90%, var(--workspace-bg-wash))
  );
  border-color: var(--workspace-border-soft);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.05),
    0 18px 42px rgba(0, 0, 0, 0.32);
}

@media (max-width: 720px) {
  .workspace-layout {
    grid-template-columns: minmax(0, 1fr) !important;
  }

  .workspace-sidebar {
    position: fixed !important;
    inset: 0 auto 0 0 !important;
    width: min(17rem, 84vw) !important;
    height: 100dvh !important;
    padding: 4rem 0.65rem 0.75rem 0 !important;
    justify-content: flex-start !important;
    align-items: flex-start !important;
    background: linear-gradient(180deg, color-mix(in srgb, var(--workspace-surface) 98%, transparent), color-mix(in srgb, var(--workspace-bg-wash) 96%, transparent)) !important;
    border-right: 1px solid var(--workspace-border-strong) !important;
    box-shadow: 18px 0 44px rgba(0, 0, 0, 0.45) !important;
    transform: translateX(calc(-100% - 1rem));
    transition: transform 160ms ease;
    visibility: hidden;
    pointer-events: none;
    z-index: 80 !important;
  }

  .workspace-sidebar[data-mobile-open="true"] {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
  }

  .workspace-mobile-nav-backdrop {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgba(0, 0, 0, 0.42);
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
  }

  .workspace-mobile-nav-backdrop[data-mobile-open="true"] {
    display: block;
  }

  .workspace-mobile-nav-button {
    display: inline-flex !important;
    position: fixed !important;
    top: 0.32rem;
    left: 0.35rem;
    z-index: 65;
  }

  .workspace-mobile-nav-close {
    display: inline-flex !important;
    position: absolute;
    top: 0.85rem;
    right: 0.85rem;
  }

  .workspace-sidebar nav,
  .workspace-sidebar [data-workspace-nav-stack] {
    width: 100% !important;
  }

  .workspace-sidebar [data-workspace-nav-dock] {
    width: 100% !important;
    align-items: stretch !important;
    border-radius: 0 0.9rem 0.9rem 0 !important;
  }

  .workspace-sidebar [data-workspace-nav-label] {
    display: inline !important;
  }

  .workspace-sidebar [data-workspace-nav-icon] {
    width: 1.5rem !important;
    height: 1.5rem !important;
  }

  .workspace-sidebar [data-workspace-nav-button] {
    aspect-ratio: auto !important;
    justify-content: flex-start !important;
    gap: 0.65rem !important;
    min-height: 2.35rem !important;
    padding: 0 0.65rem !important;
  }

  .workspace-sidebar [data-workspace-scratchpad-tray] {
    display: none !important;
  }

  .workspace-topbar {
    position: relative !important;
    z-index: 1000 !important;
    min-height: 2.55rem !important;
    gap: 0.35rem !important;
    padding: 0.22rem 0.5rem 0.22rem 2.8rem !important;
    overflow: visible !important;
    border-bottom: 1px solid rgba(226, 232, 240, 0.06) !important;
    background: color-mix(in srgb, var(--workspace-bg-wash) 74%, transparent) !important;
    backdrop-filter: blur(14px) saturate(1.1) !important;
    -webkit-backdrop-filter: blur(14px) saturate(1.1) !important;
  }

  [data-workspace-chrome="audio"] .workspace-topbar {
    padding-left: var(--workspace-column-split-gap) !important;
    padding-right: var(--workspace-column-split-gap) !important;
  }

  .workspace-topbar-title {
    flex: 1 1 auto !important;
    min-width: 0 !important;
    min-height: 1.8rem !important;
  }

  .workspace-topbar h1 {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.92rem !important;
    line-height: 1.1 !important;
    min-height: 1.8rem !important;
  }

  .workspace-topbar-tools,
  .workspace-topbar-spacer,
  .workspace-topbar-filters,
  .workspace-topbar-route-action,
  .workspace-topbar-header-actions,
  .workspace-topbar-mobile-hidden {
    display: none !important;
  }

  .workspace-topbar-right-cluster {
    gap: 6px !important;
    min-width: 0 !important;
  }

  .workspace-topbar-right-cluster > span,
  .workspace-topbar-profile-lock-group {
    gap: 6px !important;
  }

  .workspace-scroll-column {
    gap: var(--workspace-column-content-y-gap) !important;
    padding: 0 var(--workspace-column-split-gap) var(--workspace-column-split-gap) !important;
  }

  [data-workspace-chrome="audio"] .workspace-scroll-column {
    padding-left: var(--workspace-column-split-gap) !important;
    padding-right: var(--workspace-column-split-gap) !important;
  }

  .workspace-column-view {
    border-radius: 0.55rem !important;
    border-color: rgba(226, 232, 240, 0.075) !important;
    background: color-mix(in srgb, var(--workspace-surface) 72%, transparent) !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }

  .workspace-column-split__gutter,
  .workspace-grid-column-rail {
    display: none !important;
  }

  .workspace-column-split__column-inner {
    inset: 0 !important;
  }
}
`;

function workspaceNavIcon(key: WorkspaceNavKey): ReactNode {
  switch (key) {
    case "home":
      return <FiHome size={16} />;
    case "friends":
      return <FiUsers size={16} />;
    case "documents":
      return <FiFileText size={16} />;
    case "chats":
      return <FiMessageCircle size={16} />;
    case "timeline":
      return <FiCalendar size={16} />;
    case "canvas":
      return <FiPenTool size={16} />;
    case "assets":
      return <FiImage size={16} />;
    case "queries":
      return <FiDatabase size={16} />;
    case "widgets":
      return <FiPackage size={16} />;
    case "visual_lab":
      return <FiPieChart size={16} />;
    case "files":
      return <FiFolder size={16} />;
    case "patchboard":
      return <FiMessageCircle size={16} />;
    case "passkey_prf_test":
      return <FiLock size={16} />;
    case "kitchen_sink":
      return <FiDroplet size={16} />;
    case "admin":
      return <FiShield size={16} />;
    case "admin_workspaces":
      return <FiGrid size={16} />;
    case "admin_users":
      return <FiUsers size={16} />;
    case "admin_jobs":
      return <FiSettings size={16} />;
  }
}

function workspacePageDragDataFromRoute(route: WorkspaceRoute, title: string): WorkspacePageDragData | null {
  switch (route.kind) {
    case "documents":
      return { type: "page", page: "documents", title };
    case "document":
      return { type: "page", page: "documents", entityId: route.documentId, title };
    case "chats":
      return { type: "page", page: "chats", entityId: route.sessionId ?? null, title };
    case "friends":
      return { type: "page", page: "friends", title };
    case "timeline":
      return { type: "page", page: "timeline", title };
    case "canvas":
      return { type: "page", page: "canvas", entityId: route.canvasId ?? null, title };
    case "assets":
      return { type: "page", page: "assets", entityId: route.assetId ?? null, title };
    case "queries":
      return { type: "page", page: "queries", entityId: route.queryId ?? null, title };
    case "widgets":
      return { type: "page", page: "widgets", entityId: route.templateId ?? null, title };
    case "visual_lab":
      return {
        type: "page",
        page: "visual_lab",
        entityId: route.spaceId ?? null,
        params: route.topicId ? { topicId: route.topicId } : undefined,
        title,
      };
    case "files":
      return {
        type: "page",
        page: "files",
        params: route.folder ? { folder: route.folder } : undefined,
        title,
      };
    case "file":
      return { type: "page", page: "files", entityId: route.fileId, title };
    case "preview":
      return { type: "page", page: "preview", title };
    default:
      return null;
  }
}

function workspacePageDragDataFromNavKey(key: WorkspaceNavKey): WorkspacePageDragData | null {
  switch (key) {
    case "documents":
      return { type: "page", page: "documents", title: "Documents" };
    case "chats":
      return { type: "page", page: "chats", title: "Chats" };
    case "friends":
      return { type: "page", page: "friends", title: "Friends" };
    case "timeline":
      return { type: "page", page: "timeline", title: "Timeline" };
    case "canvas":
      return { type: "page", page: "canvas", title: "Canvas" };
    case "assets":
      return { type: "page", page: "assets", title: "Assets" };
    case "queries":
      return { type: "page", page: "queries", title: "Queries" };
    case "widgets":
      return { type: "page", page: "widgets", title: "Widgets" };
    case "visual_lab":
      return { type: "page", page: "visual_lab", title: "Visual Lab" };
    case "files":
      return { type: "page", page: "files", title: "Files" };
    default:
      return null;
  }
}

const WORKSPACE_NAV_TIER_ORDER: WorkspaceNavTier[] = ["public", "development", "admin"];

function buildCoreWorkspaceNavEntries(route: WorkspaceRoute) {
  return [
    {
      key: "home" as const,
      label: "Home",
      path: buildWorkspaceHomePath(),
      active: route.kind === "home",
      tier: "public" as const,
    },
    {
      key: "friends" as const,
      label: "Friends",
      path: buildWorkspaceFriendsPath(),
      active: route.kind === "friends",
      tier: "public" as const,
    },
    {
      key: "documents" as const,
      label: "Documents",
      path: buildWorkspaceDocumentsPath(),
      active: route.kind === "documents" || route.kind === "document",
      tier: "public" as const,
    },
    {
      key: "chats" as const,
      label: "Chats",
      path: buildWorkspaceChatsPath(),
      active: route.kind === "chats",
      tier: "public" as const,
    },
  ];
}

function workspaceNavSectionAriaLabel(tier: WorkspaceNavTier): string {
  switch (tier) {
    case "public":
      return "Workspace";
    case "development":
      return "Development tools";
    case "admin":
      return "Administration";
  }
}

/**
 * Unified signed-in workspace app frame: sidebar, top bar, storage banners, page surface.
 */
export function WorkspaceLayout({
  title,
  route,
  role,
  onNavigate,
  workspaceControl,
  workspaceControlAttention,
  headerActions,
  topBarAccountSlot,
  topBarStatusSlot,
  compactTopBar,
  workspaceChromeMode,
  workspaceEncryptionGate = null,
  suppressSidebarNavigation,
  hideTitle,
  search,
  suppressUtilityBands: _suppressUtilityBands,
  mainScrollOverflow,
  visibleEntities = [],
  splitPageViews = [],
  dockedColumnViews,
  canDockEntity,
  getDockEntityDropPreview,
  onDockEntity,
  onWorkspacePageDrop,
  onOpenRouteHelp,
  children,
}: WorkspaceLayoutProps) {
  const {
    hasClerkSession,
    isViewingAsOtherUser,
    signOut,
    workspace,
    viewerProfile,
    capabilities,
    visualOverrides,
  } = useCenterSession();
  const hmrLockEnabled = useCenterHmrLockEnabled();
  const hmrBlockedUpdatesWaiting = useCenterHmrBlockedUpdatesWaiting();
  const showHmrLockControl = Boolean(import.meta.hot);
  const settingsModal = useModal("workspace.settings");
  const centerPromiseModal = useModal(CENTER_PROMISE_MODAL_ID);
  const workspaceSetupFlowModal = useModal(WORKSPACE_SETUP_FLOW_MODAL_ID);
  const aboutModal = useModal("workspace.about");
  const activeModalId = useWorkspaceActiveModalId();
  const [promiseCompletedThisSession, setPromiseCompletedThisSession] = useState(false);
  const [dismissedSetupFlowKey, setDismissedSetupFlowKey] = useState<string | null>(null);
  const [viewAsPopoverOpen, setViewAsPopoverOpen] = useState(false);
  const viewAsPopoverRef = useRef<HTMLDivElement | null>(null);
  const [centerLogoPreviewUrl, setCenterLogoPreviewUrl] = useState<string | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const [inspectorToggleSignal, setInspectorToggleSignal] = useState(0);
  const [sidebarPointerInside, setSidebarPointerInside] = useState(false);
  const [sidebarFocusWithin, setSidebarFocusWithin] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [topBarEngaged, setTopBarEngaged] = useState(false);
  const localRouteIslandsEnabled = capabilities?.localRouteIslandsEnabled === true;
  const toggleInspectorSize = useCallback(() => {
    setInspectorToggleSignal((current) => current + 1);
  }, []);
  const [middleToolbarActions, setMiddleToolbarActionsState] = useState<ReactNode | null>(null);
  const setMiddleToolbarActions = useCallback((actions: ReactNode | null) => {
    setMiddleToolbarActionsState(() => actions);
  }, []);
  const middleToolbarActionsContext = useMemo(
    () => ({ setActions: setMiddleToolbarActions }),
    [setMiddleToolbarActions],
  );
  const [topBarFilters, setTopBarFiltersState] = useState<ReactNode | null>(null);
  const setTopBarFilters = useCallback((filters: ReactNode | null) => {
    setTopBarFiltersState(() => filters);
  }, []);
  const topBarFiltersContext = useMemo(
    () => ({ setFilters: setTopBarFilters }),
    [setTopBarFilters],
  );
  const defaultMiddleToolbarActions = useMemo(() => <WorkspaceHistoryToolbarButtons />, []);
  const [toolToolbarTools, setToolToolbarToolsState] = useState<readonly ToolToolbarTool[] | null>(null);
  const setToolToolbarTools = useCallback((tools: readonly ToolToolbarTool[] | null) => {
    setToolToolbarToolsState(tools);
  }, []);
  const toolToolbarToolsContext = useMemo(
    () => ({ setTools: setToolToolbarTools }),
    [setToolToolbarTools],
  );
  const routePageDragData = workspacePageDragDataFromRoute(route, title);
  const sidebarHidden = suppressSidebarNavigation === true;
  const effectiveChromeMode = workspaceChromeMode ?? "default";
  const minimalWorkspaceChrome = shouldUseMinimalWorkspaceChrome(effectiveChromeMode);
  const appLogoPreviewUrl = centerLogoPreviewUrl ?? CENTER_LOGO_URL;
  const sidebarRailVisible = minimalWorkspaceChrome ? false : !sidebarHidden;
  const sidebarAppLogoUrl = !sidebarHidden ? appLogoPreviewUrl : null;
  const showTopBarBrandLogo = false;
  const aboutTitle = CENTER_PRODUCT_DISPLAY_NAMES.center;
  const legalSearch = search ?? "";
  const inspectorAvailable = true;
  const sidebarEngaged = !sidebarHidden && (sidebarPointerInside || sidebarFocusWithin);
  const ambientSidebarImportance = sidebarEngaged ? 1 : 0.18;
  const ambientTopBarImportance = topBarEngaged ? 1 : 0.18;
  const topBarButtonImportance = topBarEngaged ? 1 : 0;
  const hmrLockHasBlockedUpdates = hmrLockEnabled && hmrBlockedUpdatesWaiting;
  const hmrLockButtonImportance = hmrLockHasBlockedUpdates ? 1 : topBarButtonImportance;
  const hmrLockLabel = hmrLockHasBlockedUpdates
    ? "Reload pending updates and keep hot module reloading locked"
    : hmrLockEnabled
      ? "Unlock hot module reloading"
      : "Lock hot module reloading";
  const hmrLockTooltip = hmrLockHasBlockedUpdates
    ? "Updates are waiting; reload and stay locked (Alt+R). Alt+L unlocks."
    : hmrLockEnabled
      ? "Unlock HMR (Alt+L). Reload while staying locked with Alt+R."
      : "Lock HMR updates (Alt+L)";
  const routeHelpSplitOpen = splitPageViews.some((view) => view.page === "route_help");
  const workspaceControlImportance = workspaceControlAttention ? 1 : topBarButtonImportance;
  const needsWorkspaceEncryptionSetup = workspaceEncryptionGate?.blocksPage === true;
  const needsPromiseOnboarding =
    viewerProfile != null &&
    viewerProfile.onboarded !== true &&
    !promiseCompletedThisSession;
  const showPromiseInSetupFlow =
    needsPromiseOnboarding &&
    (needsWorkspaceEncryptionSetup || workspaceSetupFlowModal.isOpen || !minimalWorkspaceChrome);
  const shouldAutoOpenSetupFlow =
    needsWorkspaceEncryptionSetup || showPromiseInSetupFlow;
  const setupFlowAutoOpenKey = useMemo(() => {
    if (needsWorkspaceEncryptionSetup && workspaceEncryptionGate) {
      return [
        "encryption",
        workspace?.id ?? "no-workspace",
        workspaceEncryptionGate.status,
        workspaceEncryptionGate.pendingRecoveryPhrase ? "pending-recovery" : "no-recovery",
      ].join(":");
    }
    if (showPromiseInSetupFlow) {
      return `promise:${viewerProfile?.clerkUserId ?? "viewer"}`;
    }
    return null;
  }, [
    needsWorkspaceEncryptionSetup,
    showPromiseInSetupFlow,
    viewerProfile?.clerkUserId,
    workspace?.id,
    workspaceEncryptionGate,
  ]);
  const dismissSetupFlow = useCallback(() => {
    if (setupFlowAutoOpenKey) {
      setDismissedSetupFlowKey(setupFlowAutoOpenKey);
    }
    workspaceSetupFlowModal.close();
  }, [setupFlowAutoOpenKey, workspaceSetupFlowModal]);
  useWorkspaceModalRenderer(
    "workspace.settings",
    useCallback(
      () => (
        <CenterWorkspaceSettingsDialog
          open={settingsModal.isOpen}
          onClose={settingsModal.close}
        />
      ),
      [settingsModal.close, settingsModal.isOpen],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.about",
    useCallback(
      () => (
        <WorkspaceModalDialog
          open={aboutModal.isOpen}
          onClose={aboutModal.close}
          ariaLabel={`About ${aboutTitle}`}
          panelStyle={{
            width: "min(100%, 20rem)",
            maxWidth: "20rem",
            padding: 0,
            overflow: "hidden",
            borderRadius: "1rem",
            border: "1px solid rgba(255, 255, 255, 0.76)",
            background: "rgba(246, 247, 249, 0.97)",
            boxShadow: "0 1.45rem 3.25rem rgba(15, 23, 42, 0.24), 0 0.08rem 0.18rem rgba(15, 23, 42, 0.18)",
            color: "#1f2937",
            gap: 0,
          }}
          overlayStyle={{
            background: "rgba(2, 6, 23, 0.22)",
            backdropFilter: "blur(2px)",
            alignItems: "flex-start",
            paddingTop: "clamp(4rem, 12vh, 7rem)",
          }}
        >
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "2.5rem",
              borderBottom: "1px solid rgba(148, 163, 184, 0.28)",
              background: "linear-gradient(180deg, rgba(255, 255, 255, 0.78), rgba(229, 231, 235, 0.62))",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: "0.82rem",
                display: "flex",
                gap: "0.5rem",
              }}
            >
              <button
                type="button"
                aria-label={`Close About ${aboutTitle}`}
                onClick={aboutModal.close}
                style={{
                  width: "0.74rem",
                  height: "0.74rem",
                  padding: 0,
                  border: "1px solid rgba(185, 28, 28, 0.3)",
                  borderRadius: "999px",
                  background: "#ff5f57",
                  boxShadow: "inset 0 -0.08rem 0 rgba(0, 0, 0, 0.16)",
                  cursor: "pointer",
                }}
              />
              <span
                style={{
                  width: "0.74rem",
                  height: "0.74rem",
                  border: "1px solid rgba(161, 98, 7, 0.3)",
                  borderRadius: "999px",
                  background: "#ffbd2e",
                  boxShadow: "inset 0 -0.08rem 0 rgba(0, 0, 0, 0.14)",
                }}
              />
              <span
                style={{
                  width: "0.74rem",
                  height: "0.74rem",
                  border: "1px solid rgba(21, 128, 61, 0.3)",
                  borderRadius: "999px",
                  background: "#28c840",
                  boxShadow: "inset 0 -0.08rem 0 rgba(0, 0, 0, 0.14)",
                }}
              />
            </div>
            <strong
              style={{
                color: "#374151",
                fontSize: "0.82rem",
                fontWeight: 650,
                lineHeight: 1,
              }}
            >
              About {aboutTitle}
            </strong>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "1.25rem 1.5rem 1.35rem",
              textAlign: "center",
            }}
          >
            <img
              src={cgsProfileUrl}
              alt="Reality World avatar"
              style={{
                width: "6.5rem",
                height: "6.5rem",
                borderRadius: "1.35rem",
                border: "1px solid rgba(255, 255, 255, 0.75)",
                objectFit: "cover",
                boxShadow: "0 0.85rem 1.65rem rgba(15, 23, 42, 0.22), inset 0 0.08rem 0 rgba(255, 255, 255, 0.8)",
              }}
            />
            <p style={{ margin: "1rem 0 0", color: "#4b5563", fontSize: "0.78rem", fontWeight: 650 }}>
              © Reality World 2026
            </p>
            <a
              href="https://reeality.world"
              target="_blank"
              rel="noreferrer"
              style={{
                marginTop: "0.45rem",
                color: "#2563eb",
                fontSize: "0.86rem",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              reeality.world
            </a>
            <div style={{ display: "flex", gap: "0.7rem", marginTop: "1rem", fontSize: "0.78rem", fontWeight: 700 }}>
              <a href={`${buildCenterLegalPath("privacy")}${legalSearch}`} style={{ color: "#2563eb", textDecoration: "none" }}>
                Privacy
              </a>
              <a href={`${buildCenterLegalPath("terms")}${legalSearch}`} style={{ color: "#2563eb", textDecoration: "none" }}>
                Terms
              </a>
            </div>
          </div>
        </WorkspaceModalDialog>
      ),
      [aboutModal.close, aboutModal.isOpen, aboutTitle, legalSearch],
    ),
  );

  useWorkspaceModalRenderer(
    WORKSPACE_SETUP_FLOW_MODAL_ID,
    useCallback(
      () => (
        <WorkspaceSetupFlowDialog
          open={workspaceSetupFlowModal.isOpen}
          gate={workspaceEncryptionGate}
          showPromise={showPromiseInSetupFlow}
          onClose={dismissSetupFlow}
          onDismissPromise={() => {
            setPromiseCompletedThisSession(true);
            workspaceSetupFlowModal.close();
          }}
          onCompletePromise={() => {
            setPromiseCompletedThisSession(true);
            workspaceSetupFlowModal.close();
          }}
        />
      ),
      [dismissSetupFlow, showPromiseInSetupFlow, workspaceEncryptionGate, workspaceSetupFlowModal],
    ),
  );

  useWorkspaceModalRenderer(
    CENTER_PROMISE_MODAL_ID,
    useCallback(
      () => (
        <CenterPromiseOnboardingDialog
          open={centerPromiseModal.isOpen}
          onClose={() => {
            setPromiseCompletedThisSession(true);
            centerPromiseModal.close();
          }}
        />
      ),
      [centerPromiseModal],
    ),
  );

  useEffect(() => {
    if (shouldAutoOpenSetupFlow) {
      if (dismissedSetupFlowKey === setupFlowAutoOpenKey) {
        return;
      }
      if (activeModalId == null) {
        workspaceSetupFlowModal.open();
      }
      return;
    }
    if (dismissedSetupFlowKey != null) {
      setDismissedSetupFlowKey(null);
    }
    if (workspaceSetupFlowModal.isOpen) {
      workspaceSetupFlowModal.close();
    }
  }, [
    activeModalId,
    dismissedSetupFlowKey,
    setupFlowAutoOpenKey,
    shouldAutoOpenSetupFlow,
    workspaceSetupFlowModal,
  ]);

  useEffect(() => {
    if (!showHmrLockControl) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        !event.altKey ||
        isKeyboardEditingTarget(event.target)
      ) {
        return;
      }

      if (isWorkspaceShortcutKey(event, "l", "KeyL")) {
        event.preventDefault();
        if (readCenterHmrLockEnabled()) {
          setCenterHmrLockEnabled(false);
          return;
        }
        setCenterHmrLockEnabled(true);
        return;
      }

      if (isWorkspaceShortcutKey(event, "r", "KeyR") && readCenterHmrLockEnabled()) {
        event.preventDefault();
        reloadCenterHmrPage();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [showHmrLockControl]);

  useEffect(() => {
    const updatePointerInside = (event: globalThis.PointerEvent | globalThis.MouseEvent | globalThis.DragEvent) => {
      setSidebarPointerInside(pointInsideElementRect(sidebarRef.current, event.clientX, event.clientY));
    };
    const clearPointerInside = () => {
      setSidebarPointerInside(false);
    };
    const onPointerOut = (event: globalThis.PointerEvent) => {
      if (event.relatedTarget == null) {
        clearPointerInside();
      }
    };

    window.addEventListener("pointermove", updatePointerInside, true);
    window.addEventListener("pointerdown", updatePointerInside, true);
    window.addEventListener("dragover", updatePointerInside, true);
    window.addEventListener("pointerout", onPointerOut, true);
    window.addEventListener("blur", clearPointerInside);
    return () => {
      window.removeEventListener("pointermove", updatePointerInside, true);
      window.removeEventListener("pointerdown", updatePointerInside, true);
      window.removeEventListener("dragover", updatePointerInside, true);
      window.removeEventListener("pointerout", onPointerOut, true);
      window.removeEventListener("blur", clearPointerInside);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.key.toLowerCase() !== "i" ||
        !event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        (isKeyboardEditingTarget(event.target) && !isWorkspaceChatComposerTarget(event.target))
      ) {
        return;
      }
      event.preventDefault();
      toggleInspectorSize();
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [toggleInspectorSize]);

  useEffect(() => {
    if (!viewAsPopoverOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (viewAsPopoverRef.current?.contains(event.target as Node)) {
        return;
      }
      setViewAsPopoverOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setViewAsPopoverOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [viewAsPopoverOpen]);

  useEffect(() => {
    const readPreviewLogo = () => {
      try {
        setCenterLogoPreviewUrl(window.localStorage.getItem("center.logoPreviewUrl"));
      } catch {
        setCenterLogoPreviewUrl(null);
      }
    };
    readPreviewLogo();
    window.addEventListener("storage", readPreviewLogo);
    window.addEventListener("center-logo-preview-change", readPreviewLogo);
    return () => {
      window.removeEventListener("storage", readPreviewLogo);
      window.removeEventListener("center-logo-preview-change", readPreviewLogo);
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mobileNavOpen]);

  const navItems = useMemo(
    () =>
      buildWorkspaceNavEntries({
        route,
        role,
        appEnv: visualOverrides.effectiveAppEnv,
        localRouteIslandsEnabled,
      }),
    [localRouteIslandsEnabled, role, route, visualOverrides.effectiveAppEnv],
  );

  const navItemGroups = useMemo(() => {
    const items = navItems.length > 0 ? navItems : buildCoreWorkspaceNavEntries(route);
    const byTier = new Map<WorkspaceNavTier, typeof items>();
    for (const item of items) {
      const tier = item.tier;
      const list = byTier.get(tier) ?? [];
      list.push(item);
      byTier.set(tier, list);
    }
    return WORKSPACE_NAV_TIER_ORDER.map((tier) => ({
      tier,
      items: byTier.get(tier) ?? [],
    })).filter((group) => group.items.length > 0);
  }, [navItems, route]);

  const contentOverflow = "hidden";
  const viewerName = viewerProfile?.displayName?.trim() || viewerProfile?.username?.trim() || "User";
  const viewerAvatarSeed = viewerProfile?.clerkUserId?.trim() || viewerName;
  const viewingAsIndicator = isViewingAsOtherUser ? (
    <div
      ref={viewAsPopoverRef}
      style={{
        position: "relative",
        display: "inline-flex",
        minWidth: 0,
      }}
    >
      <button
        type="button"
        aria-expanded={viewAsPopoverOpen}
        aria-haspopup="dialog"
        aria-label={`Viewing as ${viewerName}`}
        title={`Viewing as ${viewerName}`}
        onClick={() => setViewAsPopoverOpen((current) => !current)}
        style={{
          ...workspaceTopBarChipLayoutStyle({ hasLeadingAvatar: true }),
          ...centerBrandTopBarChipStyleFromAvatarColor({
            color: viewerProfile?.avatarColor,
            name: viewerName,
            seed: viewerAvatarSeed,
          }),
          cursor: "pointer",
        }}
      >
        <WorkspaceUserAvatarEntityBoundary
          clerkUserId={viewerProfile?.clerkUserId}
          displayName={viewerName}
          source="workspace.layout.viewing-as-avatar"
        >
          <WorkspaceAvatar
            name={viewerName}
            color={viewerProfile?.avatarColor}
            imageUrl={viewerProfile?.avatarUrl}
            size="sm"
            title={viewerName}
            style={workspaceTopBarChipAvatarStyle()}
          />
        </WorkspaceUserAvatarEntityBoundary>
        <span style={workspaceTopBarChipLabelStyle()}>
          Viewing as {viewerName}
        </span>
      </button>
      {viewAsPopoverOpen ? (
        <div
          role="dialog"
          aria-label="View as"
          style={{
            position: "absolute",
            top: "calc(100% + 0.45rem)",
            right: 0,
            zIndex: 60,
            display: "grid",
            gap: "0.55rem",
            width: "min(15rem, calc(100vw - 2rem))",
            padding: "0.65rem",
            border: "1px solid var(--workspace-border-strong)",
            borderRadius: "0.5rem",
            background: "var(--workspace-panel)",
            boxShadow: "var(--workspace-shadow)",
          }}
        >
          <WorkspaceButton
            type="button"
            appearance="primary"
            onClick={() => {
              setViewAsPopoverOpen(false);
              void signOut();
            }}
            style={{
              width: "100%",
              justifyContent: "center",
            }}
          >
            Exit view as
          </WorkspaceButton>
        </div>
      ) : null}
    </div>
  ) : null;
  const content = children;
  const onPageDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!onWorkspacePageDrop || !readWorkspacePageDragData(event.dataTransfer)) {
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    [onWorkspacePageDrop],
  );
  const onPageDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!onWorkspacePageDrop) {
        return;
      }
      const page = readWorkspacePageDragData(event.dataTransfer);
      if (!page) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onWorkspacePageDrop(page);
      clearWorkspacePageDragData();
    },
    [onWorkspacePageDrop],
  );
  const openSplitPage = useCallback(
    (path: string, pageTitle?: string) => {
      if (!onWorkspacePageDrop) {
        return;
      }
      const page = workspacePageDragDataFromPath(path, pageTitle);
      if (!page) {
        return;
      }
      onWorkspacePageDrop(page);
    },
    [onWorkspacePageDrop],
  );
  const contentWithInspector = (
    <InspectorProvider>
      <WorkspaceInspectorSplit
        inspectorVisible={inspectorAvailable}
        inspectorToggleSignal={inspectorToggleSignal}
        onInspectorCollapsedChange={setInspectorCollapsed}
        inspectorTopOffsetPx={splitPageViews.length > 1 ? WORKSPACE_PAGE_SPLIT_TAB_HEIGHT_PX : 0}
        mainScrollOverflow={mainScrollOverflow}
        dockedColumnViews={dockedColumnViews}
        canDockEntity={canDockEntity}
        getDockEntityDropPreview={getDockEntityDropPreview}
        onDockEntity={onDockEntity}
      >
        {content}
      </WorkspaceInspectorSplit>
    </InspectorProvider>
  );

  return (
    <WorkspaceNavigationProvider navigate={onNavigate} openSplitPage={onWorkspacePageDrop ? openSplitPage : undefined}>
    <WorkspaceUndoProvider>
    <WorkspaceMiddleToolbarActionsContext.Provider value={middleToolbarActionsContext}>
    <WorkspaceToolToolbarToolsContext.Provider value={toolToolbarToolsContext}>
    <WorkspaceTopBarFiltersContext.Provider value={topBarFiltersContext}>
    <DevComponent name="WorkspaceLayout" layout="root">
    <div
      data-workspace-chrome={effectiveChromeMode}
      data-workspace-palette="default"
      style={workspaceAppShellStyle({ chromeMode: "default" })}
    >
      <style>{CENTER_HMR_LOCK_WAITING_STYLE}</style>
      <div
        className="workspace-layout"
        style={{
          ...workspaceLayoutStyle({ chromeMode: "default" }),
          ...(minimalWorkspaceChrome || sidebarHidden
            ? { gridTemplateColumns: "minmax(0, 1fr)" }
            : null),
        }}
      >
        {!sidebarRailVisible ? null : (
        <button
          type="button"
          aria-label="Close mobile navigation"
          aria-hidden={!mobileNavOpen}
          className="workspace-mobile-nav-backdrop"
          data-testid="workspace-mobile-nav-backdrop"
          data-mobile-open={mobileNavOpen ? "true" : undefined}
          onClick={() => setMobileNavOpen(false)}
          tabIndex={mobileNavOpen ? 0 : -1}
          style={{ border: 0, padding: 0 }}
        />
        )}
        {!sidebarRailVisible ? null : (
        <aside
          ref={sidebarRef}
          className="workspace-sidebar"
          data-mobile-open={mobileNavOpen ? "true" : undefined}
          style={workspaceSidebarStyle()}
          onFocusCapture={() => setSidebarFocusWithin(true)}
          onBlurCapture={(event) => {
            if (!focusRemainsInside(event)) {
              setSidebarFocusWithin(false);
            }
          }}
        >
          {sidebarAppLogoUrl ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`About ${aboutTitle}`}
              data-testid="workspace-about-button"
              title={`About ${aboutTitle}`}
              onClick={() => aboutModal.open()}
              style={{
                position: "absolute",
                top: "0.08rem",
                left: "0.08rem",
                width: "2.52rem",
                height: "2.52rem",
                padding: 0,
                display: "grid",
                placeItems: "center",
                border: "1px solid transparent",
                borderRadius: "0.45rem",
                background: "transparent",
                cursor: "pointer",
              }}
            >
              <img
                alt=""
                src={sidebarAppLogoUrl}
                style={{
                  width: "2.32rem",
                  height: "2.32rem",
                  objectFit: "contain",
                  display: "block",
                  filter: "drop-shadow(0 0.18rem 0.28rem rgba(0, 0, 0, 0.42))",
                }}
              />
            </button>
          ) : null}
          {sidebarHidden ? null : (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            aria-label="Close navigation"
            className="workspace-mobile-nav-close"
            icon={<FiX size={17} />}
            onClick={() => setMobileNavOpen(false)}
          />
          )}
          {sidebarHidden ? null : (
          <div data-workspace-nav-stack="" style={workspaceSidebarNavScrollStyle()}>
            <nav aria-label="Workspace navigation" style={workspaceNavIslandsStackStyle()}>
              {navItemGroups.map((group) => (
                <section
                  key={group.tier}
                  aria-label={workspaceNavSectionAriaLabel(group.tier)}
                  data-workspace-nav-dock=""
                  style={workspaceNavDockStyle(ambientSidebarImportance)}
                >
                  {group.items.map((item) => (
                    (() => {
                      const splitPage = workspacePageDragDataFromNavKey(item.key)?.page;
                      const splitPageCount = splitPage == null
                        ? 0
                        : splitPageViews.filter((view) => view.page === splitPage).length;
                      const splitPageActive = splitPageCount > 0;
                      const label = splitPageActive
                        ? `${item.label}, ${splitPageCount} split view${splitPageCount === 1 ? "" : "s"} open`
                        : item.label;
                      return (
                    <SimpleTooltip
                      key={item.key}
                      content={label}
                      tooltipProps={{ placement: "right" }}
                      triggerProps={{ asChild: true }}
                    >
                      <WorkspaceButton
                        aria-current={item.active ? "page" : undefined}
                        aria-label={label}
                        active={item.active}
                        draggable={workspacePageDragDataFromNavKey(item.key) != null}
                        onDragStart={(event) => {
                          const page = workspacePageDragDataFromNavKey(item.key);
                          if (page) {
                            writeWorkspacePageDragData(event, page);
                          }
                        }}
                        onDragEnd={clearWorkspacePageDragData}
                        onPointerDown={() => {
                          const page = workspacePageDragDataFromNavKey(item.key);
                          if (page) {
                            primeWorkspacePageDragData(page);
                          }
                        }}
                        onClick={(event) => {
                          clearWorkspacePageDragData();
                          const page = workspacePageDragDataFromNavKey(item.key);
                          if (event.altKey && page && onWorkspacePageDrop) {
                            event.preventDefault();
                            onWorkspacePageDrop(page);
                            setMobileNavOpen(false);
                            return;
                          }
                          setMobileNavOpen(false);
                          onNavigate(item.path, "");
                        }}
                        appearance="nav"
                        data-workspace-nav-button=""
                        icon={
                          <span
                            data-workspace-nav-icon=""
                            style={{
                              ...workspaceNavIconStyle(item.active || splitPageActive),
                              position: "relative",
                            }}
                          >
                            {workspaceNavIcon(item.key)}
                          </span>
                        }
                        importance={item.active || splitPageActive ? 1 : ambientSidebarImportance}
                        type="button"
                      >
                        <span
                          data-workspace-nav-label=""
                          style={{
                            display: "none",
                            minWidth: 0,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            fontSize: "0.82rem",
                            fontWeight: item.active || splitPageActive ? 650 : 560,
                          }}
                        >
                          {item.label}
                        </span>
                      </WorkspaceButton>
                    </SimpleTooltip>
                      );
                    })()
                  ))}
                </section>
              ))}
            </nav>
            {shouldShowWorkspaceScratchpadTray(route) ? (
              <div data-workspace-scratchpad-tray="">
                <WorkspaceScratchpadTray />
              </div>
            ) : null}
          </div>
          )}
        </aside>
        )}
        <div style={workspaceMainColumnStyle()}>
          <WorkspaceChromeErrorBoundary
            key={`${route.kind}:${title}`}
            surfaceTitle={title}
            onBackToWorkspace={() => onNavigate(buildWorkspaceHomePath())}
          >
            <div
              style={workspaceMainColumnBodyStyle()}
              onDragOverCapture={onPageDragOver}
              onDropCapture={onPageDrop}
              onDragOver={onPageDragOver}
              onDrop={onPageDrop}
            >
              <WorkspaceVisibleEntitiesRegistrar entries={visibleEntities} />
              <header
                className="workspace-topbar"
                onPointerEnter={() => setTopBarEngaged(true)}
                onPointerLeave={() => setTopBarEngaged(false)}
                onFocusCapture={() => setTopBarEngaged(true)}
                onBlurCapture={(event) => {
                  if (!focusRemainsInside(event)) {
                    setTopBarEngaged(false);
                  }
                }}
                style={{
                  ...workspaceTopBarStyle({ chromeMode: "default" }),
                  alignItems: "center",
                }}
              >
                {showTopBarBrandLogo || !sidebarHidden ? null : (
                  <div
                    style={{
                      position: "relative",
                      display: "inline-flex",
                      alignItems: "center",
                      flexShrink: 0,
                      minHeight: workspaceTopBarControlMinHeight,
                    }}
                  >
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`About ${aboutTitle}`}
                      data-testid="workspace-about-button"
                      title={`About ${aboutTitle}`}
                      onClick={() => aboutModal.open()}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.38rem",
                        minHeight: workspaceTopBarControlMinHeight,
                        height: workspaceTopBarControlMinHeight,
                        width: workspaceTopBarControlMinHeight,
                        padding: 0,
                        border: "1px solid transparent",
                        borderRadius: "0.45rem",
                        background: "transparent",
                        color: "var(--workspace-text)",
                        cursor: "pointer",
                        font: "inherit",
                        fontSize: "0.68rem",
                        fontWeight: 720,
                        letterSpacing: "0.04em",
                        lineHeight: 1,
                        textTransform: "uppercase",
                        boxSizing: "border-box",
                        boxShadow: "none",
                      }}
                    >
                      {appLogoPreviewUrl ? (
                        <img
                          alt=""
                          src={appLogoPreviewUrl}
                          style={{
                            width: "1.8rem",
                            height: "1.8rem",
                            objectFit: "contain",
                            display: "block",
                            filter: "drop-shadow(0 0.15rem 0.24rem rgba(0, 0, 0, 0.42))",
                          }}
                        />
                      ) : (
                        <FiGrid size={16} />
                      )}
                    </button>
                  </div>
                )}
                {sidebarHidden ? null : (
                  <WorkspaceButton
                    type="button"
                    appearance="chrome"
                    size="sm"
                    aria-expanded={mobileNavOpen}
                    aria-label="Open navigation"
                    className="workspace-mobile-nav-button"
                    icon={<FiMenu size={17} />}
                    onClick={() => setMobileNavOpen(true)}
                  />
                )}
                {!minimalWorkspaceChrome && !compactTopBar && !hideTitle ? (
                  <div
                    className="workspace-topbar-title"
                    style={{
                      minWidth: 0,
                      flex: topBarFilters != null ? "0 2 auto" : 1,
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      alignContent: "center",
                      gap: "0.65rem",
                      flexWrap: "wrap",
                      rowGap: "0.25rem",
                      minHeight: workspaceTopBarControlMinHeight,
                    }}
                  >
                    <h1
                      style={{
                        margin: 0,
                        fontSize: "1.05rem",
                        fontWeight: 600,
                        color: "var(--workspace-text)",
                        lineHeight: 1.25,
                        wordBreak: "break-word",
                        flexShrink: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        minHeight: workspaceTopBarControlMinHeight,
                        boxSizing: "border-box",
                        cursor: routePageDragData ? "grab" : undefined,
                      }}
                      draggable={routePageDragData != null}
                      onDragStart={(event) => {
                        if (routePageDragData) {
                          writeWorkspacePageDragData(event, routePageDragData);
                        }
                      }}
                      onDragEnd={clearWorkspacePageDragData}
                      onPointerDown={() => {
                        if (routePageDragData) {
                          primeWorkspacePageDragData(routePageDragData);
                        }
                      }}
                    >
                      {title}
                    </h1>
                  </div>
                ) : null}
                {!minimalWorkspaceChrome && topBarFilters ? (
                  <div
                    className="workspace-topbar-filters"
                    style={{
                      flex: "1 2 0%",
                      minWidth: 0,
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      minHeight: workspaceTopBarControlMinHeight,
                    }}
                  >
                    {/* Outer row-aligns the filter strip to the right when there is space; inner
                        scrolls from the start so overflow does not clip the leading controls. */}
                    <div
                      style={{
                        ...workspaceChromeImportanceStyle(topBarButtonImportance),
                        maxWidth: "100%",
                        minWidth: 0,
                        overflowX: "auto",
                        minHeight: workspaceTopBarControlMinHeight,
                      }}
                    >
                      {topBarFilters}
                    </div>
                  </div>
                ) : null}
                <div className="workspace-topbar-spacer" style={{ flex: "1 1 0%", minWidth: "0.75rem" }} />
                {!minimalWorkspaceChrome ? (
                  <div
                    className="workspace-topbar-tools"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.55rem",
                      flex: "0 0 auto",
                      minHeight: workspaceTopBarControlMinHeight,
                      alignSelf: "center",
                      minWidth: 0,
                    }}
                  >
                    <ToolToolbar
                      actions={middleToolbarActions ?? defaultMiddleToolbarActions}
                      importance={ambientTopBarImportance}
                      placement="inline"
                      tools={toolToolbarTools ?? undefined}
                    />
                    {topBarStatusSlot ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          flexShrink: 1,
                          minWidth: 0,
                          maxWidth: "min(34vw, 24rem)",
                          zIndex: 2,
                        }}
                      >
                        {topBarStatusSlot}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <div className="workspace-topbar-spacer" style={{ flex: "1 1 0%", minWidth: "0.75rem" }} />
                {!minimalWorkspaceChrome && route.kind === "chats" ? (
                  <span
                    className="workspace-topbar-route-action"
                    style={workspaceChromeImportanceStyle(topBarButtonImportance)}
                  >
                    <WorkspaceCollaborationLaunchButton
                      surface="request"
                      buttonLabel="Make a request"
                      navigate={onNavigate}
                    />
                  </span>
                ) : null}
                {!minimalWorkspaceChrome && headerActions ? (
                  <div
                    className="workspace-topbar-header-actions"
                    style={{
                      ...workspaceChromeImportanceStyle(topBarButtonImportance),
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      flexShrink: 0,
                    }}
                  >
                    {headerActions}
                  </div>
                ) : null}
                <div
                  className="workspace-topbar-right-cluster"
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    flexShrink: 0,
                    minHeight: workspaceTopBarControlMinHeight,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {!minimalWorkspaceChrome && inspectorAvailable ? (
                      <span className="workspace-topbar-mobile-hidden">
                        <SimpleTooltip
                          content={inspectorCollapsed ? "Expand inspector (Cmd+I)" : "Collapse inspector (Cmd+I)"}
                          triggerProps={{ asChild: true }}
                        >
                          <WorkspaceButton
                            aria-label={inspectorCollapsed ? "Expand inspector" : "Collapse inspector"}
                            active={!inspectorCollapsed}
                            appearance="chrome"
                            icon={<LuInfo size={14} />}
                            importance={topBarButtonImportance}
                            onClick={toggleInspectorSize}
                            size="sm"
                            title={inspectorCollapsed ? "Expand inspector" : "Collapse inspector"}
                            type="button"
                          />
                        </SimpleTooltip>
                      </span>
                    ) : null}
                    <WorkspaceButton
                      aria-expanded={settingsModal.isOpen}
                      aria-haspopup="dialog"
                      aria-label="Workspace settings"
                      active={settingsModal.isOpen}
                      importance={topBarButtonImportance}
                      onClick={() => settingsModal.open()}
                      title="Settings"
                      appearance="chrome"
                      icon={<FiSettings size={14} />}
                      size="sm"
                      type="button"
                    />
                  </span>
                  {topBarAccountSlot ||
                  (!minimalWorkspaceChrome && workspaceControl) ||
                  viewingAsIndicator ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        minHeight: workspaceTopBarControlMinHeight,
                      }}
                    >
                      {viewingAsIndicator ? (
                        <span
                          style={{
                            ...workspaceChromeImportanceStyle(1),
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          {viewingAsIndicator}
                        </span>
                      ) : null}
                      {!minimalWorkspaceChrome && workspaceControl ? (
                        <span
                          style={{
                            ...workspaceChromeImportanceStyle(workspaceControlImportance),
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          {workspaceControl}
                        </span>
                      ) : null}
                      {!minimalWorkspaceChrome ? topBarAccountSlot : null}
                      {!minimalWorkspaceChrome ? (
                        <span className="workspace-topbar-mobile-hidden">
                          <SimpleTooltip
                            content="Page help"
                            triggerProps={{ asChild: true }}
                          >
                            <WorkspaceButton
                              aria-label="Open page help"
                              active={routeHelpSplitOpen}
                              appearance="chrome"
                              icon={<FiHelpCircle size={14} />}
                              onClick={onOpenRouteHelp}
                              size="sm"
                              title="Page help"
                              type="button"
                            />
                          </SimpleTooltip>
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                  {showHmrLockControl || (!isViewingAsOtherUser && hasClerkSession) ? (
                    <span
                      className="workspace-topbar-profile-lock-group"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        flexShrink: 0,
                        minHeight: workspaceTopBarControlMinHeight,
                      }}
                    >
                      {showHmrLockControl ? (
                        <span className="workspace-topbar-mobile-hidden">
                          <SimpleTooltip
                            content={hmrLockTooltip}
                            triggerProps={{ asChild: true }}
                          >
                            <WorkspaceButton
                              aria-label={hmrLockLabel}
                              active={hmrLockEnabled}
                              appearance="chrome"
                              className={hmrLockHasBlockedUpdates ? "center-hmr-lock-waiting" : undefined}
                              icon={hmrLockEnabled ? <FiLock size={14} /> : <FiUnlock size={14} />}
                              importance={hmrLockButtonImportance}
                              onClick={() => {
                                if (hmrLockHasBlockedUpdates) {
                                  reloadCenterHmrPage();
                                  return;
                                }
                                setCenterHmrLockEnabled(!hmrLockEnabled);
                              }}
                              size="sm"
                              title={hmrLockLabel}
                              type="button"
                            />
                          </SimpleTooltip>
                        </span>
                      ) : null}
                      {!isViewingAsOtherUser && hasClerkSession ? (
                        <span style={workspaceTopBarProfileControlShellStyle()}>
                          <UserButton
                            afterSignOutUrl="/workspace"
                            appearance={{
                              elements: {
                                avatarBox: {
                                  width: "100%",
                                  height: "100%",
                                },
                                userButtonTrigger: {
                                  width: "100%",
                                  height: "100%",
                                  padding: 0,
                                },
                              },
                            }}
                          />
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </div>
              </header>
              <div
                className="workspace-scroll-column"
                style={workspaceScrollColumnStyle({ overflowY: contentOverflow, chromeMode: "default" })}
              >
                {contentWithInspector}
              </div>
            </div>
          </WorkspaceChromeErrorBoundary>
        </div>
      </div>
    </div>
    </DevComponent>
    </WorkspaceTopBarFiltersContext.Provider>
    </WorkspaceToolToolbarToolsContext.Provider>
    </WorkspaceMiddleToolbarActionsContext.Provider>
    </WorkspaceUndoProvider>
    </WorkspaceNavigationProvider>
  );
}
