import { runAction } from "@center/center/action-client";
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FiExternalLink, FiMessageCircle, FiX } from "react-icons/fi";
import { MdOutlinePostAdd } from "react-icons/md";

import { WorkspaceButton } from "@/core/components/Button.js";

import { isAppFeatureEnabled } from "../../appFeatures.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceFilesPath,
  buildWorkspaceHomePath,
  buildWorkspaceQueriesPath,
  buildWorkspaceVisualLabPath,
  parseWorkspaceFilesFolderFromSearch,
  buildWorkspacePatchboardPath,
  parseWorkspacePath,
  replaceWorkspaceContractSessionSearch,
  type WorkspaceRoute,
} from "./parseWorkspacePath.js";
import { CenterAdminSection } from "./CenterAdminSection.js";
import { CenterWorkspaceAssets } from "./CenterWorkspaceAssets.js";
import { WorkspaceAssetImageFilterEntityModalRenderer } from "./WorkspaceAssetImageFilterEntityModal.js";
import { DashboardQuickNote } from "./CenterWorkspaceDashboard.js";
import { CenterWorkspaceDocuments } from "./CenterWorkspaceDocuments.js";
import { WorkspaceRouteHelpDocumentsPage } from "./WorkspaceRouteHelpPanel.js";
import { CenterWorkspaceCanvas } from "./CenterWorkspaceCanvas.js";
import { CenterWorkspaceAgents } from "./CenterWorkspaceAgents.js";
import { WorkspaceFileEntityModalRenderer } from "./WorkspaceFileEntityModal.js";
import { CenterWorkspaceFileBrowser } from "./CenterWorkspaceFileBrowser.js";
import { CenterWorkspaceFileDetail } from "./CenterWorkspaceFileDetail.js";
import { CenterWorkspaceFriends } from "./CenterWorkspaceFriends.js";
import { CenterWorkspacePreviewSurface } from "./CenterWorkspacePreviewSurface.js";
import { CenterPasskeyPrfTest } from "./CenterPasskeyPrfTest.js";
import { CenterKitchenSinkPage } from "./CenterKitchenSinkPage.js";
import { CenterWorkspaceResearchEntry } from "./CenterWorkspaceResearchEntry.js";
import { CenterWorkspaceTimeline } from "./CenterWorkspaceTimeline.js";
import { CenterWorkspaceQueries } from "./CenterWorkspaceQueries.js";
import { CenterWorkspaceWidgets } from "./CenterWorkspaceWidgets.js";
import { useCenterSession } from "./CenterSessionContext.js";
import {
  shouldUseLocalWorkspaceImpersonation,
  startWorkspaceImpersonation,
} from "./workspaceImpersonation.js";
import {
  getWorkspaceFolderFromPreviewFileLink,
  readWorkspacePreviewTargetFromSearch,
} from "./workspacePreviewRouting.js";
import { replaceWorkspaceSearch } from "./workspaceSelection.js";
import {
  readPersistedWorkspaceChromeMode,
  readWorkspaceChromeModeFromSearch,
  shouldUseMinimalWorkspaceChrome,
  type WorkspaceChromeMode,
} from "./workspaceChromeMode.js";
import { persistClearActivePlaceholder } from "./workspaceSurfaceState.js";
import { WorkspaceChromeErrorBoundary } from "./WorkspaceChromeErrorBoundary.js";
import { WorkspaceLayout, type WorkspaceLayoutProps } from "./WorkspaceLayout.js";
import type { WorkspaceEntityDropPreviewContent } from "./WorkspaceEntityDropPreview.js";
import { WorkspacePageSplit, equalWorkspacePageSplitSizes } from "./WorkspacePageSplit.js";
import type { WorkspaceDockedColumnView } from "./WorkspaceInspectorSplit.js";
import {
  WorkspaceTimelineTopBarProvider,
  WorkspaceTimelineTopBarSlot,
} from "./WorkspaceTimelineTopBarContext.js";
import { WorkspaceSurfacePlaceholder } from "./WorkspaceSurfacePlaceholder.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import { WorkspaceErrorToast, showWorkspaceErrorToast } from "./workspaceErrorToast.js";
import {
  useWorkspaceActiveModalId,
  useModal,
  WorkspaceModalOutlet,
  WorkspaceModalProvider,
  useWorkspaceModalRenderer,
} from "./WorkspaceModalState.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  WORKSPACE_ENTITY_MODAL_ID,
  useWorkspaceEntityModalRenderer,
  WorkspaceEntityModalProvider,
} from "./WorkspaceEntityModal.js";
import { WorkspaceEntityRoleViewProvider } from "./WorkspaceEntityRoleViews.js";
import { WorkspaceProtectedFieldsProvider } from "./WorkspaceProtectedFields.js";
import {
  WorkspaceAssistantProvider,
  useOptionalWorkspaceAssistantContext,
  useRegisterWorkspaceAssistantScreenContext,
  type WorkspaceVisibleEntity,
} from "./WorkspaceAssistantContext.js";
import {
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityDragData,
  type WorkspaceTalkAboutEntityDetail,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceSelectionQuickLook } from "./WorkspaceFileLightbox.js";
import {
  type WorkspacePageDragData,
} from "./workspacePageDragData.js";
import { CenterPasskeySimulationPromptHost } from "./workspacePasskeySimulationPrompt.js";
import { SelectionProvider } from "../visual-lab/selection.js";
import { SelectionMarqueeLayer } from "../visual-lab/selection-ui.js";
import {
  mutedStyle,
  shellStyle,
} from "./workspaceChromeStyles.js";
import {
  WorkspaceAgentPromptDialog,
  WorkspaceCodexFeedbackDialog,
  type WorkspaceAgentPromptLaunchDetail,
  type WorkspaceCodexFeedbackRouteContext,
} from "./workspaceShellPromptDialogs.js";
import { CenterWorkspaceNotificationsBell } from "./workspaceShellNotificationsBell.js";
import { WorkspaceRunningAgentLocationChips } from "./workspaceShellAgentLocationChips.js";
import {
  AccessDenied,
  WorkspaceDisabledFeatureRedirect,
  WorkspaceSessionLoading,
  WorkspaceSessionUnavailable,
  WorkspaceSignedOut,
} from "./workspaceShellSessionGate.js";
import { WorkspaceSwitcherControl } from "./workspaceShellSwitcherControl.js";
import {
  WorkspaceEncryptionSetupGate,
  useWorkspaceEncryptionSetupGate,
} from "./WorkspaceEncryptionSetupGate.js";
import {
  WorkspaceVmRuntimeGate,
  useWorkspaceVmRuntimeGate,
} from "./WorkspaceVmRuntimeGate.js";
import { useWorkspaceDevelopmentCommands } from "./useWorkspaceDevelopmentCommands.js";
import {
  createCurrentRoutePageView,
  createWorkspaceLayoutPageView,
  DEFAULT_WORKSPACE_DOCKED_COLUMN_ENTITY_TYPES,
  replaceWorkspaceSplitSearch,
  useWorkspaceUserLayout,
  workspacePageViewFromDragData,
  workspacePageViewFromRoute,
  workspacePageViewTitle,
  workspacePathFromPageView,
  type WorkspaceLayoutPageView,
} from "./workspaceShellLayoutModel.js";

type CenterWorkspaceShellProps = {
  pathname: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
};

function isWorkspaceDevelopmentIslandRoute(route: WorkspaceRoute): boolean {
  switch (route.kind) {
    case "timeline":
    case "canvas":
    case "assets":
    case "queries":
    case "widgets":
    case "visual_lab":
    case "files":
    case "file":
    case "patchboard":
    case "passkey_prf_test":
    case "kitchen_sink":
      return true;
    default:
      return false;
  }
}

const WORKSPACE_QUICK_NOTE_MODAL_ID = "workspace.quickNote";
const WORKSPACE_AGENT_PROMPT_MODAL_ID = "workspace.agentPrompt";
const WORKSPACE_CODEX_FEEDBACK_MODAL_ID = "workspace.codexFeedback";

