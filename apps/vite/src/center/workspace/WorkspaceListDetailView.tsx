import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { FiList } from "react-icons/fi";

import { WorkspaceButton, type WorkspaceButtonAppearance } from "@/core/components/Button.js";

import {
  DevComponent,
  WorkspaceListEmptyState,
  WorkspaceListItem,
  WorkspaceListSectionHeader,
  WorkspaceListView,
  WorkspaceColumnView,
  WorkspaceMasterDetailSplit,
  type WorkspaceListItemSelection,
} from "./WorkspaceUiPrimitives.js";
import {
  WorkspaceEntityBoundary,
  buildWorkspaceEntitySelectionItem,
  writeWorkspaceEntityDragData,
  useWorkspaceEntityMenu,
  type WorkspaceEntityReference,
  type WorkspaceEntityActionSubject,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceContextMenu } from "./WorkspaceContextMenu.js";
import { useOptionalWorkspaceAssistantContext } from "./WorkspaceAssistantContext.js";

type ListRow<T> = { kind: "section"; key: string; label: string } | { kind: "item"; item: T };

export type WorkspaceListDetailContextMenuItem = {
  id: string;
  label: string;
  disabled?: boolean;
  tone?: "default" | "danger";
  onSelect: () => void | Promise<void>;
};

type WorkspaceListDetailViewProps<T> = {
  items: readonly T[];
  getItemId: (item: T) => string;
  selectedItemId?: string | null;
  onSelectItem: (id: string, event?: MouseEvent<HTMLButtonElement>) => void;
  renderListItem: (item: T) => ReactNode;
  rightPanel: ReactNode | null;
  rightEmpty: ReactNode;
  listHeader?: ReactNode;
  listEmpty?: ReactNode;
  listVisible?: boolean;
  storageKey?: string;
  initialSizes?: number[];
  minWidths?: number[];
  collapseSupportingBelowPx?: number;
  listItemAppearance?: WorkspaceButtonAppearance;
  getItemContextMenuItems?: (item: T) => WorkspaceListDetailContextMenuItem[];
  getItemEntity?: (item: T) => WorkspaceEntityReference | null | undefined;
  getItemEntityLabel?: (item: T) => string | undefined;
  getItemEntityPath?: (item: T) => string | undefined;
  getItemEntityText?: (item: T) => string | undefined;
  selectOnPointerDown?: boolean;
  isItemDraggable?: (item: T) => boolean;
  isItemDropHighlighted?: (item: T) => boolean;
  onItemDragStart?: (itemId: string, event: DragEvent<HTMLButtonElement>) => void;
  onItemDragEnd?: (itemId: string, event: DragEvent<HTMLButtonElement>) => void;
  onItemDragOver?: (itemId: string, event: DragEvent<HTMLButtonElement>) => void;
  onItemDragLeave?: (itemId: string, event: DragEvent<HTMLButtonElement>) => void;
  onItemDrop?: (itemId: string, event: DragEvent<HTMLButtonElement>) => void;
  /** When set with `listSectionLabel`, inserts inline month/year (or other) headers between groups. */
  listSectionKey?: (item: T) => string;
  listSectionLabel?: (sectionKey: string) => string;
  /** Optional fixed section order; when set, empty sections still render their headers. */
  listSectionOrder?: readonly string[];
  listSectionHeaderActions?: (sectionKey: string) => ReactNode;
  /** Render long lists in batches so large workspace pages do not mount every row at once. */
  listRowBatchSize?: number;
};

const DEFAULT_LIST_ROW_BATCH_SIZE = 80;

const WORKSPACE_LIST_DETAIL_MOBILE_STYLE = `
.workspace-list-detail-mobile-trigger,
.workspace-list-detail-mobile-backdrop,
.workspace-list-detail-mobile-drawer {
  display: none;
}

@media (max-width: 720px) {
  .workspace-list-detail-mobile-trigger {
    display: inline-flex;
    position: absolute;
    top: 0.32rem;
    right: 2.75rem;
    z-index: 36;
  }

  .workspace-list-detail-mobile-backdrop[data-open="true"] {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 90;
    border: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.42);
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
  }

  .workspace-list-detail-mobile-drawer[data-open="true"] {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 95;
    display: flex;
    width: min(21rem, 88vw);
    max-width: 100vw;
    min-height: 0;
    flex-direction: column;
    padding: 0 0 0.4rem 0;
    box-sizing: border-box;
    background: linear-gradient(180deg, rgba(15, 15, 17, 0.98), rgba(7, 9, 12, 0.96));
    border-right: 1px solid var(--workspace-border-strong);
    box-shadow: 18px 0 44px rgba(0, 0, 0, 0.45);
  }

  .workspace-list-detail-mobile-drawer .workspace-list-detail-list-header {
    position: relative;
    z-index: 1;
  }

  .workspace-list-detail-mobile-drawer .workspace-list-detail-list-body {
    padding: 0 0.35rem;
    box-sizing: border-box;
  }
}
`;

