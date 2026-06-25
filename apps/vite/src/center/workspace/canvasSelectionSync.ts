import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import type { Node } from "@xyflow/react";

import {
  buildWorkspaceEntitySelectionDescriptor,
  createSelectionKey,
  useOptionalSelection,
  type SelectionDescriptor,
} from "../visual-lab/selection.js";
import { isSelectionMarqueeSuppressingSelectionClear } from "../visual-lab/selection-ui.js";

export type CanvasSelectableNodeData = {
  label?: string;
  fileId?: string;
  fileName?: string;
  contentType?: string;
  size?: number;
  assetId?: string;
  assetName?: string;
  assetDescription?: string;
  referenceFileIds?: string[];
  note?: string;
  sessionId?: string;
  chatStatus?: "idle" | "running" | "complete" | "error";
  generatedImageCount?: number;
  prompt?: string;
  promptSourceLabel?: string;
  promptSelectedReferenceFileIds?: string[];
  entityType?: string;
  entityId?: string;
  entityHandle?: string;
  entityTitle?: string;
  entitySubtitle?: string;
  entityPath?: string;
  entityText?: string;
};

export type CanvasSelectableNode = Node<CanvasSelectableNodeData>;

type CanvasSelectionMutationMode = "replace" | "add";

function setsEqual(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }
  return true;
}

export function nodeSelectionDescriptor(
  node: Pick<CanvasSelectableNode, "id" | "type" | "data">,
  canvasId: string | null,
): SelectionDescriptor {
  const label =
    node.data.entityTitle ||
    node.data.assetName ||
    node.data.fileName ||
    node.data.label ||
    node.data.entityHandle ||
    node.data.sessionId ||
    node.id;
  if (node.data.entityType?.trim() && node.data.entityId?.trim()) {
    return buildWorkspaceEntitySelectionDescriptor({
      entity: { entityType: node.data.entityType.trim(), entityId: node.data.entityId.trim() },
      label,
      context: "Canvas entity reference",
      summary: [
        node.data.entitySubtitle,
        node.data.entityHandle ? `@${node.data.entityHandle}` : null,
        node.data.entityPath,
        node.data.entityText,
      ].filter(Boolean).join("\n"),
    });
  }
  if (node.data.assetId?.trim()) {
    return buildWorkspaceEntitySelectionDescriptor({
      entity: { entityType: "center.asset", entityId: node.data.assetId },
      label,
      context: "Canvas reference asset",
      summary: [
        node.data.assetDescription,
        node.data.referenceFileIds?.length ? `References: ${node.data.referenceFileIds.join(", ")}` : null,
      ].filter(Boolean).join("\n"),
    });
  }
  if (node.data.fileId?.trim()) {
    return buildWorkspaceEntitySelectionDescriptor({
      entity: { entityType: "center.file", entityId: node.data.fileId },
      label,
      context: "Canvas reference image",
      summary: node.data.contentType,
      meta: {
        fileName: node.data.fileName ?? label,
        contentType: node.data.contentType ?? "",
        size: node.data.size ?? 0,
      },
    });
  }
  if (node.type === "prompt") {
    return {
      key: createSelectionKey("center.canvas-prompt", canvasId ?? "canvas", node.id),
      kind: "center.canvas-prompt",
      label: node.data.label || "Canvas prompt",
      context: "Canvas prompt",
      summary: [
        node.data.promptSourceLabel,
        node.data.prompt,
        node.data.promptSelectedReferenceFileIds?.length
          ? `References: ${node.data.promptSelectedReferenceFileIds.join(", ")}`
          : null,
      ].filter(Boolean).join("\n"),
    };
  }
  if (node.data.sessionId?.trim()) {
    return buildWorkspaceEntitySelectionDescriptor({
      entity: { entityType: "center.chat", entityId: node.data.sessionId },
      label,
      context: "Canvas prompt chat",
      summary: [
        node.data.chatStatus ? `Status: ${node.data.chatStatus}` : null,
        node.data.generatedImageCount ? `${node.data.generatedImageCount} generated images` : null,
        node.data.prompt,
      ].filter(Boolean).join("\n"),
    });
  }
  return {
    key: createSelectionKey("center.canvas-node", canvasId ?? "canvas", node.id),
    kind: "center.canvas-node",
    label,
    context: "Canvas note",
    summary: node.data.note,
  };
}

