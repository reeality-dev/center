import {
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  useMemo,
  useState,
} from "react";

import type {
  WorkspaceDockDropPosition,
  WorkspaceDockLayoutNode,
} from "./workspaceDockLayoutModel.js";
import { WorkspaceColumnSplit } from "./WorkspaceColumnSplit.js";

type WorkspaceDockLayoutProps<ItemId extends string> = {
  layout: WorkspaceDockLayoutNode<ItemId> | null;
  activeItemId?: ItemId | null;
  draggingItemId?: ItemId | null;
  empty?: ReactNode;
  onSelectItem?: (itemId: ItemId) => void;
  onDraggingItemIdChange?: (itemId: ItemId | null) => void;
  onMoveItem: (draggedItemId: ItemId, targetItemId: ItemId, position: WorkspaceDockDropPosition) => void;
  onResizeSplit?: (splitId: string, sizes: number[]) => void;
  renderItem: (args: {
    itemId: ItemId;
    isActive: boolean;
    dragHandleProps: {
      draggable: true;
      onDragStart: (event: DragEvent<HTMLElement>) => void;
      onDragEnd: () => void;
      title: string;
      "aria-label": string;
    };
  }) => ReactNode;
};

const WORKSPACE_DOCK_HORIZONTAL_MIN_PX: [number, number] = [280, 280];
const WORKSPACE_DOCK_VERTICAL_MIN_PX: [number, number] = [220, 220];

function workspaceDockNodeContainsItem<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId>,
  itemId: ItemId | null | undefined,
): boolean {
  if (itemId == null) {
    return false;
  }
  if (layout.type === "leaf") {
    return layout.itemId === itemId;
  }
  return layout.children.some((child) => workspaceDockNodeContainsItem(child, itemId));
}

const dropZoneLabelStyle: CSSProperties = {
  position: "absolute",
  inset: "auto",
  padding: "0.16rem 0.35rem",
  borderRadius: "999px",
  background: "var(--workspace-panel)",
  color: "var(--workspace-text-soft)",
  fontSize: "0.62rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "none",
  pointerEvents: "none",
};