export function WorkspaceListDetailView<T>({
  items,
  getItemId,
  selectedItemId,
  onSelectItem,
  renderListItem,
  rightPanel,
  rightEmpty,
  listHeader,
  listEmpty,
  listVisible = true,
  storageKey,
  initialSizes,
  minWidths,
  collapseSupportingBelowPx,
  listItemAppearance = "documentListItem",
  getItemContextMenuItems,
  getItemEntity,
  getItemEntityLabel,
  getItemEntityPath,
  getItemEntityText,
  selectOnPointerDown = true,
  isItemDraggable,
  isItemDropHighlighted,
  onItemDragStart,
  onItemDragEnd,
  onItemDragOver,
  onItemDragLeave,
  onItemDrop,
  listSectionKey,
  listSectionLabel,
  listSectionOrder,
  listSectionHeaderActions,
  listRowBatchSize = DEFAULT_LIST_ROW_BATCH_SIZE,
}: WorkspaceListDetailViewProps<T>) {
  const assistant = useOptionalWorkspaceAssistantContext();
  const [contextMenu, setContextMenu] = useState<{
    itemId: string;
    x: number;
    y: number;
  } | null>(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [optimisticSelectedItemId, setOptimisticSelectedItemId] = useState<string | null>(null);
  const previousSelectedItemIdRef = useRef<string | null | undefined>(selectedItemId);
  const pointerSelectedItemIdRef = useRef<string | null>(null);

  const selectItemAndCloseMobileList = useCallback(
    (id: string, event?: MouseEvent<HTMLButtonElement>) => {
      onSelectItem(id, event);
      setMobileListOpen(false);
    },
    [onSelectItem],
  );

  const itemMap = useMemo(() => {
    return new Map(items.map((item) => [getItemId(item), item]));
  }, [getItemId, items]);

  const listRows = useMemo((): ListRow<T>[] => {
    if (listSectionKey == null || listSectionLabel == null) {
      return items.map((item) => ({ kind: "item" as const, item }));
    }
    if (listSectionOrder != null) {
      const itemsBySection = new Map<string, T[]>();
      const encounteredKeys = new Set<string>();
      for (const item of items) {
        const sectionKey = listSectionKey(item);
        encounteredKeys.add(sectionKey);
        const bucket = itemsBySection.get(sectionKey);
        if (bucket) {
          bucket.push(item);
        } else {
          itemsBySection.set(sectionKey, [item]);
        }
      }
      const orderedKeys = [
        ...listSectionOrder,
        ...Array.from(encounteredKeys).filter((sectionKey) => !listSectionOrder.includes(sectionKey)),
      ];
      const out: ListRow<T>[] = [];
      for (const sectionKey of orderedKeys) {
        out.push({
          kind: "section",
          key: `section:${sectionKey}`,
          label: listSectionLabel(sectionKey),
        });
        for (const item of itemsBySection.get(sectionKey) ?? []) {
          out.push({ kind: "item" as const, item });
        }
      }
      return out;
    }
    const out: ListRow<T>[] = [];
    let previousKey: string | null = null;
    for (const item of items) {
      const sectionKey = listSectionKey(item);
      if (sectionKey !== previousKey) {
        previousKey = sectionKey;
        out.push({
          kind: "section",
          key: `section:${sectionKey}`,
          label: listSectionLabel(sectionKey),
        });
      }
      out.push({ kind: "item", item });
    }
    return out;
  }, [items, listSectionKey, listSectionLabel, listSectionOrder]);
  const [listRowRenderLimit, setListRowRenderLimit] = useState(listRowBatchSize);

  useEffect(() => {
    setListRowRenderLimit(listRowBatchSize);
  }, [listRowBatchSize, storageKey]);

  const selectedRowIndex = useMemo(() => {
    if (!selectedItemId) {
      return -1;
    }
    return listRows.findIndex((row) => row.kind === "item" && getItemId(row.item) === selectedItemId);
  }, [getItemId, listRows, selectedItemId]);
  const effectiveListRowRenderLimit =
    listRowBatchSize > 0
      ? Math.min(listRows.length, Math.max(listRowRenderLimit, selectedRowIndex + 1))
      : listRows.length;
  const visibleListRows = listRows.slice(0, effectiveListRowRenderLimit);
  const hasHiddenListRows = effectiveListRowRenderLimit < listRows.length;
  const selectionSource = `workspace.list-detail.${storageKey ?? "default"}`;

  const contextMenuItem = contextMenu ? itemMap.get(contextMenu.itemId) : undefined;
  const contextMenuEntitySubject = useMemo<WorkspaceEntityActionSubject | null>(() => {
    if (!contextMenuItem) {
      return null;
    }
    const entity = getItemEntity?.(contextMenuItem);
    if (!entity) {
      return null;
    }
    const selectionItem = buildWorkspaceEntitySelectionItem({
      entity,
      label: getItemEntityLabel?.(contextMenuItem),
      path: getItemEntityPath?.(contextMenuItem),
      text: getItemEntityText?.(contextMenuItem),
      source: selectionSource,
    });
    return {
      entity,
      label: getItemEntityLabel?.(contextMenuItem),
      path: getItemEntityPath?.(contextMenuItem),
      text: getItemEntityText?.(contextMenuItem),
      source: selectionSource,
      selectionKey: selectionItem.key,
    };
  }, [
    contextMenuItem,
    getItemEntity,
    getItemEntityLabel,
    getItemEntityPath,
    getItemEntityText,
    selectionSource,
  ]);
  const replaceListSelectionWithSubject = useCallback(
    (subject: WorkspaceEntityActionSubject) => {
      if (!assistant) {
        return;
      }
      assistant.clearSelection();
      assistant.replaceSelectionSource(selectionSource, [
        buildWorkspaceEntitySelectionItem({
          entity: subject.entity,
          label: subject.label,
          path: subject.path,
          text: subject.text,
          source: selectionSource,
        }),
      ]);
    },
    [assistant, selectionSource],
  );
  const entityMenu = useWorkspaceEntityMenu({
    subject: contextMenuEntitySubject,
    onOpenSingle: replaceListSelectionWithSubject,
  });
  const closeEntityMenu = entityMenu.closeMenu;
  const routeContextMenuItems =
    contextMenuItem && (contextMenuEntitySubject == null || entityMenu.menu?.subjects.length === 1)
      ? getItemContextMenuItems?.(contextMenuItem) ?? []
      : [];
  const contextMenuItems = [...routeContextMenuItems, ...entityMenu.items];

  useEffect(() => {
    if (previousSelectedItemIdRef.current !== selectedItemId) {
      previousSelectedItemIdRef.current = selectedItemId;
      setOptimisticSelectedItemId(null);
      return;
    }
    if (optimisticSelectedItemId != null && selectedItemId === optimisticSelectedItemId) {
      setOptimisticSelectedItemId(null);
    }
  }, [optimisticSelectedItemId, selectedItemId]);

  useEffect(() => {
    if (optimisticSelectedItemId == null) {
      return;
    }
    if (!itemMap.has(optimisticSelectedItemId)) {
      setOptimisticSelectedItemId(null);
      return;
    }
    const timeout = window.setTimeout(() => {
      setOptimisticSelectedItemId((current) => (
        current === optimisticSelectedItemId ? null : current
      ));
    }, 1200);
    return () => {
      window.clearTimeout(timeout);
    };
  }, [itemMap, optimisticSelectedItemId]);

  useEffect(() => {
    if (contextMenu == null) {
      return;
    }

    if (!itemMap.has(contextMenu.itemId)) {
      setContextMenu(null);
      return;
    }

    function close() {
      setContextMenu(null);
      closeEntityMenu();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      }
    }

    window.addEventListener("click", close);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeEntityMenu, contextMenu, itemMap]);

  useEffect(() => {
    if (!mobileListOpen) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileListOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [mobileListOpen]);

  const listBody =
    listRows.length > 0 ? (
      <WorkspaceListView selectionSource={selectionSource}>
        {visibleListRows.map((row, rowIndex) => {
          if (row.kind === "section") {
            return (
              <WorkspaceListSectionHeader
                key={row.key}
                label={row.label}
                first={rowIndex === 0}
                actions={listSectionHeaderActions?.(row.key.slice("section:".length))}
              />
            );
          }
          const item = row.item;
          const itemId = getItemId(item);
          const isSelected = (optimisticSelectedItemId ?? selectedItemId) === itemId;
          const isDropHighlighted = isItemDropHighlighted?.(item) ?? false;
          const itemEntity = getItemEntity?.(item);
          const itemSelection: WorkspaceListItemSelection | null = itemEntity
            ? {
                ...itemEntity,
                label: getItemEntityLabel?.(item),
                path: getItemEntityPath?.(item),
                text: getItemEntityText?.(item),
              }
            : null;
          const rowButtonProps = {
            appearance: listItemAppearance,
            selected: isSelected || isDropHighlighted,
            draggable: itemEntity != null || (isItemDraggable?.(item) ?? false),
            onPointerDownCapture: (event: PointerEvent<HTMLButtonElement>) => {
              if (!selectOnPointerDown) {
                return;
              }
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
                return;
              }
              if (selectedItemId === itemId) {
                if (mobileListOpen) {
                  setMobileListOpen(false);
                }
                return;
              }
              flushSync(() => {
                setOptimisticSelectedItemId(itemId);
              });
              if (mobileListOpen) {
                pointerSelectedItemIdRef.current = itemId;
                onSelectItem(itemId);
                setMobileListOpen(false);
              }
            },
            onClick: (event: MouseEvent<HTMLButtonElement>) => {
              if (pointerSelectedItemIdRef.current === itemId) {
                pointerSelectedItemIdRef.current = null;
                return;
              }
              selectItemAndCloseMobileList(itemId, event);
            },
            onDragStart: (event: DragEvent<HTMLButtonElement>) => {
              if (itemEntity) {
                writeWorkspaceEntityDragData(event.dataTransfer, {
                  entity: itemEntity,
                  label: getItemEntityLabel?.(item),
                  path: getItemEntityPath?.(item),
                  text: getItemEntityText?.(item),
                  source: selectionSource,
                });
                event.dataTransfer.effectAllowed = "copyMove";
              }
              onItemDragStart?.(itemId, event);
            },
            onDragEnd: (event: DragEvent<HTMLButtonElement>) => {
              onItemDragEnd?.(itemId, event);
            },
            onDragOver: (event: DragEvent<HTMLButtonElement>) => {
              onItemDragOver?.(itemId, event);
            },
            onDragLeave: (event: DragEvent<HTMLButtonElement>) => {
              onItemDragLeave?.(itemId, event);
            },
            onDrop: (event: DragEvent<HTMLButtonElement>) => {
              onItemDrop?.(itemId, event);
            },
            onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
              const menuItems = getItemContextMenuItems?.(item) ?? [];
              if (menuItems.length === 0 && !itemEntity) {
                return;
              }
              event.preventDefault();
              event.stopPropagation();
              selectItemAndCloseMobileList(itemId);
              setContextMenu({
                itemId,
                x: event.clientX,
                y: event.clientY,
              });
              const selectionItem = itemEntity
                ? buildWorkspaceEntitySelectionItem({
                    entity: itemEntity,
                    label: getItemEntityLabel?.(item),
                    path: getItemEntityPath?.(item),
                    text: getItemEntityText?.(item),
                    source: selectionSource,
                  })
                : null;
              entityMenu.openMenuForSubject(
                itemEntity
                  ? {
                      entity: itemEntity,
                      label: getItemEntityLabel?.(item),
                      path: getItemEntityPath?.(item),
                      text: getItemEntityText?.(item),
                      source: selectionSource,
                      selectionKey: selectionItem?.key,
                    }
                  : null,
                event,
              );
            },
            children: renderListItem(item),
          };
          const rowButton = <WorkspaceButton {...rowButtonProps} />;
          return (
            <WorkspaceListItem
              key={itemId}
              selectionEntity={itemSelection}
              selected={isSelected || isDropHighlighted}
            >
              {itemEntity ? (
                <WorkspaceEntityBoundary
                  className="min-w-0 w-full max-w-full"
                  entity={itemEntity}
                  label={getItemEntityLabel?.(item)}
                  path={getItemEntityPath?.(item)}
                  text={getItemEntityText?.(item)}
                  enableContextMenu={false}
                >
                  {rowButton}
                </WorkspaceEntityBoundary>
              ) : (
                rowButton
              )}
            </WorkspaceListItem>
          );
        })}
        {hasHiddenListRows ? (
          <WorkspaceListItem>
            <div style={{ padding: "0.5rem 0.35rem" }}>
              <WorkspaceButton
                type="button"
                appearance="chrome"
                size="sm"
                onClick={() => setListRowRenderLimit((current) => current + listRowBatchSize)}
                style={{ width: "100%", justifyContent: "center" }}
              >
                Show more
              </WorkspaceButton>
            </div>
          </WorkspaceListItem>
        ) : null}
      </WorkspaceListView>
    ) : (
      listEmpty ?? <WorkspaceListEmptyState>No items.</WorkspaceListEmptyState>
    );

  const listPanel = (
    <div
      style={{
        display: "flex",
        boxSizing: "border-box",
        flex: "1 1 0%",
        flexDirection: "column",
        minHeight: 0,
        minWidth: 0,
        overflowX: "hidden",
        width: "100%",
        maxWidth: "100%",
      }}
    >
      {listHeader != null ? (
        <div className="workspace-list-detail-list-header" style={{ flex: "0 0 auto", minWidth: 0 }}>
          {listHeader}
        </div>
      ) : null}
      <div
        className="workspace-list-detail-list-body"
        style={{
          flex: "1 1 0%",
          minHeight: 0,
          minWidth: 0,
          overflowX: "hidden",
          overflowY: "auto",
        }}
      >
        {listBody}
      </div>
    </div>
  );

  if (!listVisible) {
    return (
      <DevComponent name="WorkspaceListDetailView">
        <WorkspaceColumnView grow padding="none" scroll="hidden">
          {rightPanel ?? rightEmpty}
        </WorkspaceColumnView>
      </DevComponent>
    );
  }

  return (
    <>
      <style>{WORKSPACE_LIST_DETAIL_MOBILE_STYLE}</style>
      <DevComponent name="WorkspaceListDetailView">
        <div className="workspace-list-detail-mobile-trigger">
          <WorkspaceButton
            type="button"
            appearance="chrome"
            aria-expanded={mobileListOpen}
            aria-label="Open list"
            icon={<FiList size={17} />}
            onClick={() => setMobileListOpen(true)}
            title="List"
          />
        </div>
        <WorkspaceMasterDetailSplit
          storageKey={storageKey}
          initialSizes={initialSizes}
          minWidths={minWidths}
          collapseSupportingBelowPx={collapseSupportingBelowPx}
          leftPanelOverflow="hidden"
          leftPanel={
            <WorkspaceColumnView grow padding="none" scroll="hidden">
              {listPanel}
            </WorkspaceColumnView>
          }
          rightPanel={rightPanel}
          rightEmpty={rightEmpty}
        />
      </DevComponent>
      <button
        type="button"
        className="workspace-list-detail-mobile-backdrop"
        data-open={mobileListOpen ? "true" : undefined}
        aria-hidden={!mobileListOpen}
        tabIndex={mobileListOpen ? 0 : -1}
        onClick={() => setMobileListOpen(false)}
      />
      <aside
        className="workspace-list-detail-mobile-drawer"
        data-open={mobileListOpen ? "true" : undefined}
        aria-label="List"
        aria-hidden={!mobileListOpen}
      >
        {mobileListOpen ? listPanel : null}
      </aside>
      {contextMenu != null && contextMenuItems.length > 0 ? (
        <WorkspaceContextMenu
          position={entityMenu.menu?.position ?? contextMenu}
          onClick={(event) => event.stopPropagation()}
        >
          {contextMenuItems.map((item) => (
            <WorkspaceButton
              key={item.id}
              appearance="fileBrowserContextMenuItem"
              role="menuitem"
              disabled={item.disabled}
              style={{
                color: item.tone === "danger" ? "var(--center-brand-rose)" : undefined,
                opacity: item.disabled ? 0.55 : 1,
              }}
              onClick={() => {
                if (item.disabled) {
                  return;
                }
                setContextMenu(null);
                closeEntityMenu();
                void item.onSelect();
              }}
            >
              {item.label}
            </WorkspaceButton>
          ))}
        </WorkspaceContextMenu>
      ) : null}
    </>
  );
}