function isWorkspaceShortcutKey(event: KeyboardEvent, key: string, code: string): boolean {
  return event.key.toLowerCase() === key || event.code === code;
}

function isWorkspaceMetaPressed(event: KeyboardEvent): boolean {
  return event.metaKey || event.getModifierState("Meta");
}

function isWorkspaceAltPressed(event: KeyboardEvent): boolean {
  return event.altKey || event.getModifierState("Alt");
}

const LazyCenterVisualLabApp = lazy(async () => {
  const mod = await import("../visual-lab/index.js");
  return { default: mod.CenterVisualLabApp };
});


function WorkspaceGuardedPlaceholderInner(props: WorkspaceLayoutProps) {
  const session = useCenterSession();
  const { visualOverrides, isAuthReady, isAuthenticated, workspace } = session;
  const effectiveAppIsDevelopment = visualOverrides.effectiveAppEnv === "development";
  const activeModalId = useWorkspaceActiveModalId();
  const assistantContext = useOptionalWorkspaceAssistantContext();
  const quickNoteModal = useModal(WORKSPACE_QUICK_NOTE_MODAL_ID);
  const agentPromptModal = useModal(WORKSPACE_AGENT_PROMPT_MODAL_ID);
  const codexFeedbackModal = useModal(WORKSPACE_CODEX_FEEDBACK_MODAL_ID);
  const workspaceIdFromSearch = useMemo(() => {
    const rawWorkspaceId = new URLSearchParams(props.search ?? "").get("workspaceId");
    return rawWorkspaceId?.trim() || undefined;
  }, [props.search]);
  const workspaceEncryptionGate = useWorkspaceEncryptionSetupGate({
    enabled: isAuthReady && isAuthenticated && shouldBlockForWorkspaceEncryption(props.route),
    workspaceId: workspace?.id ?? workspaceIdFromSearch,
  });
  const workspaceVmRuntimeGate = useWorkspaceVmRuntimeGate({
    enabled:
      isAuthReady &&
      isAuthenticated &&
      workspaceEncryptionGate.blocksPage !== true &&
      shouldBlockForWorkspaceVmRuntime(props.route),
  });
  useWorkspaceDevelopmentCommands({
    enabled: effectiveAppIsDevelopment && isAuthReady && isAuthenticated,
    workspaceId: workspace?.id ?? workspaceIdFromSearch,
    workspaceName: workspace?.name,
  });
  const quickNoteModalOpen = quickNoteModal.isOpen;
  const openQuickNoteModal = quickNoteModal.open;
  const closeQuickNoteModal = quickNoteModal.close;
  const [agentPromptLaunch, setAgentPromptLaunch] = useState<WorkspaceAgentPromptLaunchDetail>({
    title: "Agent prompt",
    label: "Ask",
  });
  const openAgentPrompt = useCallback((detail?: WorkspaceAgentPromptLaunchDetail) => {
    setAgentPromptLaunch({
      title: "Agent prompt",
      label: "Ask",
      ...detail,
    });
    agentPromptModal.open();
  }, [agentPromptModal]);
  const currentPageView =
    workspacePageViewFromRoute(props.route) ??
    createCurrentRoutePageView(props.pathname, props.title);
  const codexFeedbackRouteContext = useMemo<WorkspaceCodexFeedbackRouteContext>(() => {
    const pathname = props.pathname?.trim() || buildWorkspaceHomePath();
    const search = props.search?.trim() || "";
    const href =
      typeof window === "undefined"
        ? undefined
        : `${window.location.origin}${pathname}${search}`;
    return {
      pathname,
      ...(search ? { search } : {}),
      ...(href ? { href } : {}),
      routeKind: props.route.kind,
      routeTitle: props.title,
    };
  }, [props.pathname, props.route.kind, props.search, props.title]);
  const {
    workspaceLayout,
    updateWorkspaceLayout,
    setWorkspaceLayoutSizes,
  } = useWorkspaceUserLayout({
    currentPageView,
    pathname: props.pathname ?? "",
    search: props.search ?? "",
    navigate: props.onNavigate,
  });
  const workspaceSearch = props.search ?? "";
  const assistantScreenContext = useMemo(() => {
    const activeEntity = props.visibleEntities?.[0];
    return {
      route: {
        kind: props.route.kind,
        title: props.title,
        pathname: props.pathname,
        search: props.search,
      },
      ...(activeEntity ? { activeEntity } : {}),
      layout: {
        mode: workspaceLayout.views.length > 1 ? "split" as const : "single" as const,
        columns: workspaceLayout.views.map((view) => ({
          page: view.page,
          entityId: view.entityId ?? null,
          title: workspacePageViewTitle(view),
        })),
      },
    };
  }, [props.pathname, props.route.kind, props.search, props.title, props.visibleEntities, workspaceLayout.views]);
  useRegisterWorkspaceAssistantScreenContext(assistantScreenContext);
  const [entityModalChatState, setEntityModalChatState] = useState<{
    key: string;
    activeId: string | null;
  } | null>(null);

  useEffect(() => {
    if (activeModalId !== WORKSPACE_ENTITY_MODAL_ID) {
      setEntityModalChatState(null);
    }
  }, [activeModalId]);

  useWorkspaceModalRenderer(
    WORKSPACE_QUICK_NOTE_MODAL_ID,
    useCallback(
      () => (
        <WorkspaceModalDialog
          open={quickNoteModalOpen}
          onClose={closeQuickNoteModal}
          ariaLabel="Quick note"
          panelStyle={{
            width: "min(100%, 36rem)",
            maxWidth: "36rem",
            padding: "0.85rem 1rem 1rem",
          }}
        >
          <DashboardQuickNote
            variant="modal"
            label="Quick note"
            onFiled={closeQuickNoteModal}
          />
        </WorkspaceModalDialog>
      ),
      [closeQuickNoteModal, quickNoteModalOpen],
    ),
  );

  useWorkspaceModalRenderer(
    WORKSPACE_AGENT_PROMPT_MODAL_ID,
    useCallback(
      () => (
        <WorkspaceAgentPromptDialog
          open={agentPromptModal.isOpen}
          launch={agentPromptLaunch}
          defaultWorkspaceContext={assistantContext?.workspaceContext ?? null}
          onClose={agentPromptModal.close}
        />
      ),
      [agentPromptLaunch, agentPromptModal.close, agentPromptModal.isOpen, assistantContext?.workspaceContext],
    ),
  );

  useWorkspaceModalRenderer(
    WORKSPACE_CODEX_FEEDBACK_MODAL_ID,
    useCallback(
      () => (
        <WorkspaceCodexFeedbackDialog
          open={codexFeedbackModal.isOpen}
          routeContext={codexFeedbackRouteContext}
          onClose={codexFeedbackModal.close}
        />
      ),
      [codexFeedbackModal.close, codexFeedbackModal.isOpen, codexFeedbackRouteContext],
    ),
  );

  useEffect(() => {
    const onOpenAgentPrompt = (event: Event) => {
      const detail =
        event instanceof CustomEvent && event.detail && typeof event.detail === "object"
          ? (event.detail as WorkspaceAgentPromptLaunchDetail)
          : undefined;
      openAgentPrompt(detail);
    };
    window.addEventListener("center:workspace-agent-prompt", onOpenAgentPrompt);
    return () => window.removeEventListener("center:workspace-agent-prompt", onOpenAgentPrompt);
  }, [openAgentPrompt]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        !isWorkspaceShortcutKey(event, "k", "KeyK") ||
        !isWorkspaceMetaPressed(event) ||
        event.ctrlKey ||
        isWorkspaceAltPressed(event) ||
        !event.shiftKey ||
        (activeModalId != null && activeModalId !== WORKSPACE_QUICK_NOTE_MODAL_ID)
      ) {
        return;
      }
      event.preventDefault();
      openQuickNoteModal();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [activeModalId, openQuickNoteModal]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        !isWorkspaceShortcutKey(event, "a", "KeyA") ||
        !isWorkspaceMetaPressed(event) ||
        event.ctrlKey ||
        !isWorkspaceAltPressed(event) ||
        event.shiftKey
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      openAgentPrompt();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [openAgentPrompt]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        !effectiveAppIsDevelopment ||
        !isWorkspaceShortcutKey(event, "c", "KeyC") ||
        !isWorkspaceMetaPressed(event) ||
        event.ctrlKey ||
        !isWorkspaceAltPressed(event) ||
        event.shiftKey
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      codexFeedbackModal.open();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [codexFeedbackModal, effectiveAppIsDevelopment]);

  const dockChat = useCallback(
    async (chatId: string | null) => {
      if (!chatId) {
        return;
      }
      const nextView = workspacePageViewFromDragData({
        type: "page",
        page: "chats",
        entityId: chatId,
        title: "Chat",
      });
      if (!nextView) {
        return;
      }
      const baseViews = currentPageView ? [currentPageView] : workspaceLayout.views;
      const viewsById = new Map(baseViews.map((view) => [view.id, view]));
      viewsById.set(nextView.id, nextView);
      const views = Array.from(viewsById.values()).slice(0, 4);
      await updateWorkspaceLayout({ views, sizes: equalWorkspacePageSplitSizes(views.length) });
    },
    [currentPageView, updateWorkspaceLayout, workspaceLayout.views],
  );

  const canDockEntity = useCallback((detail: WorkspaceEntityDragData) => {
    const entity = normalizeWorkspaceEntityReference(detail.entity);
    return DEFAULT_WORKSPACE_DOCKED_COLUMN_ENTITY_TYPES[entity.entityType] != null;
  }, []);

  const getDockEntityDropPreview = useCallback(
    (detail: WorkspaceEntityDragData): WorkspaceEntityDropPreviewContent | null => {
      const entity = normalizeWorkspaceEntityReference(detail.entity);
      const dockedColumnKind = DEFAULT_WORKSPACE_DOCKED_COLUMN_ENTITY_TYPES[entity.entityType];
      if (dockedColumnKind !== "chat") {
        return null;
      }
      return {
        title: workspaceLayout.views.some((view) => view.page === "chats" && view.entityId === entity.entityId)
          ? "Chat already open"
          : "Open chat beside this page",
        entityLabel: detail.label ?? "Chat",
        description: "Drop to open this chat as a temporary column tab.",
        icon: <FiMessageCircle size={18} aria-hidden />,
        tabLabel: "Chat",
        railLabel: "Chat",
      };
    },
    [workspaceLayout.views],
  );

  const dockEntity = useCallback(
    (detail: WorkspaceEntityDragData) => {
      const entity = normalizeWorkspaceEntityReference(detail.entity);
      const dockedColumnKind = DEFAULT_WORKSPACE_DOCKED_COLUMN_ENTITY_TYPES[entity.entityType];
      if (dockedColumnKind === "chat") {
        void dockChat(entity.entityId);
      }
    },
    [dockChat],
  );

  const openChatRoute = useCallback(
    (chatId: string | null) => {
      if (!chatId) {
        props.onNavigate(buildWorkspaceChatsPath());
        return;
      }
      props.onNavigate(buildWorkspaceChatsPath(chatId));
    },
    [props.onNavigate],
  );

  useWorkspaceEntityModalRenderer(
    "center.chat",
    useCallback(
      (context) => {
        if (context.entity.entityType !== "center.chat") {
          return null;
        }
        const chatEntityKey = context.entity.isNew
          ? `new:${context.entity.entityType}`
          : `${context.entity.entityType}:${context.entity.entityId}`;
        const initialChatId = context.entity.isNew ? undefined : context.entity.entityId || undefined;
        const activeChatId =
          entityModalChatState?.key === chatEntityKey
            ? entityModalChatState.activeId
            : initialChatId ?? null;
        const modalTitle = "Chat";
        return {
          title: modalTitle,
          ariaLabel: modalTitle,
          hideTitle: true,
          actions: (
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                onClick={() => openChatRoute(activeChatId)}
                title="Open full chat page"
                aria-label="Open full chat page"
              >
                <FiExternalLink size={14} aria-hidden />
              </WorkspaceButton>
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                disabled={!activeChatId}
                onClick={() => {
                  void dockChat(activeChatId).then(context.close);
                }}
                title="Dock chat"
                aria-label="Dock chat"
              >
                <FiMessageCircle size={14} aria-hidden />
              </WorkspaceButton>
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                onClick={context.close}
                title="Close chat"
                aria-label="Close chat"
              >
                <FiX size={14} aria-hidden />
              </WorkspaceButton>
            </div>
          ),
          body: (
            <CenterWorkspaceAgents
              sessionId={initialChatId}
              navigate={props.onNavigate}
              search={workspaceSearch}
              surface="chats"
              variant="compact"
              newConversationKey={context.entity.isNew ? chatEntityKey : null}
              initialComposerFocusKey={chatEntityKey}
              forceDefaultComposerModelOnMount
              onActiveChatChange={(chatId) => {
                setEntityModalChatState((current) =>
                  current?.key === chatEntityKey && current.activeId === chatId
                    ? current
                    : { key: chatEntityKey, activeId: chatId },
                );
              }}
            />
          ),
        };
      },
      [
        dockChat,
        entityModalChatState,
        openChatRoute,
        props.onNavigate,
        workspaceSearch,
      ],
    ),
  );

  const dockedColumnViews = useMemo<WorkspaceDockedColumnView[]>(() => [], []);
  const routeHelpPageView = useMemo(
    () => createWorkspaceLayoutPageView("route_help", null),
    [],
  );
  const layoutViews = currentPageView
    ? (() => {
        const byId = new Map(workspaceLayout.views.map((view) => [view.id, view]));
        if (!byId.has(currentPageView.id)) {
          const samePageIndex = workspaceLayout.views.findIndex((view) => view.page === currentPageView.page);
          if (samePageIndex >= 0) {
            return workspaceLayout.views.map((view, index) =>
              index === samePageIndex ? currentPageView : view,
            );
          }
          return [currentPageView, ...workspaceLayout.views].slice(0, 4);
        }
        return workspaceLayout.views.map((view) =>
          view.id === currentPageView.id ? currentPageView : view,
        );
      })()
    : [];
  const combinedPageViews = currentPageView && layoutViews.length > 1 ? layoutViews : [];
  const routeHelpSplitOpen = layoutViews.some((view) => view.page === "route_help");
  const openRouteHelpSplit = useCallback(() => {
    if (!currentPageView) {
      return;
    }
    const sourceViews = layoutViews.length > 0 ? layoutViews : [currentPageView];
    const withoutHelp = sourceViews.filter((view) => view.page !== "route_help");
    const nextBaseViews = withoutHelp.some((view) => view.id === currentPageView.id)
      ? withoutHelp
      : [currentPageView, ...withoutHelp];
    const nextViews = [...nextBaseViews.slice(0, 3), routeHelpPageView];
    void updateWorkspaceLayout({
      views: nextViews,
      sizes: equalWorkspacePageSplitSizes(nextViews.length),
    });
  }, [currentPageView, layoutViews, routeHelpPageView, updateWorkspaceLayout]);
  const navigateWithPersistentRouteHelp = useCallback(
    (nextPathname: string, nextSearch?: string) => {
      const nextRoute = parseWorkspacePath(nextPathname);
      const nextView =
        (nextRoute ? workspacePageViewFromRoute(nextRoute) : null) ??
        createCurrentRoutePageView(nextPathname, "Page");
      if (!routeHelpSplitOpen) {
        props.onNavigate(nextPathname, nextSearch);
        return;
      }
      const helpView = layoutViews.find((view) => view.page === "route_help") ?? routeHelpPageView;
      const nextViews = [nextView, helpView];
      props.onNavigate(
        workspacePathFromPageView(nextView),
        replaceWorkspaceSplitSearch(nextSearch ?? "", nextViews),
      );
    },
    [layoutViews, props.onNavigate, routeHelpPageView, routeHelpSplitOpen],
  );
  const navigateWorkspacePageView = useCallback(
    (sourceView: WorkspaceLayoutPageView, nextPathname: string, nextSearch?: string) => {
      if (sourceView.page === "route_help") {
        props.onNavigate(
          props.pathname ?? buildWorkspaceHomePath(),
          replaceWorkspaceSplitSearch(nextSearch ?? workspaceSearch, combinedPageViews),
        );
        return;
      }
      if (combinedPageViews.length <= 1) {
        props.onNavigate(nextPathname, nextSearch);
        return;
      }
      const nextRoute = parseWorkspacePath(nextPathname);
      const nextView = nextRoute ? workspacePageViewFromRoute(nextRoute) : null;
      const sourceIndex = combinedPageViews.findIndex((view) => view.id === sourceView.id);
      if (!nextView || sourceIndex < 0) {
        props.onNavigate(nextPathname, nextSearch);
        return;
      }
      const nextViews = combinedPageViews.map((view, index) =>
        index === sourceIndex ? nextView : view,
      );
      const nextPrimaryPath =
        currentPageView?.id === sourceView.id
          ? workspacePathFromPageView(nextView)
          : props.pathname ?? workspacePathFromPageView(currentPageView ?? nextView);
      props.onNavigate(
        nextPrimaryPath,
        replaceWorkspaceSplitSearch(nextSearch ?? workspaceSearch, nextViews),
      );
    },
    [combinedPageViews, currentPageView, props.onNavigate, props.pathname, workspaceSearch],
  );
  const renderWorkspacePageView = useCallback(
    (view: WorkspaceLayoutPageView) => {
      const navigateColumn = (nextPathname: string, nextSearch?: string) =>
        navigateWorkspacePageView(view, nextPathname, nextSearch);
      if (view.page === "current_route") {
        return props.children;
      }
      if (view.page === "route_help") {
        const routeHelpPath = props.pathname?.trim() || workspacePathFromPageView(currentPageView ?? view);
        return (
          <WorkspaceRouteHelpDocumentsPage
            routePath={routeHelpPath}
            routeTitle={props.title}
            search={workspaceSearch}
            navigate={navigateColumn}
          />
        );
      }
      if (view.page === "documents") {
        return (
          <CenterWorkspaceDocuments
            documentId={view.entityId ?? undefined}
            search={workspaceSearch}
            navigate={navigateColumn}
            suppressRouteFallbackNavigation
          />
        );
      }
      if (view.page === "chats") {
        return (
          <CenterWorkspaceAgents
            sessionId={view.entityId ?? undefined}
            navigate={navigateColumn}
            search={workspaceSearch}
            surface="chats"
          />
        );
      }
      if (view.page === "friends") {
        return <CenterWorkspaceFriends />;
      }
      if (view.page === "timeline") {
        return (
          <WorkspaceTimelineTopBarProvider>
            <CenterWorkspaceTimeline navigate={navigateColumn} />
          </WorkspaceTimelineTopBarProvider>
        );
      }
      if (view.page === "canvas") {
        return (
          <CenterWorkspaceCanvas
            canvasId={view.entityId ?? undefined}
            search={workspaceSearch}
            navigate={navigateColumn}
          />
        );
      }
      if (view.page === "assets") {
        if (!effectiveAppIsDevelopment) {
          return (
            <AccessDenied
              detail="This area is available in development only."
              onBackToWorkspace={() => navigateColumn(buildWorkspaceHomePath())}
            />
          );
        }
        return (
          <CenterWorkspaceAssets
            assetId={view.entityId ?? undefined}
            search={workspaceSearch}
            navigate={navigateColumn}
          />
        );
      }
      if (view.page === "queries") {
        return <CenterWorkspaceQueries queryId={view.entityId ?? undefined} navigate={navigateColumn} />;
      }
      if (view.page === "widgets") {
        if (!isAppFeatureEnabled("widgets")) {
          return null;
        }
        return (
          <CenterWorkspaceWidgets
            templateId={view.entityId ?? undefined}
            navigate={navigateColumn}
          />
        );
      }
      if (view.page === "visual_lab") {
        return (
          <Suspense fallback={<p style={{ ...mutedStyle(), margin: 0 }}>Loading visual lab...</p>}>
            <LazyCenterVisualLabApp
              basePath={buildWorkspaceVisualLabPath()}
              fullViewport={false}
              showInspectorPanel={false}
              showToolToolbar={false}
            />
          </Suspense>
        );
      }
      if (view.page === "files") {
        const selectedFileId = view.entityId ?? undefined;
        const currentFolder = view.params?.folder ?? parseWorkspaceFilesFolderFromSearch(workspaceSearch);
        return (
          <WorkspacePersistedColumnSplit
            storageKey={`files:${view.id}`}
            initialSizes={[58, 42]}
            minWidths={[280, 240]}
            leftPadding="0"
            contentPanel="right"
            primaryPanel="right"
            collapseSupportingBelowPx={720}
            leftPanel={
              <CenterWorkspaceFileBrowser
                currentFolder={currentFolder}
                onChangeFolder={(nextFolder) =>
                  navigateColumn(
                    buildWorkspaceFilesPath(nextFolder === "(root)" ? undefined : nextFolder),
                  )
                }
                navigate={(nextPathname, nextSearch) =>
                  navigateColumn(nextPathname, nextSearch ?? workspaceSearch)
                }
              />
            }
            rightPanel={
              selectedFileId ? (
                <CenterWorkspaceFileDetail
                  fileId={selectedFileId}
                  currentFolder={currentFolder}
                  navigate={(nextPathname, nextSearch) => navigateColumn(nextPathname, nextSearch)}
                />
              ) : null
            }
            rightEmpty={<p style={{ ...mutedStyle(), margin: 0 }}>Select a file to view details.</p>}
          />
        );
      }
      if (view.page === "preview") {
        return (
          <CenterWorkspacePreviewSurface
            previewTarget={readWorkspacePreviewTargetFromSearch(workspaceSearch)}
            onOpenFiles={() => navigateColumn(buildWorkspaceFilesPath(), "")}
            onOpenFileLink={(fileLink) =>
              navigateColumn(
                buildWorkspaceFilesPath(getWorkspaceFolderFromPreviewFileLink(fileLink)),
                "",
              )
            }
            onOpenRuns={() => navigateColumn(buildWorkspacePatchboardPath(), "")}
          />
        );
      }
      return props.children;
    },
    [currentPageView, navigateWorkspacePageView, props.children, props.pathname, props.title, workspaceSearch],
  );
  const closeWorkspaceSplitPage = useCallback(
    (closedIndex: number) => {
      if (combinedPageViews.length <= 1) {
        return;
      }
      const remainingViews = combinedPageViews.filter((_, index) => index !== closedIndex);
      if (remainingViews.length === 0) {
        return;
      }
      const closedCurrentPage = closedIndex === 0;
      const nextPrimaryView = closedCurrentPage ? remainingViews[0] : null;
      const nextPathname = nextPrimaryView ? workspacePathFromPageView(nextPrimaryView) : props.pathname ?? buildWorkspaceHomePath();
      props.onNavigate(nextPathname, replaceWorkspaceSplitSearch(workspaceSearch, remainingViews));
    },
    [combinedPageViews, props, workspaceSearch],
  );
  const combinedPageContent = combinedPageViews.length > 1 ? (
    <WorkspacePageSplit
      views={combinedPageViews.map((view, index) => ({
        id: view.id,
        title: workspacePageViewTitle(view),
        closeLabel: `Close ${workspacePageViewTitle(view)} split`,
        onClose: () => closeWorkspaceSplitPage(index),
        children: renderWorkspacePageView(view),
      }))}
      sizes={workspaceLayout.sizes}
      onSizesChange={(sizes) => {
        setWorkspaceLayoutSizes(sizes);
      }}
    />
  ) : (
    props.children
  );
  const topBarStatusSlot = shouldUseMinimalWorkspaceChrome(props.workspaceChromeMode ?? "default")
    ? props.topBarStatusSlot
    : (
    <>
      {props.topBarStatusSlot}
      {shouldShowWorkspaceRunningAgentLocationChips(props.route) ? (
        <WorkspaceRunningAgentLocationChips route={props.route} navigate={props.onNavigate} />
      ) : null}
    </>
  );
  const onWorkspacePageDrop = useCallback(
    (page: WorkspacePageDragData) => {
      if (!currentPageView) {
        return;
      }
      const droppedView = workspacePageViewFromDragData(page);
      if (!droppedView) {
        return;
      }
      const sourceViews = layoutViews.length > 0 ? layoutViews : [currentPageView];
      const byId = new Map<string, WorkspaceLayoutPageView>(
        sourceViews.map((view) => [view.id, view]),
      );
      byId.set(droppedView.id, droppedView);
      const views = Array.from(byId.values()).slice(0, 4);
      void updateWorkspaceLayout({ views, sizes: equalWorkspacePageSplitSizes(views.length) });
    },
    [currentPageView, layoutViews, updateWorkspaceLayout],
  );
  const showWorkspaceEncryptionLoadingScreen =
    workspaceEncryptionGate.blocksPage === true && workspaceEncryptionGate.status === "checking";

  if (showWorkspaceEncryptionLoadingScreen) {
    return <WorkspaceSessionLoading />;
  }

  if (workspaceEncryptionGate.blocksPage === true) {
    return <WorkspaceEncryptionSetupGate gate={workspaceEncryptionGate} />;
  }

  if (workspaceVmRuntimeGate.blocksPage === true) {
    return <WorkspaceVmRuntimeGate gate={workspaceVmRuntimeGate} />;
  }

  return (
    <>
      <WorkspaceLayout
        {...props}
        workspaceEncryptionGate={workspaceEncryptionGate}
        onNavigate={navigateWithPersistentRouteHelp}
        dockedColumnViews={dockedColumnViews}
        canDockEntity={canDockEntity}
        getDockEntityDropPreview={getDockEntityDropPreview}
        onDockEntity={dockEntity}
        onWorkspacePageDrop={onWorkspacePageDrop}
        onOpenRouteHelp={openRouteHelpSplit}
        splitPageViews={combinedPageViews}
        topBarStatusSlot={topBarStatusSlot}
        hideTitle={props.hideTitle === true || combinedPageViews.length > 1}
      >
        {combinedPageContent}
      </WorkspaceLayout>
      <SelectionMarqueeLayer />
      <WorkspaceModalOutlet />
    </>
  );
}