function canvasNodeIdsForSelectionKeys(
  nodes: readonly CanvasSelectableNode[],
  canvasId: string | null,
  keys: ReadonlySet<string>,
): Set<string> {
  const selectedNodeIds = new Set<string>();
  for (const node of nodes) {
    if (keys.has(nodeSelectionDescriptor(node, canvasId).key)) {
      selectedNodeIds.add(node.id);
    }
  }
  return selectedNodeIds;
}

function reactFlowSelectedNodeIds(nodes: readonly CanvasSelectableNode[]): Set<string> {
  const selectedNodeIds = new Set<string>();
  for (const node of nodes) {
    if (node.selected) {
      selectedNodeIds.add(node.id);
    }
  }
  return selectedNodeIds;
}

/**
 * Two-way bridge between React Flow's native node selection and the shared
 * Center selection context.
 *
 * Architecture:
 * - React Flow remains the owner of interactive selection (clicks, native
 *   marquee). React Flow → Center is mirrored synchronously from
 *   `onNodesChange` via {@link CanvasSelectionSync.syncCenterSelectionFromReactFlow}
 *   so the `node.selected` write and the Center write land in the same React
 *   batch. This is what prevents the reconciler effect below from ever seeing a
 *   transiently-diverged state and wiping a freshly-made selection.
 * - Center → React Flow is a pure, idempotent reconciler effect. It only acts
 *   when an external surface (custom marquee layer, other panels, programmatic
 *   selection) changes the Center selection, and is a no-op when the two sides
 *   already agree. Because both writes are batched on the React Flow side, no
 *   source-arbitration flag is needed.
 */
export type CanvasSelectionSync<TNode extends CanvasSelectableNode> = {
  syncCenterSelectionFromReactFlow: (selectedNodes: readonly TNode[]) => void;
  replaceCanvasSelection: (targetNodes: TNode | readonly TNode[]) => void;
  addCanvasSelections: (targetNodes: readonly TNode[]) => void;
  clearCanvasSelection: () => void;
};

