import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { FiFilter, FiPlus, FiRefreshCw, FiTrash2 } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  CENTER_QUERY_VIEW_DATA_FORMAT,
  type CenterQueryViewData,
} from "@center/center/workspace/workspaceQueryViewData";

import { type SelectionOrigin } from "../visual-lab/selection.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceQueryViewDataRenderer } from "./WorkspaceQueryViewDataRenderer.js";
import { useWorkspaceUiContext } from "./WorkspaceUiContext.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

export type WorkspaceAssetImageFilterPlacement = {
  id: string;
  label: string;
  prompt: string;
  queryId: string;
  queryResultId?: string | null;
  scopeKey: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceQueryResult = {
  id: string;
  queryId: string;
  status: "running" | "complete" | "error";
  output?: unknown;
  lastError?: string | null;
};

export type WorkspaceQueriesPayload = {
  results?: WorkspaceQueryResult[];
};

export type WorkspaceAssetImageFilterBaseTab = {
  id: string;
  label: string;
  active: boolean;
  onSelect: () => void;
};

type WorkspaceAssetImageFilterDensity = "regular" | "compact";

type WorkspaceAssetImageFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
};

type WorkspaceAssetImageFilterPanelProps<TFile extends WorkspaceAssetImageFile> = {
  ariaLabel: string;
  placements: WorkspaceAssetImageFilterPlacement[];
  queryResultById: Map<string, WorkspaceQueryResult>;
  imageFiles: TFile[];
  activeFilterId: string | null;
  onActiveFilterIdChange: (filterId: string | null) => void;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  isComposerOpen: boolean;
  onComposerOpenChange: (open: boolean) => void;
  isWorking: boolean;
  message?: string | null;
  error?: string | null;
  onCreateOrUpdateFilter: (
    prompt: string,
    placement?: WorkspaceAssetImageFilterPlacement,
  ) => Promise<void> | void;
  onRerunFilter: (placement: WorkspaceAssetImageFilterPlacement) => Promise<void> | void;
  onDeleteFilter: (placement: WorkspaceAssetImageFilterPlacement) => Promise<void> | void;
  onOpenFilterEntity?: (placement: WorkspaceAssetImageFilterPlacement) => void;
  baseTabs?: WorkspaceAssetImageFilterBaseTab[];
  leadingLabel?: string;
  trailingControls?: ReactNode;
  filterActionsVisible?: boolean;
  chromeVisible?: boolean;
  density?: WorkspaceAssetImageFilterDensity;
  disabled?: boolean;
  emptyLabel?: string;
  className?: string;
  style?: CSSProperties;
  resultStyle?: CSSProperties;
  stopCanvasEvents?: boolean;
  selectionOrigin?: SelectionOrigin;
  onEntitySelectStart?: () => void;
  lightboxModalId?: string;
  gridMinColumnWidth?: string;
  gridGap?: string;
  renderEmptyState?: (message: string) => ReactNode;
};

function imageFilesViewData<TFile extends WorkspaceAssetImageFile>(
  imageFiles: TFile[],
  emptyMessage: string,
): CenterQueryViewData {
  return {
    format: CENTER_QUERY_VIEW_DATA_FORMAT,
    view: "grid",
    emptyMessage,
    items: imageFiles.map((file) => ({
      id: file.id,
      title: file.fileName.split("/").filter(Boolean).pop() || file.fileName || file.id,
      subtitle: file.contentType,
      entity: { entityType: "center.file", entityId: file.id },
      thumbnail: {
        fileId: file.id,
        contentType: file.contentType,
        fileName: file.fileName,
      },
      data: {
        fileName: file.fileName,
        contentType: file.contentType,
        size: file.size,
      },
    })),
  };
}

function shouldLetCanvasHandleWheel(event: ReactWheelEvent): boolean {
  return event.metaKey || event.getModifierState("Meta");
}

function handleNestedCanvasWheel(event: ReactWheelEvent, stopCanvasEvents: boolean) {
  if (!stopCanvasEvents) {
    return;
  }
  if (shouldLetCanvasHandleWheel(event)) {
    event.preventDefault();
    return;
  }
  event.stopPropagation();
}

