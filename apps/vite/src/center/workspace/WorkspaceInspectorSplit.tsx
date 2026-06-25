import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { LuInfo } from "react-icons/lu";

import { InspectorRail } from "../visual-lab/inspector.js";
import {
  clearWorkspaceEntityDragData,
  getActiveWorkspaceEntityDragData,
  readWorkspaceEntityDragData,
  WORKSPACE_ENTITY_DRAG_MIME,
  type WorkspaceEntityDragData,
} from "./WorkspaceEntityBoundary.js";
import {
  WorkspaceEntityDropPreview,
  type WorkspaceEntityDropPreviewContent,
} from "./WorkspaceEntityDropPreview.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import { useWorkspaceColumnSplitControls } from "./WorkspaceColumnSplit.js";
import { WorkspaceTabButtonGroup } from "./WorkspaceTabButtonGroup.js";
import {
  WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceColumnTabHeader,
  WorkspaceColumnView,
  WorkspaceGridColumn,
} from "./WorkspaceUiPrimitives.js";

const WORKSPACE_INSPECTOR_INITIAL_SIZES: [number, number] = [74, 26];
const WORKSPACE_INSPECTOR_EXPANDED_FALLBACK_PCT = 26;
const WORKSPACE_INSPECTOR_VIEW_ID = "inspector";
const WORKSPACE_PENDING_DOCKED_VIEW_ID = "__workspace_pending_docked_view__";

export type WorkspaceDockedColumnView = {
  id: string;
  label: string;
  icon?: ReactNode;
  panel: ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  railLabel?: string;
};

const inspectorPanelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
  minHeight: 0,
  width: "100%",
  overflow: "hidden",
  border: "none",
  borderRadius: "1.25rem",
  background:
    "linear-gradient(180deg, rgba(31, 39, 54, 0.48), rgba(10, 12, 17, 0.34))",
  boxShadow:
    "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 18px 42px rgba(0, 0, 0, 0.22)",
  backdropFilter: "blur(18px) saturate(1.12)",
};

function WorkspaceInspectorSplitControlsBridge({
  toggleSignal,
  onCollapsedChange,
}: {
  toggleSignal: number;
  onCollapsedChange?: (collapsed: boolean) => void;
}) {
  const controls = useWorkspaceColumnSplitControls();
  const rightCollapsed = controls?.rightCollapsed ?? false;
  const previousToggleSignalRef = useRef(toggleSignal);
  const previousCollapsedRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (previousCollapsedRef.current === rightCollapsed) {
      return;
    }
    previousCollapsedRef.current = rightCollapsed;
    onCollapsedChange?.(rightCollapsed);
  }, [onCollapsedChange, rightCollapsed]);

  useEffect(() => {
    if (!controls || previousToggleSignalRef.current === toggleSignal) {
      return;
    }
    previousToggleSignalRef.current = toggleSignal;
    if (controls.leftCollapsed) {
      controls.expandLeftToDefault();
      return;
    }
    if (controls.rightCollapsed) {
      controls.expandRightToDefault();
    } else {
      controls.collapseRight();
    }
  }, [controls, toggleSignal]);

  return null;
}