function WorkspaceGuardedPlaceholder(props: WorkspaceLayoutProps) {
  return (
    <WorkspaceModalProvider pathname={props.pathname} search={props.search} navigate={props.onNavigate}>
      <WorkspaceAssistantProvider>
        <SelectionProvider>
          <WorkspaceEntityModalProvider navigate={props.onNavigate}>
            <WorkspaceEntityRoleViewProvider navigate={props.onNavigate}>
              <WorkspaceProtectedFieldsProvider navigate={props.onNavigate}>
                <WorkspaceSelectionQuickLook navigate={props.onNavigate} />
                <WorkspaceAssetImageFilterEntityModalRenderer />
                <WorkspaceFileEntityModalRenderer />
                <CenterPasskeySimulationPromptHost />
                <WorkspaceChromeErrorBoundary
                  key={`page:${props.route.kind}:${props.title}`}
                  surfaceTitle={props.title}
                  fallbackKind="page"
                  onBackToWorkspace={() => props.onNavigate(buildWorkspaceHomePath())}
                >
                  <WorkspaceGuardedPlaceholderInner {...props} />
                </WorkspaceChromeErrorBoundary>
              </WorkspaceProtectedFieldsProvider>
            </WorkspaceEntityRoleViewProvider>
          </WorkspaceEntityModalProvider>
        </SelectionProvider>
      </WorkspaceAssistantProvider>
    </WorkspaceModalProvider>
  );
}