export function useCanvasSelectionSync<TNode extends CanvasSelectableNode>({
  canvasId,
  nodes,
  setNodes,
  nestedEntitySelectionSuppressUntilRef,
}: {
  canvasId: string | null;
  nodes: readonly TNode[];
  setNodes: Dispatch<SetStateAction<TNode[]>>;
  nestedEntitySelectionSuppressUntilRef: RefObject<number>;
}): CanvasSelectionSync<TNode> {
  const selectionContext = useOptionalSelection();
  const canvasIdRef = useRef(canvasId);
  const nodesRef = useRef(nodes);
  const selectionContextRef = useRef(selectionContext);

  useEffect(() => {
    canvasIdRef.current = canvasId;
  }, [canvasId]);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    selectionContextRef.current = selectionContext;
  }, [selectionContext]);

  const nodeIdBySelectionKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of nodes) {
      map.set(nodeSelectionDescriptor(node, canvasId).key, node.id);
    }
    return map;
  }, [canvasId, nodes]);

  const applyReactFlowNodeSelection = useCallback(
    (selectedNodeIds: ReadonlySet<string>) => {
      setNodes((current) => {
        let changed = false;
        const nextNodes = current.map((node) => {
          const selected = selectedNodeIds.has(node.id);
          if (Boolean(node.selected) === selected) {
            return node;
          }
          changed = true;
          return {
            ...node,
            selected,
          };
        });
        return changed ? nextNodes : current;
      });
    },
    [setNodes],
  );

  const writeCenterSelection = useCallback(
    (selectedNodes: readonly CanvasSelectableNode[], mode: CanvasSelectionMutationMode) => {
      const currentSelectionContext = selectionContextRef.current;
      if (!currentSelectionContext) {
        return;
      }

      const descriptors = selectedNodes.map((node) =>
        nodeSelectionDescriptor(node, canvasIdRef.current),
      );

      if (descriptors.length === 0) {
        if (mode === "replace") {
          currentSelectionContext.clearSelection();
        }
        return;
      }
      if (mode === "add") {
        currentSelectionContext.addSelections(descriptors);
      } else {
        currentSelectionContext.replaceSelections(descriptors);
      }
    },
    [],
  );

  // React Flow → Center. Called synchronously from `onNodesChange` so the
  // Center write batches with the `node.selected` write that produced it.
  const syncCenterSelectionFromReactFlow = useCallback(
    (selectedNodes: readonly TNode[]) => {
      if (Date.now() < nestedEntitySelectionSuppressUntilRef.current) {
        return;
      }
      if (isSelectionMarqueeSuppressingSelectionClear()) {
        return;
      }

      const currentSelectionContext = selectionContextRef.current;
      if (!currentSelectionContext) {
        return;
      }

      // Skip redundant writes so a repeated `select` change (e.g. re-clicking an
      // already-selected node) does not churn the Center selection.
      const nextKeys = new Set(
        selectedNodes.map((node) => nodeSelectionDescriptor(node, canvasIdRef.current).key),
      );
      const currentKeys = new Set(currentSelectionContext.selectedItems.map((item) => item.key));
      if (setsEqual(nextKeys, currentKeys)) {
        return;
      }

      writeCenterSelection(selectedNodes, "replace");
    },
    [nestedEntitySelectionSuppressUntilRef, writeCenterSelection],
  );

  // Center → React Flow. Pure idempotent reconciler: mirror the Center
  // selection onto `node.selected` whenever they diverge (driven by external
  // selection sources). No-op when the two sides already agree.
  useEffect(() => {
    if (!selectionContext) {
      return;
    }

    const selectedCanvasKeys = new Set<string>();
    for (const item of selectionContext.selectedItems) {
      if (nodeIdBySelectionKey.has(item.key)) {
        selectedCanvasKeys.add(item.key);
      }
    }

    const nextSelectedNodeIds = canvasNodeIdsForSelectionKeys(
      nodesRef.current,
      canvasIdRef.current,
      selectedCanvasKeys,
    );
    const currentSelectedNodeIds = reactFlowSelectedNodeIds(nodesRef.current);
    if (setsEqual(nextSelectedNodeIds, currentSelectedNodeIds)) {
      return;
    }

    applyReactFlowNodeSelection(nextSelectedNodeIds);
  }, [applyReactFlowNodeSelection, nodeIdBySelectionKey, selectionContext, selectionContext?.selectedItems]);

  const replaceCanvasSelection = useCallback(
    (targetNodes: TNode | readonly TNode[]) => {
      const list = Array.isArray(targetNodes) ? targetNodes : [targetNodes];
      const selectedNodeIds = new Set(list.map((node) => node.id));
      applyReactFlowNodeSelection(selectedNodeIds);
      writeCenterSelection(list, "replace");
    },
    [applyReactFlowNodeSelection, writeCenterSelection],
  );

  const addCanvasSelections = useCallback(
    (targetNodes: readonly TNode[]) => {
      if (targetNodes.length === 0) {
        return;
      }
      const selectedNodeIds = new Set(reactFlowSelectedNodeIds(nodesRef.current));
      for (const node of targetNodes) {
        selectedNodeIds.add(node.id);
      }
      applyReactFlowNodeSelection(selectedNodeIds);
      writeCenterSelection(targetNodes, "add");
    },
    [applyReactFlowNodeSelection, writeCenterSelection],
  );

  const clearCanvasSelection = useCallback(() => {
    applyReactFlowNodeSelection(new Set());
    selectionContextRef.current?.clearSelection();
  }, [applyReactFlowNodeSelection]);

  return {
    syncCenterSelectionFromReactFlow,
    replaceCanvasSelection,
    addCanvasSelections,
    clearCanvasSelection,
  };
}
