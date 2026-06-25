export type WorkspaceDockDropPosition =
  | "top"
  | "right"
  | "bottom"
  | "left"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export type WorkspaceDockDirection = "horizontal" | "vertical";

export type WorkspaceDockLayoutLeafNode<ItemId extends string = string> = {
  type: "leaf";
  itemId: ItemId;
};

export type WorkspaceDockLayoutSplitNode<ItemId extends string = string> = {
  type: "split";
  splitId: string;
  direction: WorkspaceDockDirection;
  sizes: [number, number];
  children: [WorkspaceDockLayoutNode<ItemId>, WorkspaceDockLayoutNode<ItemId>];
};

export type WorkspaceDockLayoutNode<ItemId extends string = string> =
  | WorkspaceDockLayoutLeafNode<ItemId>
  | WorkspaceDockLayoutSplitNode<ItemId>;

type WorkspaceDockPrimaryDropPosition = "top" | "right" | "bottom" | "left";

function createSplitId(): string {
  return crypto.randomUUID();
}

function normalizeDockDropPosition(
  position: WorkspaceDockDropPosition,
): WorkspaceDockPrimaryDropPosition {
  switch (position) {
    case "top-left":
    case "top-right":
      return "top";
    case "bottom-left":
    case "bottom-right":
      return "bottom";
    default:
      return position;
  }
}

function clampDockSize(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 50;
  }
  return Math.min(Math.max(value, 5), 95);
}

function normalizeDockSizes(sizes: readonly number[]): [number, number] {
  const first = clampDockSize(sizes[0] ?? 50);
  const second = clampDockSize(sizes[1] ?? 50);
  const total = first + second;
  if (total <= 0) {
    return [50, 50];
  }
  return [Number(((first / total) * 100).toFixed(3)), Number(((second / total) * 100).toFixed(3))];
}

export function createWorkspaceDockLeaf<ItemId extends string>(
  itemId: ItemId,
): WorkspaceDockLayoutLeafNode<ItemId> {
  return {
    type: "leaf",
    itemId,
  };
}

export function createWorkspaceDockSplit<ItemId extends string>(
  direction: WorkspaceDockDirection,
  first: WorkspaceDockLayoutNode<ItemId>,
  second: WorkspaceDockLayoutNode<ItemId>,
  sizes: readonly number[] = [50, 50],
): WorkspaceDockLayoutSplitNode<ItemId> {
  return {
    type: "split",
    splitId: createSplitId(),
    direction,
    sizes: normalizeDockSizes(sizes),
    children: [first, second],
  };
}

export function collectWorkspaceDockItemIds<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
): ItemId[] {
  if (layout == null) {
    return [];
  }
  if (layout.type === "leaf") {
    return [layout.itemId];
  }
  return [
    ...collectWorkspaceDockItemIds(layout.children[0]),
    ...collectWorkspaceDockItemIds(layout.children[1]),
  ];
}

export function workspaceDockContainsItem<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  itemId: ItemId,
): boolean {
  if (layout == null) {
    return false;
  }
  if (layout.type === "leaf") {
    return layout.itemId === itemId;
  }
  return (
    workspaceDockContainsItem(layout.children[0], itemId) ||
    workspaceDockContainsItem(layout.children[1], itemId)
  );
}

export function readFirstWorkspaceDockItemId<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
): ItemId | null {
  if (layout == null) {
    return null;
  }
  if (layout.type === "leaf") {
    return layout.itemId;
  }
  return (
    readFirstWorkspaceDockItemId(layout.children[0]) ??
    readFirstWorkspaceDockItemId(layout.children[1]) ??
    null
  );
}

export function replaceWorkspaceDockItem<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  currentItemId: ItemId,
  nextItemId: ItemId,
): WorkspaceDockLayoutNode<ItemId> | null {
  if (layout == null) {
    return null;
  }
  if (layout.type === "leaf") {
    return layout.itemId === currentItemId ? createWorkspaceDockLeaf(nextItemId) : layout;
  }
  return {
    ...layout,
    children: [
      replaceWorkspaceDockItem(layout.children[0], currentItemId, nextItemId) ?? layout.children[0],
      replaceWorkspaceDockItem(layout.children[1], currentItemId, nextItemId) ?? layout.children[1],
    ],
  };
}

export function removeWorkspaceDockItem<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  itemId: ItemId,
): WorkspaceDockLayoutNode<ItemId> | null {
  if (layout == null) {
    return null;
  }
  if (layout.type === "leaf") {
    return layout.itemId === itemId ? null : layout;
  }
  const left = removeWorkspaceDockItem(layout.children[0], itemId);
  const right = removeWorkspaceDockItem(layout.children[1], itemId);
  if (left == null && right == null) {
    return null;
  }
  if (left == null) {
    return right;
  }
  if (right == null) {
    return left;
  }
  return {
    ...layout,
    children: [left, right],
  };
}