function WorkspaceImpersonationRoute({
  clerkUserId,
  search,
}: {
  clerkUserId: string;
  search: string;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("Preparing impersonation...");

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const params = new URLSearchParams(search);
        if (!cancelled) {
          await startWorkspaceImpersonation({
            run: runAction,
            clerkUserId,
            workspaceId: params.get("workspaceId")?.trim() || undefined,
            requestOrigin: window.location.origin,
            onStatus: (message) => {
              if (!cancelled) {
                setStatusMessage(message);
              }
            },
          });
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        setErrorMessage(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to prepare the impersonation route.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clerkUserId, search]);

  return (
    <div style={shellStyle()}>
      <header style={{ marginBottom: "0.5rem" }}>
        <p style={{ ...mutedStyle(), marginTop: 0 }}>Center workspace</p>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 600, margin: 0 }}>Preparing impersonation</h1>
      </header>
      <p style={{ margin: "0 0 0.5rem", maxWidth: "40rem" }}>{statusMessage}</p>
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.impersonation" message={errorMessage} />
      ) : (
        <p style={{ ...mutedStyle(), maxWidth: "40rem" }}>
          This route opens the selected user's workspace session for admin review.
        </p>
      )}
    </div>
  );
}

function isWorkspaceHomePathname(p: string): boolean {
  return p === "/workspace" || p === "/workspace/";
}