export function WorkspaceInspectorSplit({
  inspectorVisible = true,
  inspectorToggleSignal = 0,
  onInspectorCollapsedChange,
  inspectorTopOffsetPx = 0,
  mainScrollOverflow = "auto",
  dockedColumnViews = [],
  pinnedColumnViews = [],
  requestedActiveViewId,
  requestedActiveViewSignal = 0,
  onActiveViewIdChange,
  canDockEntity,
  getDockEntityDropPreview,
  onDockEntity,
  children,
}: {
  inspectorVisible?: boolean;
  inspectorToggleSignal?: number;
  onInspectorCollapsedChange?: (collapsed: boolean) => void;
  inspectorTopOffsetPx?: number;
  mainScrollOverflow?: "auto" | "hidden";
  dockedColumnViews?: readonly WorkspaceDockedColumnView[];
  pinnedColumnViews?: readonly WorkspaceDockedColumnView[];
  requestedActiveViewId?: string | null;
  requestedActiveViewSignal?: number;
  onActiveViewIdChange?: (viewId: string) => void;
  canDockEntity?: (detail: WorkspaceEntityDragData) => boolean;
  getDockEntityDropPreview?: (detail: WorkspaceEntityDragData) => WorkspaceEntityDropPreviewContent | null;
  onDockEntity?: (detail: WorkspaceEntityDragData) => void;
  children: ReactNode;
}) {
  const dockedViewIds = dockedColumnViews.map((view) => view.id).join("\u0000");
  const pinnedViewIds = pinnedColumnViews.map((view) => view.id).join("\u0000");
  const lastDockedViewId = dockedColumnViews[dockedColumnViews.length - 1]?.id ?? null;
  const [activeViewId, setActiveViewId] = useState(WORKSPACE_INSPECTOR_VIEW_ID);
  const previousRequestedActiveViewSignalRef = useRef(requestedActiveViewSignal);
  const [entityDropPreview, setEntityDropPreview] = useState<WorkspaceEntityDropPreviewContent | null>(null);
  const pendingDockedView: WorkspaceDockedColumnView | null = entityDropPreview
    ? {
        id: WORKSPACE_PENDING_DOCKED_VIEW_ID,
        label: entityDropPreview.tabLabel ?? "Preview",
        railLabel: entityDropPreview.railLabel ?? entityDropPreview.tabLabel ?? "Preview",
        icon: entityDropPreview.icon,
        panel: <WorkspaceEntityDropPreview preview={entityDropPreview} />,
      }
    : null;
  const visibleDockedColumnViews = pendingDockedView
    ? [...dockedColumnViews, pendingDockedView]
    : dockedColumnViews;
  const visibleColumnViews = [...pinnedColumnViews, ...visibleDockedColumnViews];
  const hasDockedViews = visibleColumnViews.length > 0;

  useEffect(() => {
    const availableDockedIds = new Set(dockedViewIds.split("\u0000").filter(Boolean));
    setActiveViewId((current) => {
      if (lastDockedViewId == null) {
        return WORKSPACE_INSPECTOR_VIEW_ID;
      }
      if (current !== WORKSPACE_INSPECTOR_VIEW_ID && availableDockedIds.has(current)) {
        return current;
      }
      return lastDockedViewId;
    });
  }, [dockedViewIds, lastDockedViewId]);

  useEffect(() => {
    if (previousRequestedActiveViewSignalRef.current === requestedActiveViewSignal) {
      return;
    }
    previousRequestedActiveViewSignalRef.current = requestedActiveViewSignal;
    const requested = requestedActiveViewId?.trim();
    if (!requested) {
      return;
    }
    const availableViewIds = new Set([
      WORKSPACE_INSPECTOR_VIEW_ID,
      ...pinnedViewIds.split("\u0000").filter(Boolean),
      ...dockedViewIds.split("\u0000").filter(Boolean),
      ...(pendingDockedView ? [pendingDockedView.id] : []),
    ]);
    if (availableViewIds.has(requested)) {
      setActiveViewId(requested);
    }
  }, [
    dockedViewIds,
    pendingDockedView,
    pinnedViewIds,
    requestedActiveViewId,
    requestedActiveViewSignal,
  ]);

  useEffect(() => {
    onActiveViewIdChange?.(activeViewId);
  }, [activeViewId, onActiveViewIdChange]);

  const activeDockedView =
    pendingDockedView ?? visibleColumnViews.find((view) => view.id === activeViewId) ?? null;
  const canAcceptEntityDrop = (event: DragEvent<HTMLElement>) =>
    onDockEntity != null && Array.from(event.dataTransfer.types).includes(WORKSPACE_ENTITY_DRAG_MIME);
  const resolveEntityDragData = (event: DragEvent<HTMLElement>) =>
    getActiveWorkspaceEntityDragData() ?? readWorkspaceEntityDragData(event.dataTransfer);
  const clearEntityDropPreview = () => {
    setEntityDropPreview(null);
  };
  const handleEntityDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canAcceptEntityDrop(event)) {
      return;
    }
    const detail = resolveEntityDragData(event);
    if (detail && canDockEntity && !canDockEntity(detail)) {
      clearEntityDropPreview();
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!detail) {
      return;
    }
    const nextPreview = getDockEntityDropPreview?.(detail) ?? {
      title: "Drop here",
      entityLabel: detail.label,
      description: "Use this entity in the inspector column.",
      tabLabel: "Preview",
    };
    setEntityDropPreview(nextPreview);
  };
  const handleEntityDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const relatedTarget = event.relatedTarget;
    if (!(relatedTarget instanceof Node) || !event.currentTarget.contains(relatedTarget)) {
      clearEntityDropPreview();
    }
  };
  const handleEntityDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!canAcceptEntityDrop(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    clearEntityDropPreview();
    const detail = resolveEntityDragData(event);
    if (!detail || (canDockEntity && !canDockEntity(detail))) {
      return;
    }
    onDockEntity?.(detail);
    clearWorkspaceEntityDragData();
  };

  const inspectorPanel = (
    <div
      style={{
        ...inspectorPanelStyle,
        boxShadow: entityDropPreview
          ? "inset 0 0 0 2px var(--workspace-accent-cyan), 0 18px 42px rgba(0, 0, 0, 0.22)"
          : inspectorPanelStyle.boxShadow,
      }}
      onDragOver={handleEntityDragOver}
      onDragLeave={handleEntityDragLeave}
      onDrop={handleEntityDrop}
    >
      <WorkspaceInspectorSplitControlsBridge
        toggleSignal={inspectorToggleSignal}
        onCollapsedChange={onInspectorCollapsedChange}
      />
      {hasDockedViews ? (
        <WorkspaceColumnTabHeader>
          <WorkspaceTabButtonGroup
            ariaLabel="Workspace right panel"
            idPrefix="workspace-right-panel"
            size="large"
            items={[
              { id: WORKSPACE_INSPECTOR_VIEW_ID, label: "Inspector", icon: <LuInfo size={16} /> },
              ...visibleColumnViews.map((view) => ({
                id: view.id,
                label: view.label,
                icon: view.icon,
                closeLabel: view.closeLabel,
                onClose: view.onClose,
              })),
            ]}
            value={pendingDockedView?.id ?? activeDockedView?.id ?? WORKSPACE_INSPECTOR_VIEW_ID}
            onChange={setActiveViewId}
          />
        </WorkspaceColumnTabHeader>
      ) : null}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        {activeDockedView ? (
          activeDockedView.panel
        ) : (
          <InspectorRail
            hideHeader={hasDockedViews}
            showClearAction={false}
            showSummaryCard={false}
          />
        )}
      </div>
    </div>
  );

  const mainPanel = (
    <WorkspaceColumnView
      grow
      scroll={mainScrollOverflow}
      padding="none"
      style={{
        border: "none",
        borderRadius: 0,
        background: "transparent",
        boxShadow: "none",
        backdropFilter: "none",
      }}
    >
      {children}
    </WorkspaceColumnView>
  );

  if (!inspectorVisible) {
    return mainPanel;
  }

  return (
    <WorkspacePersistedColumnSplit
      storageKey="workspace-inspector"
      initialSizes={WORKSPACE_INSPECTOR_INITIAL_SIZES}
      minWidths={[220, WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX]}
      leftPadding="0"
      rightPadding="0"
      leftPanelOverflow={mainScrollOverflow === "hidden" ? "hidden" : "auto"}
      rightPanelOverflow="hidden"
      panelGap="0.55rem"
      rightPanelTopOffsetPx={inspectorTopOffsetPx}
      leftPanel={mainPanel}
      rightPanel={inspectorPanel}
      rightEmpty={null}
      contentPanel="left"
      primaryPanel="left"
      collapseSupportingBelowPx={720}
      rightRail={{
        widthPx: WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
        snapTriggerPx: WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
        defaultExpandedPct: WORKSPACE_INSPECTOR_EXPANDED_FALLBACK_PCT,
        render: (expand) => (
          <WorkspaceGridColumn
            side="right"
            label={activeDockedView?.railLabel ?? activeDockedView?.label ?? "Inspector"}
            onExpand={expand}
            expandAriaLabel="Expand inspector column"
            expandTitle="Expand inspector"
          />
        ),
      }}
    />
  );
}