function insertWorkspaceDockItemIntoNode<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId>,
  itemId: ItemId,
  targetItemId: ItemId,
  position: WorkspaceDockPrimaryDropPosition,
): WorkspaceDockLayoutNode<ItemId> {
  if (layout.type === "leaf") {
    if (layout.itemId !== targetItemId) {
      return layout;
    }
    const nextLeaf = createWorkspaceDockLeaf(itemId);
    const direction =
      position === "left" || position === "right" ? "horizontal" : "vertical";
    const children =
      position === "left" || position === "top"
        ? [nextLeaf, layout]
        : [layout, nextLeaf];
    return createWorkspaceDockSplit(direction, children[0], children[1]);
  }
  return {
    ...layout,
    children: [
      insertWorkspaceDockItemIntoNode(layout.children[0], itemId, targetItemId, position),
      insertWorkspaceDockItemIntoNode(layout.children[1], itemId, targetItemId, position),
    ],
  };
}

export function insertWorkspaceDockItem<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  itemId: ItemId,
  targetItemId: ItemId | null,
  position: WorkspaceDockDropPosition,
): WorkspaceDockLayoutNode<ItemId> {
  const primaryPosition = normalizeDockDropPosition(position);
  const withoutExisting = removeWorkspaceDockItem(layout, itemId);
  if (withoutExisting == null) {
    return createWorkspaceDockLeaf(itemId);
  }
  if (targetItemId == null || !workspaceDockContainsItem(withoutExisting, targetItemId)) {
    const fallbackTargetId = readFirstWorkspaceDockItemId(withoutExisting);
    if (fallbackTargetId == null) {
      return createWorkspaceDockLeaf(itemId);
    }
    return insertWorkspaceDockItemIntoNode(withoutExisting, itemId, fallbackTargetId, primaryPosition);
  }
  return insertWorkspaceDockItemIntoNode(withoutExisting, itemId, targetItemId, primaryPosition);
}

export function updateWorkspaceDockSplitSizes<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  splitId: string,
  sizes: readonly number[],
): WorkspaceDockLayoutNode<ItemId> | null {
  if (layout == null) {
    return null;
  }
  if (layout.type === "leaf") {
    return layout;
  }
  if (layout.splitId === splitId) {
    return {
      ...layout,
      sizes: normalizeDockSizes(sizes),
    };
  }
  return {
    ...layout,
    children: [
      updateWorkspaceDockSplitSizes(layout.children[0], splitId, sizes) ?? layout.children[0],
      updateWorkspaceDockSplitSizes(layout.children[1], splitId, sizes) ?? layout.children[1],
    ],
  };
}

export function filterWorkspaceDockLayout<ItemId extends string>(
  layout: WorkspaceDockLayoutNode<ItemId> | null,
  isValidItem: (itemId: ItemId) => boolean,
): WorkspaceDockLayoutNode<ItemId> | null {
  if (layout == null) {
    return null;
  }
  if (layout.type === "leaf") {
    return isValidItem(layout.itemId) ? layout : null;
  }
  const left = filterWorkspaceDockLayout(layout.children[0], isValidItem);
  const right = filterWorkspaceDockLayout(layout.children[1], isValidItem);
  if (left == null && right == null) {
    return null;
  }
  if (left == null) {
    return right;
  }
  if (right == null) {
    return left;
  }
  return {
    ...layout,
    children: [left, right],
  };
}

export function normalizeWorkspaceDockLayoutNode(
  value: unknown,
): WorkspaceDockLayoutNode | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }
  const record = value as {
    type?: unknown;
    itemId?: unknown;
    splitId?: unknown;
    direction?: unknown;
    sizes?: unknown;
    children?: unknown;
  };
  if (record.type === "leaf") {
    return typeof record.itemId === "string" && record.itemId.trim() !== ""
      ? createWorkspaceDockLeaf(record.itemId)
      : null;
  }
  if (record.type !== "split") {
    return null;
  }
  if (
    typeof record.splitId !== "string" ||
    (record.direction !== "horizontal" && record.direction !== "vertical") ||
    !Array.isArray(record.sizes) ||
    record.sizes.length !== 2 ||
    !Array.isArray(record.children) ||
    record.children.length !== 2
  ) {
    return null;
  }
  const firstChild = normalizeWorkspaceDockLayoutNode(record.children[0]);
  const secondChild = normalizeWorkspaceDockLayoutNode(record.children[1]);
  if (firstChild == null || secondChild == null) {
    return null;
  }
  return {
    type: "split",
    splitId: record.splitId,
    direction: record.direction,
    sizes: normalizeDockSizes(record.sizes.filter((size): size is number => typeof size === "number")),
    children: [firstChild, secondChild],
  };
}