function isDeepWorkspaceSurfacePathname(p: string): boolean {
  return (
    p.startsWith("/workspace/documents") ||
    p.startsWith("/workspace/friends") ||
    p.startsWith("/workspace/listings") ||
    p.startsWith("/workspace/timeline") ||
    p.startsWith("/workspace/canvas") ||
    p.startsWith("/workspace/chats") ||
    p.startsWith("/workspace/queries") ||
    p.startsWith("/workspace/widgets") ||
    p.startsWith("/workspace/preview") ||
    p.startsWith("/workspace/visual-lab") ||
    p.startsWith("/workspace/files/") ||
    p === "/workspace/files" ||
    p === "/workspace/files/" ||
    p.startsWith("/workspace/runs/") ||
    p === "/workspace/patchboard" ||
    p === "/workspace/patchboard/"
  );
}

function buildRouteVisibleEntities(route: WorkspaceRoute | null): WorkspaceVisibleEntity[] {
  if (route == null) {
    return [];
  }
  switch (route.kind) {
    case "document":
      return [{ entityType: "center.document", entityId: route.documentId }];
    case "file":
      return [{ entityType: "center.file", entityId: route.fileId }];
    case "chats":
      return route.sessionId ? [{ entityType: "center.chat", entityId: route.sessionId }] : [];
    case "canvas":
      return route.canvasId ? [{ entityType: "center.canvas", entityId: route.canvasId }] : [];
    case "queries":
      return route.queryId ? [{ entityType: "center.query", entityId: route.queryId }] : [];
    case "widgets":
      return route.templateId ? [{ entityType: "center.widget.template", entityId: route.templateId }] : [];
    default:
      return [];
  }
}


function shouldShowWorkspaceControl(route: WorkspaceRoute): boolean {
  switch (route.kind) {
    case "home":
    case "friends":
    case "chats":
    case "documents":
    case "document":
    case "timeline":
    case "canvas":
    case "assets":
    case "queries":
    case "widgets":
    case "visual_lab":
    case "files":
    case "file":
    case "preview":
      return true;
    case "patchboard":
    case "passkey_prf_test":
    case "kitchen_sink":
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
  }
}