function WorkspaceDockDropOverlay<ItemId extends string>({
  targetItemId,
  draggingItemId,
  onMoveItem,
}: {
  targetItemId: ItemId;
  draggingItemId: ItemId;
  onMoveItem: (draggedItemId: ItemId, targetItemId: ItemId, position: WorkspaceDockDropPosition) => void;
}) {
  const [hoveredPosition, setHoveredPosition] = useState<WorkspaceDockDropPosition | null>(null);
  const dropZones = useMemo<
    Array<{
      position: WorkspaceDockDropPosition;
      style: CSSProperties;
      label: string;
      labelStyle: CSSProperties;
    }>
  >(
    () => [
      {
        position: "top-left",
        style: { position: "absolute", top: "0.35rem", left: "0.35rem", width: "20%", height: "20%" },
        label: "TL",
        labelStyle: { ...dropZoneLabelStyle, top: "0.5rem", left: "0.5rem" },
      },
      {
        position: "top",
        style: { position: "absolute", top: "0.35rem", left: "25%", width: "50%", height: "18%" },
        label: "Top",
        labelStyle: { ...dropZoneLabelStyle, top: "0.48rem", left: "50%", transform: "translateX(-50%)" },
      },
      {
        position: "top-right",
        style: { position: "absolute", top: "0.35rem", right: "0.35rem", width: "20%", height: "20%" },
        label: "TR",
        labelStyle: { ...dropZoneLabelStyle, top: "0.5rem", right: "0.5rem" },
      },
      {
        position: "left",
        style: { position: "absolute", top: "25%", bottom: "25%", left: "0.35rem", width: "16%" },
        label: "Left",
        labelStyle: { ...dropZoneLabelStyle, top: "50%", left: "0.48rem", transform: "translateY(-50%)" },
      },
      {
        position: "right",
        style: { position: "absolute", top: "25%", bottom: "25%", right: "0.35rem", width: "16%" },
        label: "Right",
        labelStyle: { ...dropZoneLabelStyle, top: "50%", right: "0.48rem", transform: "translateY(-50%)" },
      },
      {
        position: "bottom-left",
        style: { position: "absolute", bottom: "0.35rem", left: "0.35rem", width: "20%", height: "20%" },
        label: "BL",
        labelStyle: { ...dropZoneLabelStyle, bottom: "0.5rem", left: "0.5rem" },
      },
      {
        position: "bottom",
        style: { position: "absolute", bottom: "0.35rem", left: "25%", width: "50%", height: "18%" },
        label: "Bottom",
        labelStyle: { ...dropZoneLabelStyle, bottom: "0.48rem", left: "50%", transform: "translateX(-50%)" },
      },
      {
        position: "bottom-right",
        style: { position: "absolute", bottom: "0.35rem", right: "0.35rem", width: "20%", height: "20%" },
        label: "BR",
        labelStyle: { ...dropZoneLabelStyle, bottom: "0.5rem", right: "0.5rem" },
      },
    ],
    [],
  );

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        border: "1px dashed var(--workspace-accent-cyan)",
        background: "rgba(120, 220, 232, 0.07)",
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      {dropZones.map((zone) => {
        const isHovered = hoveredPosition === zone.position;
        return (
          <div
            key={zone.position}
            style={{
              ...zone.style,
              borderRadius: "0.6rem",
              border: isHovered ? "1px solid var(--workspace-accent-cyan)" : "1px solid transparent",
              background: isHovered
                ? "var(--workspace-accent-purple-soft)"
                : "rgba(171, 157, 242, 0.08)",
              pointerEvents: "auto",
              transition: "background-color 120ms ease, border-color 120ms ease",
            }}
            onDragEnter={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setHoveredPosition(zone.position);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (hoveredPosition !== zone.position) {
                setHoveredPosition(zone.position);
              }
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setHoveredPosition((current) => (current === zone.position ? null : current));
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setHoveredPosition(null);
              onMoveItem(draggingItemId, targetItemId, zone.position);
            }}
          >
            <span style={zone.labelStyle}>{zone.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function WorkspaceDockLeaf<ItemId extends string>({
  itemId,
  activeItemId,
  draggingItemId,
  onSelectItem,
  onMoveItem,
  renderItem,
  setDraggingItemId,
}: {
  itemId: ItemId;
  activeItemId?: ItemId | null;
  draggingItemId: ItemId | null;
  onSelectItem?: (itemId: ItemId) => void;
  onMoveItem: (draggedItemId: ItemId, targetItemId: ItemId, position: WorkspaceDockDropPosition) => void;
  renderItem: WorkspaceDockLayoutProps<ItemId>["renderItem"];
  setDraggingItemId: (itemId: ItemId | null) => void;
}) {
  const isActive = activeItemId === itemId;
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        minHeight: 0,
        minWidth: 0,
        height: "100%",
        width: "100%",
      }}
      onMouseDownCapture={() => onSelectItem?.(itemId)}
    >
      {draggingItemId != null && draggingItemId !== itemId ? (
        <WorkspaceDockDropOverlay
          targetItemId={itemId}
          draggingItemId={draggingItemId}
          onMoveItem={onMoveItem}
        />
      ) : null}
      {renderItem({
        itemId,
        isActive,
        dragHandleProps: {
          draggable: true,
          title: "Drag to split or move this column",
          "aria-label": "Drag to split or move this column",
          onDragStart: (event) => {
            event.stopPropagation();
            event.dataTransfer.effectAllowed = "move";
            setDraggingItemId(itemId);
          },
          onDragEnd: () => {
            setDraggingItemId(null);
          },
        },
      })}
    </div>
  );
}

function WorkspaceDockNode<ItemId extends string>({
  layout,
  activeItemId,
  draggingItemId,
  onSelectItem,
  onMoveItem,
  onResizeSplit,
  renderItem,
  setDraggingItemId,
}: {
  layout: WorkspaceDockLayoutNode<ItemId>;
  activeItemId?: ItemId | null;
  draggingItemId: ItemId | null;
  onSelectItem?: (itemId: ItemId) => void;
  onMoveItem: WorkspaceDockLayoutProps<ItemId>["onMoveItem"];
  onResizeSplit?: WorkspaceDockLayoutProps<ItemId>["onResizeSplit"];
  renderItem: WorkspaceDockLayoutProps<ItemId>["renderItem"];
  setDraggingItemId: (itemId: ItemId | null) => void;
}) {
  if (layout.type === "leaf") {
    return (
      <WorkspaceDockLeaf
        itemId={layout.itemId}
        activeItemId={activeItemId}
        draggingItemId={draggingItemId}
        onSelectItem={onSelectItem}
        onMoveItem={onMoveItem}
        renderItem={renderItem}
        setDraggingItemId={setDraggingItemId}
      />
    );
  }

  if (layout.children.length !== 2) {
    throw new Error(
      `WorkspaceDockNode: expected exactly 2 children for split ${layout.splitId}, got ${String(layout.children.length)}`,
    );
  }

  const [leftChild, rightChild] = layout.children;
  if (leftChild == null || rightChild == null) {
    return null;
  }

  const sizes: [number, number] = [layout.sizes[0] ?? 50, layout.sizes[1] ?? 50];
  const minSizes =
    layout.direction === "horizontal"
      ? WORKSPACE_DOCK_HORIZONTAL_MIN_PX
      : WORKSPACE_DOCK_VERTICAL_MIN_PX;
  const contentPanel =
    workspaceDockNodeContainsItem(leftChild, activeItemId)
      ? "left"
      : workspaceDockNodeContainsItem(rightChild, activeItemId)
        ? "right"
        : undefined;

  const renderChild = (child: WorkspaceDockLayoutNode<ItemId>) => (
    <WorkspaceDockNode
      layout={child}
      activeItemId={activeItemId}
      draggingItemId={draggingItemId}
      onSelectItem={onSelectItem}
      onMoveItem={onMoveItem}
      onResizeSplit={onResizeSplit}
      renderItem={renderItem}
      setDraggingItemId={setDraggingItemId}
    />
  );

  return (
    <WorkspaceColumnSplit
      direction={layout.direction}
      sizes={sizes}
      onSizesChange={(nextSizes) => {
        onResizeSplit?.(layout.splitId, [nextSizes[0], nextSizes[1]]);
      }}
      minSizesPx={minSizes}
      leftPanel={renderChild(leftChild)}
      rightPanel={renderChild(rightChild)}
      contentPanel={contentPanel}
    />
  );
}

export function WorkspaceDockLayout<ItemId extends string>({
  layout,
  activeItemId,
  draggingItemId: draggingItemIdProp,
  empty = null,
  onSelectItem,
  onDraggingItemIdChange,
  onMoveItem,
  onResizeSplit,
  renderItem,
}: WorkspaceDockLayoutProps<ItemId>) {
  const [internalDraggingItemId, setInternalDraggingItemId] = useState<ItemId | null>(null);
  const draggingItemId = draggingItemIdProp ?? internalDraggingItemId;

  const setDraggingItemId = (itemId: ItemId | null) => {
    setInternalDraggingItemId(itemId);
    onDraggingItemIdChange?.(itemId);
  };

  if (layout == null) {
    return (
      <div
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {empty}
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex", overflow: "hidden" }}>
      <WorkspaceDockNode
        layout={layout}
        activeItemId={activeItemId}
        draggingItemId={draggingItemId}
        onSelectItem={onSelectItem}
        onMoveItem={(draggedItemId, targetItemId, position) => {
          onMoveItem(draggedItemId, targetItemId, position);
          setDraggingItemId(null);
        }}
        onResizeSplit={onResizeSplit}
        renderItem={renderItem}
        setDraggingItemId={setDraggingItemId}
      />
    </div>
  );
}