export function WorkspaceAssetImageFilterPanel<TFile extends WorkspaceAssetImageFile>({
  ariaLabel,
  placements,
  queryResultById,
  imageFiles,
  activeFilterId,
  onActiveFilterIdChange,
  prompt,
  onPromptChange,
  isComposerOpen,
  onComposerOpenChange,
  isWorking,
  message,
  error,
  onCreateOrUpdateFilter,
  onRerunFilter,
  onDeleteFilter,
  onOpenFilterEntity,
  baseTabs = [],
  leadingLabel,
  trailingControls,
  filterActionsVisible = true,
  chromeVisible = true,
  density = "regular",
  disabled = false,
  emptyLabel = "No images attached.",
  className,
  style,
  resultStyle,
  stopCanvasEvents = false,
  selectionOrigin,
  onEntitySelectStart,
  lightboxModalId,
  gridMinColumnWidth,
  gridGap,
  renderEmptyState,
}: WorkspaceAssetImageFilterPanelProps<TFile>) {
  const workspaceUi = useWorkspaceUiContext();
  const [isSwitcherHovered, setIsSwitcherHovered] = useState(false);
  const [isAltPressed, setIsAltPressed] = useState(false);
  const activePlacement = activeFilterId
    ? placements.find((placement) => placement.id === activeFilterId) ?? null
    : null;
  const activeResult = activePlacement?.queryResultId
    ? queryResultById.get(activePlacement.queryResultId) ?? null
    : null;
  const tabs = useMemo(() => {
    const hasDefaultTab = baseTabs.some((tab) => tab.id === "all");
    if (hasDefaultTab) {
      return baseTabs;
    }
    return [
      {
        id: "all",
        label: "All",
        active: activeFilterId == null,
        onSelect: () => onActiveFilterIdChange(null),
      },
      ...baseTabs,
    ];
  }, [activeFilterId, baseTabs, onActiveFilterIdChange]);
  const showPlus = isSwitcherHovered || isComposerOpen;
  const isCompact = density === "compact";
  const isCanvasAppearance = workspaceUi?.appearance === "canvas";
  const showChrome =
    chromeVisible ||
    activePlacement != null ||
    isComposerOpen ||
    isWorking ||
    message != null ||
    error != null ||
    activeResult?.status === "running" ||
    activeResult?.status === "error";
  const controlHeight = isCanvasAppearance ? "1.32rem" : isCompact ? "1.45rem" : "1.85rem";
  const fontSize = isCompact ? "0.62rem" : "0.7rem";
  const createLabel = isCompact ? "Create" : "Create filter";
  const imageFilesData = useMemo(
    () => imageFilesViewData(imageFiles, emptyLabel),
    [emptyLabel, imageFiles],
  );
  const rootInteractionProps = stopCanvasEvents
    ? {
        onWheelCapture: (event: ReactWheelEvent) => {
          handleNestedCanvasWheel(event, true);
        },
      }
    : {};
  const nestedInteractionProps = stopCanvasEvents
    ? {
        onPointerDown: (event: ReactPointerEvent) => {
          event.stopPropagation();
        },
        onMouseDown: (event: ReactMouseEvent) => {
          event.stopPropagation();
        },
        onClick: (event: ReactMouseEvent) => {
          event.stopPropagation();
        },
      }
    : {};
  const tabBaseStyle: CSSProperties = {
    display: "inline-flex",
    minHeight: controlHeight,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: isCanvasAppearance ? "0.18rem" : isCompact ? "0.24rem" : "0.34rem",
    border: 0,
    borderLeft: isCanvasAppearance ? "1px solid rgba(113, 113, 122, 0.34)" : "1px solid rgba(148, 163, 184, 0.24)",
    borderRadius: 0,
    background: "transparent",
    color: isCanvasAppearance ? "var(--workspace-text-soft)" : "var(--workspace-text-muted)",
    cursor: isWorking || disabled ? "default" : "pointer",
    fontSize,
    fontWeight: 700,
    lineHeight: 1,
    padding: isCanvasAppearance ? "0 0.3rem" : isCompact ? "0 0.42rem" : "0 0.55rem",
    whiteSpace: "nowrap",
  };
  const activeTabStyle: CSSProperties = {
    background: isCanvasAppearance ? "rgba(82, 82, 91, 0.82)" : "rgba(34, 211, 238, 0.16)",
    color: isCanvasAppearance ? "var(--workspace-text)" : "var(--workspace-accent-cyan)",
  };
  const empty = renderEmptyState ?? ((label: string) => (
    <span style={{ color: "var(--workspace-text-subtle)", fontSize }}>{label}</span>
  ));

  useEffect(() => {
    if (activeFilterId == null) {
      return;
    }
    if (!placements.some((placement) => placement.id === activeFilterId)) {
      onActiveFilterIdChange(null);
    }
  }, [activeFilterId, onActiveFilterIdChange, placements]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Alt" || event.altKey) {
        setIsAltPressed(true);
      }
    }
    function handleKeyUp(event: KeyboardEvent) {
      if (event.key === "Alt" || !event.altKey) {
        setIsAltPressed(false);
      }
    }
    function handleBlur() {
      setIsAltPressed(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  function stopNestedKeyboard(event: ReactKeyboardEvent) {
    if (stopCanvasEvents) {
      event.stopPropagation();
    }
  }

  async function submitCreate() {
    const nextPrompt = prompt.trim();
    if (!nextPrompt || disabled || isWorking || imageFiles.length === 0) {
      return;
    }
    await onCreateOrUpdateFilter(nextPrompt);
  }

  const content = activePlacement ? (
    activeResult?.status === "complete" ? (
      <WorkspaceQueryViewDataRenderer
        value={activeResult.output}
        dense={isCompact}
        stopCanvasEvents={stopCanvasEvents}
        canvasAssetPreviewGrid={stopCanvasEvents}
        selectionOrigin={selectionOrigin}
        onEntitySelectStart={onEntitySelectStart}
        allowCanvasNodeDragOnThumbnails={isCanvasAppearance}
        lightboxModalId={lightboxModalId}
        gridMinColumnWidth={gridMinColumnWidth}
        gridGap={gridGap}
      />
    ) : activeResult == null ? (
      empty("Filter has not run yet.")
    ) : null
  ) : imageFiles.length === 0 ? (
    empty(emptyLabel)
  ) : (
    <WorkspaceQueryViewDataRenderer
      value={imageFilesData}
      dense={isCompact}
      stopCanvasEvents={stopCanvasEvents}
      canvasAssetPreviewGrid={stopCanvasEvents}
      selectionOrigin={selectionOrigin}
      onEntitySelectStart={onEntitySelectStart}
      allowCanvasNodeDragOnThumbnails={isCanvasAppearance}
      lightboxModalId={lightboxModalId}
      gridMinColumnWidth={gridMinColumnWidth}
      gridGap={gridGap}
    />
  );

  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: showChrome ? (isCanvasAppearance ? "0.28rem" : isCompact ? "0.42rem" : "0.55rem") : 0,
        minWidth: 0,
        minHeight: 0,
        ...style,
      }}
      {...rootInteractionProps}
    >
      {showChrome ? (
        <div
        style={{
          display: "flex",
          minWidth: 0,
          alignItems: "center",
          justifyContent: isCanvasAppearance ? "flex-start" : "space-between",
          gap: isCanvasAppearance ? "0.24rem" : isCompact ? "0.35rem" : "0.45rem",
          flexWrap: isCanvasAppearance ? "nowrap" : "wrap",
        }}
      >
        {leadingLabel && isCanvasAppearance ? (
          <span
            title={leadingLabel}
            style={{
              flex: "1 1 0",
              minWidth: "2.2rem",
              maxWidth: "4.6rem",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: "var(--workspace-text)",
              fontSize: "0.74rem",
              fontWeight: 650,
              lineHeight: 1,
            }}
          >
            {leadingLabel}
          </span>
        ) : null}
        <div
          className={isCanvasAppearance ? "nodrag nopan" : undefined}
          role="group"
          aria-label={ariaLabel}
          onMouseEnter={() => setIsSwitcherHovered(true)}
          onMouseMove={() => setIsSwitcherHovered(true)}
          onMouseLeave={() => setIsSwitcherHovered(false)}
          onFocus={() => setIsSwitcherHovered(true)}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget instanceof globalThis.Node ? event.relatedTarget : null;
            if (!event.currentTarget.contains(nextTarget)) {
              setIsSwitcherHovered(false);
            }
          }}
          style={{
            display: "inline-flex",
            width: "fit-content",
            maxWidth: isCanvasAppearance ? "9.6rem" : "100%",
            flex: isCanvasAppearance ? "0 0 auto" : undefined,
            overflow: "hidden",
            border: isCanvasAppearance ? "1px solid rgba(82, 82, 91, 0.58)" : "1px solid rgba(148, 163, 184, 0.26)",
            borderRadius: isCanvasAppearance ? "0.34rem" : isCompact ? "0.42rem" : "0.55rem",
            background: isCanvasAppearance ? "rgba(39, 39, 42, 0.72)" : isCompact ? "rgba(15, 23, 42, 0.68)" : "var(--workspace-panel-soft)",
          }}
          {...nestedInteractionProps}
        >
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={tab.active}
              disabled={disabled || isWorking}
              onClick={(event) => {
                if (stopCanvasEvents) {
                  event.stopPropagation();
                }
                tab.onSelect();
                onComposerOpenChange(false);
              }}
              style={{
                  ...tabBaseStyle,
                  borderLeft: index === 0 ? 0 : tabBaseStyle.borderLeft,
                  ...(tab.active ? activeTabStyle : {}),
              }}
            >
              {tab.label}
            </button>
          ))}
          {placements.map((placement, index) => {
            const isActive = activeFilterId === placement.id;
            const showsRefreshAction = filterActionsVisible && isAltPressed;
            return (
              <button
                key={placement.id}
                type="button"
                aria-pressed={isActive}
                disabled={disabled || isWorking}
                title={
                  showsRefreshAction
                    ? "Refresh filter"
                    : onOpenFilterEntity
                      ? filterActionsVisible
                        ? "Hold Alt and click to refresh. Double click to edit filter"
                        : "Double click to edit filter"
                      : filterActionsVisible
                        ? "Hold Alt and click to refresh"
                        : undefined
                }
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (onOpenFilterEntity) {
                    return;
                  }
                  onActiveFilterIdChange(placement.id);
                }}
                onDoubleClick={(event) => {
                  if (!onOpenFilterEntity) {
                    return;
                  }
                  event.preventDefault();
                  event.stopPropagation();
                  onOpenFilterEntity(placement);
                }}
                onClick={(event) => {
                  if (stopCanvasEvents) {
                    event.stopPropagation();
                  }
                  if (filterActionsVisible && event.altKey) {
                    event.preventDefault();
                    onActiveFilterIdChange(placement.id);
                    onComposerOpenChange(false);
                    void onRerunFilter(placement);
                    return;
                  }
                  onActiveFilterIdChange(placement.id);
                  onComposerOpenChange(false);
                }}
                style={{
                  ...tabBaseStyle,
                  borderLeft: tabs.length === 0 && index === 0 ? 0 : tabBaseStyle.borderLeft,
                  maxWidth: isCanvasAppearance ? "5.6rem" : isCompact ? "7.2rem" : "12rem",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  ...(isActive ? activeTabStyle : {}),
                }}
              >
                {showsRefreshAction ? (
                  <FiRefreshCw size={isCompact ? 11 : 13} aria-hidden />
                ) : (
                  <FiFilter size={isCompact ? 11 : 13} aria-hidden />
                )}
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{placement.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Add image filter"
            title="Add image filter"
            disabled={disabled || isWorking || imageFiles.length === 0}
            onClick={(event) => {
              if (stopCanvasEvents) {
                event.stopPropagation();
              }
              onActiveFilterIdChange(null);
              onComposerOpenChange(!isComposerOpen);
            }}
            style={{
              ...tabBaseStyle,
              width: isCanvasAppearance ? "1.25rem" : isCompact ? "1.55rem" : "1.9rem",
              padding: 0,
              ...(isComposerOpen ? activeTabStyle : {}),
              opacity: showPlus ? 1 : 0,
              pointerEvents: showPlus ? "auto" : "none",
              transition: "opacity 120ms ease",
            }}
          >
            <FiPlus size={isCompact ? 12 : 14} aria-hidden />
          </button>
        </div>
        {trailingControls ? (
          <div
            className={isCanvasAppearance ? "nodrag nopan" : undefined}
            style={{ display: "inline-flex", flex: "0 0 auto", alignItems: "center" }}
            {...nestedInteractionProps}
          >
            {trailingControls}
          </div>
        ) : null}
        </div>
      ) : null}
      {showChrome && isComposerOpen ? (
        <div
          style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "0.45rem", alignItems: "center" }}
          {...nestedInteractionProps}
        >
          <input
            value={prompt}
            placeholder="Group selected images by setting"
            disabled={disabled || isWorking}
            onChange={(event) => onPromptChange(event.currentTarget.value)}
            onKeyDown={(event) => {
              stopNestedKeyboard(event);
              if (event.key === "Enter") {
                event.preventDefault();
                void submitCreate();
              }
            }}
            style={{
              minWidth: 0,
              height: isCompact ? "1.65rem" : "2rem",
              border: "1px solid rgba(148, 163, 184, 0.3)",
              borderRadius: isCompact ? "0.35rem" : "0.45rem",
              background: isCompact ? "rgba(15, 23, 42, 0.78)" : "var(--workspace-panel)",
              color: "var(--workspace-text)",
              fontSize: isCompact ? "0.66rem" : "0.76rem",
              padding: isCompact ? "0 0.48rem" : "0 0.65rem",
            }}
          />
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            icon={<FiFilter aria-hidden />}
            disabled={disabled || isWorking || imageFiles.length === 0}
            onClick={(event) => {
              if (stopCanvasEvents) {
                event.stopPropagation();
              }
              void submitCreate();
            }}
            style={{ minHeight: isCompact ? "1.65rem" : undefined, fontSize: isCompact ? "0.62rem" : undefined }}
          >
            {createLabel}
          </WorkspaceButton>
        </div>
      ) : null}
      {showChrome && activePlacement && filterActionsVisible && !onOpenFilterEntity ? (
        <div
          style={{ display: "flex", minWidth: 0, alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}
          {...nestedInteractionProps}
        >
          <button
            type="button"
            aria-label="Rerun filter"
            title="Rerun filter"
            disabled={disabled || isWorking}
            onClick={(event) => {
              if (stopCanvasEvents) {
                event.stopPropagation();
              }
              void onRerunFilter(activePlacement);
            }}
            style={{
              ...tabBaseStyle,
              width: isCompact ? "1.55rem" : "1.85rem",
              border: "1px solid rgba(148, 163, 184, 0.24)",
              borderRadius: isCompact ? "0.35rem" : "0.45rem",
              padding: 0,
            }}
          >
            <FiRefreshCw size={isCompact ? 11 : 13} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Delete filter"
            title="Delete filter"
            disabled={disabled || isWorking}
            onClick={(event) => {
              if (stopCanvasEvents) {
                event.stopPropagation();
              }
              void onDeleteFilter(activePlacement);
            }}
            style={{
              ...tabBaseStyle,
              width: isCompact ? "1.55rem" : "1.85rem",
              border: "1px solid rgba(148, 163, 184, 0.24)",
              borderRadius: isCompact ? "0.35rem" : "0.45rem",
              padding: 0,
            }}
          >
            <FiTrash2 size={isCompact ? 11 : 13} aria-hidden />
          </button>
        </div>
      ) : null}
      {isWorking || activeResult?.status === "running" ? (
        <WorkspaceInlineLoading label={isWorking ? message ?? "Working..." : "Filter is running..."} />
      ) : message ? (
        <span style={{ color: "var(--workspace-text-subtle)", fontSize }}>{message}</span>
      ) : null}
      {error ? <WorkspaceErrorToast actionName="workspace.assetImageFilter" message={error} /> : null}
      {activePlacement && activeResult?.status === "error"
        ? <WorkspaceErrorToast actionName="workspace.assetImageFilter" message={activeResult.lastError ?? "Filter failed."} />
        : null}
      <div
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          minHeight: 0,
          ...resultStyle,
        }}
        onWheelCapture={(event) => {
          handleNestedCanvasWheel(event, stopCanvasEvents);
        }}
      >
        {content}
      </div>
    </div>
  );
}