function shouldBlockForWorkspaceEncryption(route: WorkspaceRoute): boolean {
  switch (route.kind) {
    case "admin_home":
    case "admin_workspaces":
    case "admin_workspace":
    case "admin_users":
    case "admin_user":
    case "admin_invites":
    case "admin_jobs":
    case "impersonate":
    case "passkey_prf_test":
    case "kitchen_sink":
    case "register":
      return false;
    default:
      return true;
  }
}

function shouldBlockForWorkspaceVmRuntime(route: WorkspaceRoute): boolean {
  switch (route.kind) {
    case "admin_home":
    case "admin_workspaces":
    case "admin_workspace":
    case "admin_users":
    case "admin_user":
    case "admin_invites":
    case "admin_jobs":
    case "impersonate":
    case "passkey_prf_test":
    case "kitchen_sink":
    case "register":
      return false;
    default:
      return true;
  }
}

function shouldShowWorkspaceRunningAgentLocationChips(route: WorkspaceRoute): boolean {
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
export function CenterWorkspaceShell({ pathname, search, navigate }: CenterWorkspaceShellProps) {
  const {
    authStatus,
    authStatusMessage,
    isAuthenticated,
    role,
    isAuthReady,
    isViewingAsOtherUser,
    refreshSession,
    signOut,
    viewerProfile,
    workspace,
    workspaces,
    capabilities,
    visualOverrides,
  } = useCenterSession();
  const resolvedWorkspace =
    workspace != null &&
    typeof workspace.id === "string" &&
    typeof workspace.name === "string" &&
    typeof workspace.isDefault === "boolean"
      ? workspace
      : undefined;
  const resolvedWorkspaces = Array.isArray(workspaces) ? workspaces : [];
  const route = useMemo(() => parseWorkspacePath(pathname), [pathname]);
  const requestedWorkspaceChromeMode = useMemo(
    () => readWorkspaceChromeModeFromSearch(search),
    [search],
  );
  const persistedWorkspaceChromeMode = useMemo(() => readPersistedWorkspaceChromeMode(), []);
  const workspaceChromeMode: WorkspaceChromeMode =
    persistedWorkspaceChromeMode ?? requestedWorkspaceChromeMode;
  const minimalWorkspaceChrome = shouldUseMinimalWorkspaceChrome(workspaceChromeMode);
  const showProtectedStorageNotice = true;
  const [protectedStorageNeedsAttention, setProtectedStorageNeedsAttention] = useState(false);
  const handleProtectedStorageAttentionChange = useCallback((needsAttention: boolean) => {
    setProtectedStorageNeedsAttention(needsAttention);
  }, []);
  const routeVisibleEntities = useMemo(() => buildRouteVisibleEntities(route), [route]);
  const currentFilesFolder = useMemo(
    () =>
      route?.kind === "files"
        ? route.folder
        : parseWorkspaceFilesFolderFromSearch(search),
    [route, search],
  );
  const previewTarget = useMemo(() => readWorkspacePreviewTargetFromSearch(search), [search]);
  const assistantStreamParams = useMemo(() => {
    const params = new URLSearchParams(search);
    return {
      sid: params.get("assistantSid")?.trim() || undefined,
      wsPath: params.get("assistantWsPath")?.trim() || undefined,
    };
  }, [search]);
  const [runtimeErrorMessage, setRuntimeErrorMessage] = useState<string | null>(null);
  const runtimeErrorTimerRef = useRef<number | null>(null);
  const prevPathnameRef = useRef(pathname);
  const prevPathname = prevPathnameRef.current;
  const shouldClearActivePlaceholder =
    isWorkspaceHomePathname(pathname) &&
    isDeepWorkspaceSurfacePathname(prevPathname) &&
    prevPathname !== pathname;

  useEffect(() => {
    if (shouldClearActivePlaceholder) {
      persistClearActivePlaceholder();
    }
    prevPathnameRef.current = pathname;
  }, [pathname, shouldClearActivePlaceholder]);

  useEffect(() => {
    setRuntimeErrorMessage(null);
  }, [pathname]);

  useEffect(() => {
    if (!showProtectedStorageNotice) {
      setProtectedStorageNeedsAttention(false);
    }
  }, [showProtectedStorageNotice]);

  useEffect(() => {
    return () => {
      if (runtimeErrorTimerRef.current != null) {
        window.clearTimeout(runtimeErrorTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const scheduleRuntimeErrorMessage = (nextMessage: string) => {
      if (runtimeErrorTimerRef.current != null) {
        window.clearTimeout(runtimeErrorTimerRef.current);
      }
      runtimeErrorTimerRef.current = window.setTimeout(() => {
        setRuntimeErrorMessage(nextMessage);
        showWorkspaceErrorToast(nextMessage, "workspace.runtime");
        runtimeErrorTimerRef.current = null;
      }, 0);
    };

    const normalizeRuntimeError = (value: unknown): string | null => {
      if (value instanceof Error && value.message.trim() !== "") {
        return value.message;
      }
      if (typeof value === "string" && value.trim() !== "") {
        return value;
      }
      if (
        typeof value === "object" &&
        value != null &&
        "message" in value &&
        typeof (value as { message?: unknown }).message === "string"
      ) {
        const message = (value as { message: string }).message.trim();
        if (message !== "") {
          return message;
        }
      }
      return null;
    };

    const shouldIgnoreRuntimeMessage = (message: string): boolean => {
      const normalizedMessage = message.trim();
      if (normalizedMessage === "") {
        return true;
      }
      if (normalizedMessage.startsWith("Warning: ")) {
        return true;
      }
      if (normalizedMessage.startsWith("The above error occurred in the <")) {
        return true;
      }
      if (normalizedMessage.includes("Could not Fast Refresh")) {
        return true;
      }
      return false;
    };

    const onWindowError = (event: ErrorEvent) => {
      const nextMessage =
        normalizeRuntimeError(event.error) ??
        (typeof event.message === "string" && event.message.trim() !== "" ? event.message : null);
      if (nextMessage && !shouldIgnoreRuntimeMessage(nextMessage)) {
        scheduleRuntimeErrorMessage(nextMessage);
      }
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const nextMessage = normalizeRuntimeError(event.reason);
      if (nextMessage && !shouldIgnoreRuntimeMessage(nextMessage)) {
        scheduleRuntimeErrorMessage(nextMessage);
      }
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, []);

  const navigateWithinWorkspace = useCallback(
    (nextPathname: string, nextSearch?: string) => {
      const nextRoute = parseWorkspacePath(nextPathname);
      const normalizedSearch =
        nextSearch == null
          ? replaceWorkspaceContractSessionSearch(search, null)
          : nextSearch.startsWith("?")
            ? nextSearch
            : `?${nextSearch}`;
      const explicitWorkspaceId =
        new URLSearchParams(normalizedSearch).get("workspaceId")?.trim() ?? "";
      const hasExplicitAccessibleWorkspace =
        explicitWorkspaceId !== "" &&
        resolvedWorkspaces.some((workspace) => workspace.id === explicitWorkspaceId);
      const resolvedSearch =
        nextRoute?.kind === "impersonate"
          ? normalizedSearch
          : hasExplicitAccessibleWorkspace
            ? normalizedSearch
          : replaceWorkspaceSearch(normalizedSearch, resolvedWorkspace);
      navigate(
        nextPathname,
        resolvedSearch,
      );
    },
    [navigate, resolvedWorkspace, resolvedWorkspaces, search],
  );

  const navigateWithinChats = useCallback(
    (nextPathname: string, nextSearch?: string) => {
      navigateWithinWorkspace(nextPathname, nextSearch);
    },
    [navigateWithinWorkspace],
  );

  useEffect(() => {
    const onTalkAboutEntity = (event: Event) => {
      const detail = (event as CustomEvent<WorkspaceTalkAboutEntityDetail>).detail;
      if (!detail?.entity) {
        return;
      }
      const entity = normalizeWorkspaceEntityReference(detail.entity);
      if (!entity.entityType || !entity.entityId) {
        return;
      }
      const label = detail.label?.trim() || `${entity.entityType} ${entity.entityId}`;
      const sources =
        detail.sources && detail.sources.length > 0
          ? detail.sources
          : [
              {
                kind: "entity",
                data: {
                  entityType: entity.entityType,
                  entityId: entity.entityId,
                  ...(entity.revisionId ? { revisionId: entity.revisionId } : {}),
                  label,
                  ...(detail.path ? { path: detail.path } : {}),
                  ...(detail.text ? { text: detail.text } : {}),
                },
              },
            ];
      void (async () => {
        try {
          const raw = (await runAction({
            action: "center.workspace.assistant.send",
            opts: {
              message: `Let's talk about ${label}.`,
              presetId: "workspace-api",
              sources,
              related: [entity],
              workspaceContext: route
                ? {
                    route: {
                      kind: route.kind,
                      pathname,
                      search,
                    },
                    activeEntity: entity,
                    visibleEntities: routeVisibleEntities,
                    selectedEntities: [],
                    layout: {
                      mode: "single",
                      columns: [
                        {
                          page: route.kind,
                          entityId: "entityId" in route ? String(route.entityId ?? "") : null,
                        },
                      ],
                    },
                  }
                : undefined,
            },
          })) as { thread?: { id?: string }; sid?: string; wsPath?: string };
          const threadId = raw.thread?.id?.trim();
          const sid = raw.sid?.trim();
          if (!threadId || !sid) {
            throw new Error("Assistant did not return a live stream id.");
          }
          const params = new URLSearchParams(search);
          params.set("assistantSid", sid);
          if (raw.wsPath?.trim()) {
            params.set("assistantWsPath", raw.wsPath.trim());
          } else {
            params.delete("assistantWsPath");
          }
          navigateWithinWorkspace(buildWorkspaceChatsPath(threadId), params.toString());
        } catch (error) {
          setRuntimeErrorMessage(
            error instanceof Error && error.message.trim() !== ""
              ? error.message
              : "Unable to start an assistant conversation for this entity.",
          );
        }
      })();
    };

    window.addEventListener("center:workspace-talk-about-entity", onTalkAboutEntity);
    return () => {
      window.removeEventListener("center:workspace-talk-about-entity", onTalkAboutEntity);
    };
  }, [navigateWithinWorkspace, pathname, route, routeVisibleEntities, search]);

  const changeWorkspace = useCallback((nextWorkspaceId: string) => {
    const nextWorkspace = resolvedWorkspaces.find((row) => row.id === nextWorkspaceId);
    if (!nextWorkspace || nextWorkspace.id === resolvedWorkspace?.id) {
      return;
    }
    navigate(
      pathname,
      replaceWorkspaceSearch(replaceWorkspaceContractSessionSearch(search, null), nextWorkspace),
    );
  }, [navigate, pathname, resolvedWorkspace?.id, resolvedWorkspaces, search]);

  const workspaceControl = resolvedWorkspace ? (
    <WorkspaceSwitcherControl
      workspace={resolvedWorkspace}
      workspaces={resolvedWorkspaces.length > 0 ? resolvedWorkspaces : [resolvedWorkspace]}
      viewerProfile={viewerProfile}
      isViewingAsOtherUser={isViewingAsOtherUser}
      showProtectedStorageNotice={showProtectedStorageNotice}
      onProtectedStorageAttentionChange={handleProtectedStorageAttentionChange}
      onChangeWorkspace={changeWorkspace}
    />
  ) : null;
  const routeWorkspaceControl =
    minimalWorkspaceChrome
      ? undefined
      : route != null && workspaceControl != null && shouldShowWorkspaceControl(route)
        ? workspaceControl
        : undefined;
  const routeWorkspaceControlAttention =
    routeWorkspaceControl != null && showProtectedStorageNotice && protectedStorageNeedsAttention;

  const workspaceTopBarAccountSlot =
    minimalWorkspaceChrome ||
    route?.kind === "patchboard" ||
    route == null ||
    !shouldBlockForWorkspaceEncryption(route)
      ? undefined
      : (
          <CenterWorkspaceNotificationsBell
            navigate={navigateWithinWorkspace}
            viewerProfile={viewerProfile}
          />
        );

  const goWorkspaceHome = () => {
    navigateWithinWorkspace("/workspace");
  };
  const effectiveAppEnv = visualOverrides.effectiveAppEnv;
  const effectiveAppIsDevelopment = effectiveAppEnv === "development";
  const localRouteIslandsAllowed =
    effectiveAppIsDevelopment && capabilities?.localRouteIslandsEnabled === true;

  const isSessionLoading = authStatus === "loading" || !isAuthReady;

  if (isSessionLoading) {
    return <WorkspaceSessionLoading />;
  }

  if (
    route?.kind === "impersonate" &&
    shouldUseLocalWorkspaceImpersonation() &&
    effectiveAppIsDevelopment
  ) {
    return <WorkspaceImpersonationRoute clerkUserId={route.clerkUserId} search={search} />;
  }

  if (authStatus === "session_error") {
    return (
      <WorkspaceSessionUnavailable
        detail={authStatusMessage}
        onRetry={refreshSession}
        onSignOut={signOut}
      />
    );
  }

  if (!isAuthenticated) {
    return <WorkspaceSignedOut />;
  }

  if (route == null) {
    return (
      <WorkspaceGuardedPlaceholder
        title="Unknown workspace route"
        route={{ kind: "home" }}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        <p style={{ margin: 0, maxWidth: "40rem" }}>
          No handler for <code style={{ color: "#cbd5e1" }}>{pathname}</code>.
        </p>
        <WorkspaceButton type="button" appearance="primary" onClick={goWorkspaceHome} style={{ marginTop: "1rem" }}>
          Go to /workspace
        </WorkspaceButton>
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (
    isWorkspaceDevelopmentIslandRoute(route) &&
    !localRouteIslandsAllowed
  ) {
    return (
      <AccessDenied
        detail="This local workspace route is restricted to the authorized development host."
        onBackToWorkspace={goWorkspaceHome}
      />
    );
  }

  if (
    route.kind === "admin_home" ||
    route.kind === "admin_workspaces" ||
    route.kind === "admin_workspace" ||
    route.kind === "admin_users" ||
    route.kind === "admin_user" ||
    route.kind === "admin_invites" ||
    route.kind === "admin_jobs"
  ) {
    if (role !== "admin") {
      return (
        <AccessDenied
          detail="This area is restricted to users with the admin role."
          onBackToWorkspace={goWorkspaceHome}
        />
      );
    }
    if (!localRouteIslandsAllowed && route.kind !== "admin_invites") {
      return (
        <AccessDenied
          detail="This admin area is restricted to the authorized development host."
          onBackToWorkspace={goWorkspaceHome}
        />
      );
    }

    const isAdminSplitRoute =
      route.kind === "admin_workspaces" ||
      route.kind === "admin_workspace" ||
      route.kind === "admin_users" ||
      route.kind === "admin_user";

    const adminTitle =
      route.kind === "admin_workspaces" || route.kind === "admin_workspace"
        ? "Workspaces"
        : route.kind === "admin_users" || route.kind === "admin_user"
          ? "Users"
          : route.kind === "admin_invites"
            ? "Invites"
          : route.kind === "admin_jobs"
            ? "Jobs"
          : "Admin";

    return (
      <WorkspaceGuardedPlaceholder
        title={adminTitle}
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        {isAdminSplitRoute ? (
          <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
            <CenterAdminSection
              route={route}
              navigate={(nextPathname, nextSearch) => navigateWithinWorkspace(nextPathname, nextSearch)}
            />
          </div>
        ) : (
          <CenterAdminSection
            route={route}
            navigate={(nextPathname, nextSearch) => navigateWithinWorkspace(nextPathname, nextSearch)}
          />
        )}
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "home") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Home"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        compactTopBar
        mainScrollOverflow="hidden"
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        suppressUtilityBands
      >
        <CenterWorkspaceResearchEntry navigate={navigateWithinWorkspace} />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "documents" || route.kind === "document") {
    const selectedDocumentId = route.kind === "document" ? route.documentId : undefined;
    return (
      <WorkspaceGuardedPlaceholder
        title="Documents"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceDocuments
          documentId={selectedDocumentId}
          search={search}
          navigate={navigateWithinWorkspace}
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "friends") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Friends"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        <CenterWorkspaceFriends />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "timeline") {
    return (
      <WorkspaceTimelineTopBarProvider>
        <WorkspaceGuardedPlaceholder
          title="Timeline"
          route={route}
          role={role}
          onNavigate={navigateWithinWorkspace}
          pathname={pathname}
          search={search}
          workspaceControl={routeWorkspaceControl}
          workspaceControlAttention={routeWorkspaceControlAttention}
          visibleEntities={routeVisibleEntities}
          headerActions={<WorkspaceTimelineTopBarSlot />}
          topBarAccountSlot={workspaceTopBarAccountSlot}
          runtimeErrorMessage={runtimeErrorMessage}
          onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
          mainScrollOverflow="hidden"
        >
          <CenterWorkspaceTimeline navigate={navigateWithinWorkspace} />
        </WorkspaceGuardedPlaceholder>
      </WorkspaceTimelineTopBarProvider>
    );
  }

  if (route.kind === "canvas") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Canvas"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceCanvas
          canvasId={route.canvasId}
          search={search}
          navigate={navigateWithinWorkspace}
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "assets") {
    if (!effectiveAppIsDevelopment) {
      return (
        <AccessDenied
          detail="This area is available in development only."
          onBackToWorkspace={goWorkspaceHome}
        />
      );
    }

    return (
      <WorkspaceGuardedPlaceholder
        title="Assets"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceAssets
          assetId={route.assetId}
          search={search}
          navigate={navigateWithinWorkspace}
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "chats") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Chats"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceAgents
          sessionId={route.kind === "chats" ? route.sessionId : undefined}
          navigate={navigateWithinChats}
          search={search}
          assistantSid={assistantStreamParams.sid}
          assistantWsPath={assistantStreamParams.wsPath}
          surface="chats"
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "queries") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Queries"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        headerActions={
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            aria-label="New query"
            disabled={route.queryId === "new"}
            onClick={() => navigateWithinWorkspace(buildWorkspaceQueriesPath("new"), search)}
            icon={<MdOutlinePostAdd size={18} />}
            style={{
              opacity: route.queryId === "new" ? 0.65 : 1,
              cursor: route.queryId === "new" ? "default" : "pointer",
            }}
            title="New query"
          />
        }
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceQueries queryId={route.queryId} navigate={navigateWithinWorkspace} />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "widgets" && !isAppFeatureEnabled("widgets")) {
    return (
      <WorkspaceDisabledFeatureRedirect
        navigate={navigateWithinWorkspace}
        pathname={buildWorkspaceHomePath()}
        search={search}
      />
    );
  }

  if (route.kind === "widgets") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Widgets"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterWorkspaceWidgets
          templateId={route.templateId}
          navigate={navigateWithinWorkspace}
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "visual_lab") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Visual Lab"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <Suspense fallback={<p style={{ ...mutedStyle(), margin: 0 }}>Loading visual lab...</p>}>
          <LazyCenterVisualLabApp
            basePath={buildWorkspaceVisualLabPath()}
            fullViewport={false}
            showInspectorPanel={false}
            showToolToolbar={false}
          />
        </Suspense>
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "files" || route.kind === "file") {
    const selectedFileId = route.kind === "file" ? route.fileId : undefined;
    return (
      <WorkspaceGuardedPlaceholder
        title="Files"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        <WorkspacePersistedColumnSplit
          storageKey="files"
          initialSizes={[58, 42]}
          minWidths={[280, 240]}
          leftPadding="0"
          contentPanel="right"
          primaryPanel="right"
          collapseSupportingBelowPx={720}
          leftPanel={
            <CenterWorkspaceFileBrowser
              currentFolder={currentFilesFolder}
              onChangeFolder={(nextFolder) =>
                navigateWithinWorkspace(
                  buildWorkspaceFilesPath(nextFolder === "(root)" ? undefined : nextFolder),
                )
              }
              navigate={(nextPathname, nextSearch) =>
                navigateWithinWorkspace(nextPathname, nextSearch ?? search)
              }
            />
          }
          rightPanel={
            selectedFileId ? (
              <CenterWorkspaceFileDetail
                fileId={selectedFileId}
                currentFolder={currentFilesFolder}
                navigate={(nextPathname, nextSearch) =>
                  navigateWithinWorkspace(nextPathname, nextSearch)
                }
              />
            ) : null
          }
          rightEmpty={
            <p style={{ ...mutedStyle(), margin: 0 }}>Select a file to view details.</p>
          }
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "preview") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Preview"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        <CenterWorkspacePreviewSurface
          previewTarget={previewTarget}
          onOpenFiles={() => navigateWithinWorkspace(buildWorkspaceFilesPath(), "")}
          onOpenFileLink={(fileLink) =>
            navigateWithinWorkspace(
              buildWorkspaceFilesPath(getWorkspaceFolderFromPreviewFileLink(fileLink)),
              "",
            )
          }
          onOpenRuns={() => navigateWithinWorkspace(buildWorkspacePatchboardPath(), "")}
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "patchboard") {
    return (
      <WorkspaceGuardedPlaceholder
        title="Patchboard"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        headerActions={undefined}
        topBarStatusSlot={undefined}
        compactTopBar
        mainScrollOverflow="hidden"
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        suppressUtilityBands
      >
        <WorkspaceSurfacePlaceholder
          icon={<FiMessageCircle size={22} strokeWidth={1.75} />}
          title="Patchboard"
          description="Runs is being replaced by Patchboard. This area will host Patchboard messaging and channels for your workspace."
        />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "passkey_prf_test") {
    if (!effectiveAppIsDevelopment) {
      return (
        <AccessDenied
          detail="This test page is available in development only."
          onBackToWorkspace={goWorkspaceHome}
        />
      );
    }

    return (
      <WorkspaceGuardedPlaceholder
        title="PRF Test"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
        mainScrollOverflow="hidden"
      >
        <CenterPasskeyPrfTest />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "kitchen_sink") {
    if (!effectiveAppIsDevelopment) {
      return (
        <AccessDenied
          detail="The kitchen sink reference is available in development only."
          onBackToWorkspace={goWorkspaceHome}
        />
      );
    }

    return (
      <WorkspaceGuardedPlaceholder
        title="Kitchen Sink"
        route={route}
        role={role}
        onNavigate={navigateWithinWorkspace}
        pathname={pathname}
        search={search}
        workspaceControl={routeWorkspaceControl}
        workspaceControlAttention={routeWorkspaceControlAttention}
        visibleEntities={routeVisibleEntities}
        topBarAccountSlot={workspaceTopBarAccountSlot}
        runtimeErrorMessage={runtimeErrorMessage}
        onDismissRuntimeError={() => setRuntimeErrorMessage(null)}
      >
        <CenterKitchenSinkPage />
      </WorkspaceGuardedPlaceholder>
    );
  }

  if (route.kind === "register") {
    return (
      <WorkspaceDisabledFeatureRedirect
        navigate={navigateWithinWorkspace}
        pathname={buildWorkspaceHomePath()}
        search={search}
      />
    );
  }

  if (route.kind === "impersonate") {
    return (
      <AccessDenied
        detail="Impersonation is restricted to the authorized development host."
        onBackToWorkspace={goWorkspaceHome}
      />
    );
  }

  const exhaustiveRoute: never = route;
  return exhaustiveRoute;
}
