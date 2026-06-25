import {
  normalizeCenterQueryViewData,
  type CenterQueryViewColumn,
  type CenterQueryViewData,
  type CenterQueryViewItem,
  type CenterQueryViewSection,
} from "@center/center/workspace/workspaceQueryViewData";
import {
  useCallback,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";

import { FileBrowserIconGrid } from "./IconGrid.js";
import {
  buildWorkspaceEntitySelectionDescriptor,
  createSelectionKey,
  useOptionalSelection,
  type SelectionDescriptor,
  type SelectionOrigin,
} from "../visual-lab/selection.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceEntityBoundary, type WorkspaceEntityReference } from "./WorkspaceEntityBoundary.js";
import { WorkspaceEntityListItemAdapter } from "./WorkspaceEntityListItemAdapter.js";
import {
  WorkspaceEntityThumbnailAdapter,
  type WorkspaceEntityThumbnailAdapterItem,
} from "./WorkspaceEntityThumbnailAdapter.js";
import {
  WORKSPACE_FILES_ROOT_FOLDER,
  WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM,
  WORKSPACE_ENTITY_LIGHTBOX_PARAM_KEYS,
  WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM,
  WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM,
  useWorkspaceEntityLightboxRenderer,
  type WorkspaceEntityLightboxItem,
  type WorkspaceFileLightboxFile,
} from "./WorkspaceFileLightbox.js";
import { useModal } from "./WorkspaceModalState.js";
import { buildWorkspaceEntityPath, workspaceEntityTypeLabel } from "./workspaceEntityRegistry.js";
import { WorkspaceListEmptyState } from "./WorkspaceUiPrimitives.js";
import {
  useWorkspaceUiContext,
  workspaceThumbnailGridMinColumnWidth,
} from "./WorkspaceUiContext.js";
import { workspaceSelectionModifierIntent } from "./workspaceMetaHeld.js";
import { toWebAppUrl } from "../webAppBasePath.js";

type WorkspaceQueryViewDataRendererProps = {
  value: unknown;
  dense?: boolean;
  stopCanvasEvents?: boolean;
  canvasAssetPreviewGrid?: boolean;
  selectionOrigin?: SelectionOrigin;
  onEntitySelectStart?: () => void;
  allowCanvasNodeDragOnThumbnails?: boolean;
  lightboxModalId?: string;
  gridMinColumnWidth?: string;
  gridGap?: string;
};

function shouldLetCanvasHandleWheel(event: ReactWheelEvent): boolean {
  return event.metaKey || event.getModifierState("Meta");
}

function stopNestedWheelWhenNeeded(stopCanvasEvents: boolean) {
  return (event: ReactWheelEvent) => {
    if (!stopCanvasEvents) {
      return;
    }
    if (shouldLetCanvasHandleWheel(event)) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
  };
}

const sectionStyle: CSSProperties = {
  display: "grid",
  gap: "0.5rem",
  minWidth: 0,
};

const sectionHeaderStyle: CSSProperties = {
  display: "grid",
  gap: "0.12rem",
  minWidth: 0,
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text)",
  fontSize: "0.78rem",
  fontWeight: 760,
  lineHeight: 1.3,
};

const mutedStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.72rem",
  lineHeight: 1.35,
};

const fallbackRowStyle: CSSProperties = {
  minHeight: "3.75rem",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "0.65rem",
  padding: "0.52rem 0.62rem",
  borderRadius: "6px",
  border: "1px solid rgba(148, 163, 184, 0.16)",
  background: "rgba(15, 23, 42, 0.24)",
  boxSizing: "border-box",
};

const tableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  tableLayout: "fixed",
  color: "var(--workspace-text)",
  fontSize: "0.76rem",
};

const tableHeaderCellStyle: CSSProperties = {
  padding: "0.42rem 0.5rem",
  borderBottom: "1px solid rgba(148, 163, 184, 0.2)",
  color: "var(--workspace-text-muted)",
  fontSize: "0.68rem",
  fontWeight: 760,
  textTransform: "uppercase",
};

const tableCellStyle: CSSProperties = {
  padding: "0.48rem 0.5rem",
  borderBottom: "1px solid rgba(148, 163, 184, 0.12)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  verticalAlign: "middle",
};

function allSections(data: CenterQueryViewData): CenterQueryViewSection[] {
  if (data.sections && data.sections.length > 0) {
    return data.sections;
  }
  return [
    {
      id: "items",
      title: data.title ?? "Results",
      ...(data.subtitle ? { subtitle: data.subtitle } : {}),
      items: data.items ?? [],
    },
  ];
}

function allItems(data: CenterQueryViewData): CenterQueryViewItem[] {
  const sections = data.sections ?? [];
  if (sections.length > 0) {
    return sections.flatMap((section) => section.items);
  }
  return data.items ?? [];
}

function entityPath(entity: WorkspaceEntityReference | undefined): string | undefined {
  if (!entity) {
    return undefined;
  }
  return buildWorkspaceEntityPath(entity) ?? undefined;
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function queryItemFileLightboxFile(item: CenterQueryViewItem): WorkspaceFileLightboxFile | null {
  if (item.entity?.entityType !== "center.file") {
    return null;
  }
  const thumbnail = item.thumbnail;
  const fileId = thumbnail?.fileId?.trim() || item.entity.entityId.trim();
  const fileName = thumbnail?.fileName?.trim() || String(item.data?.fileName ?? "").trim() || item.title;
  const contentType = thumbnail?.contentType?.trim() || String(item.data?.contentType ?? "").trim();
  if (!fileId || !fileName || !contentType) {
    return null;
  }
  return {
    id: fileId,
    fileName,
    contentType,
    size: readNumber(item.data?.size),
  };
}

function queryItemEntityLightboxItem(item: CenterQueryViewItem): WorkspaceEntityLightboxItem | null {
  if (!item.entity) {
    return null;
  }
  const file = queryItemFileLightboxFile(item) ?? undefined;
  return {
    entity: item.entity,
    label: item.title,
    path: entityPath(item.entity),
    text: item.text ?? item.subtitle,
    file,
    meta: {
      ...(item.data ?? {}),
      ...(item.subtitle ? { subtitle: item.subtitle } : {}),
      ...(file
        ? {
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
            ...(file.entityMetadata ? { entityMetadata: file.entityMetadata } : {}),
          }
        : {}),
    },
  };
}

function entityLightboxKeyFromParts(entityType: string, entityId: string, revisionId?: string): string {
  if (!entityType || !entityId) {
    return "";
  }
  return `${entityType}:${entityId}:${revisionId ?? ""}`;
}

function entityLightboxKey(item: WorkspaceEntityLightboxItem): string {
  return entityLightboxKeyFromParts(
    item.entity.entityType,
    item.entity.entityId,
    item.entity.revisionId,
  );
}

function workspaceFileFolder(fileName: string): string {
  const parts = fileName.trim().split("/").filter(Boolean);
  if (parts.length <= 1) {
    return WORKSPACE_FILES_ROOT_FOLDER;
  }
  return parts.slice(0, -1).join("/");
}

function navigateWorkspacePath(pathname: string, search?: string) {
  if (typeof window === "undefined") {
    return;
  }
  window.history.pushState({}, "", toWebAppUrl(pathname, search ?? ""));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function renderEntityBoundary(
  item: CenterQueryViewItem,
  children: ReactNode,
): ReactNode {
  if (!item.entity) {
    return children;
  }
  return (
    <WorkspaceEntityBoundary
      entity={item.entity}
      label={item.title}
      path={entityPath(item.entity)}
      text={item.text ?? item.subtitle}
      source="workspace.query-view-data"
      style={{ minWidth: 0 }}
    >
      {children}
    </WorkspaceEntityBoundary>
  );
}

function FallbackListItem({ item }: { item: CenterQueryViewItem }) {
  return (
    <div style={fallbackRowStyle}>
      <span style={{ display: "grid", gap: "0.15rem", minWidth: 0 }}>
        <span
          title={item.title}
          style={{
            color: "var(--workspace-text)",
            fontSize: "0.78rem",
            fontWeight: 730,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {item.title}
        </span>
        {item.subtitle ?? item.text ? (
          <span
            title={item.subtitle ?? item.text}
            style={{
              ...mutedStyle,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.subtitle ?? item.text}
          </span>
        ) : null}
      </span>
      {item.entity ? <span style={mutedStyle}>{workspaceEntityTypeLabel(item.entity.entityType)}</span> : null}
    </div>
  );
}

function QueryListItem({
  item,
  onOpenEntityLightbox,
}: {
  item: CenterQueryViewItem;
  onOpenEntityLightbox?: (item: CenterQueryViewItem) => void;
}) {
  if (item.entity) {
    return (
      <WorkspaceEntityListItemAdapter
        entity={item.entity}
        title={item.title}
        subtitle={item.subtitle}
        text={item.text}
        path={entityPath(item.entity)}
        source="workspace.query-view-data"
        onDoubleClick={() => onOpenEntityLightbox?.(item)}
      />
    );
  }
  return renderEntityBoundary(item, <FallbackListItem item={item} />);
}

function QueryGridItem({
  item,
  dense,
  isAuthReady,
  isAuthenticated,
  selectionOrigin,
  onEntitySelectStart,
  allowCanvasNodeDragOnThumbnails = false,
  onSelectionClick,
  onOpenFileLightbox,
  onOpenEntityLightbox,
}: {
  item: CenterQueryViewItem;
  dense: boolean;
  isAuthReady: boolean;
  isAuthenticated: boolean;
  selectionOrigin?: SelectionOrigin;
  onEntitySelectStart?: () => void;
  allowCanvasNodeDragOnThumbnails?: boolean;
  onSelectionClick?: (event: ReactMouseEvent<HTMLButtonElement>, selection: SelectionDescriptor) => boolean;
  onOpenFileLightbox?: (item: WorkspaceEntityThumbnailAdapterItem) => void;
  onOpenEntityLightbox?: (item: WorkspaceEntityThumbnailAdapterItem) => void;
}) {
  if (!item.entity) {
    return renderEntityBoundary(item, <FallbackListItem item={item} />);
  }
  return (
    <WorkspaceEntityThumbnailAdapter
      item={{ ...item, entity: item.entity }}
      dense={dense}
      isAuthReady={isAuthReady}
      isAuthenticated={isAuthenticated}
      selectionOrigin={selectionOrigin}
      onEntitySelectStart={onEntitySelectStart}
      allowCanvasNodeDrag={allowCanvasNodeDragOnThumbnails}
      onSelectionClick={onSelectionClick}
      onOpenFileLightbox={onOpenFileLightbox}
      onOpenEntityLightbox={onOpenEntityLightbox}
    />
  );
}

function inferColumns(items: CenterQueryViewItem[]): CenterQueryViewColumn[] {
  const dataKeys = new Set<string>();
  for (const item of items) {
    for (const key of Object.keys(item.data ?? {})) {
      dataKeys.add(key);
      if (dataKeys.size >= 4) {
        break;
      }
    }
    if (dataKeys.size >= 4) {
      break;
    }
  }
  return [
    { key: "title", label: "Title", valueKind: "text" },
    ...Array.from(dataKeys).map((key) => ({ key, label: key, valueKind: "text" as const })),
  ];
}

function valueForColumn(item: CenterQueryViewItem, column: CenterQueryViewColumn): unknown {
  if (column.key === "title") return item.title;
  if (column.key === "subtitle") return item.subtitle;
  if (column.key === "text") return item.text;
  if (column.key === "entity") return item.entity?.entityId;
  return item.data?.[column.key];
}

function formatCellValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function QueryTable({ data }: { data: CenterQueryViewData }) {
  const items = allItems(data);
  const columns = data.columns && data.columns.length > 0 ? data.columns : inferColumns(items);
  return (
    <div style={{ overflowX: "auto", minWidth: 0 }}>
      <table style={tableStyle}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                style={{
                  ...tableHeaderCellStyle,
                  width: column.width,
                  textAlign: column.align === "end" ? "right" : column.align === "center" ? "center" : "left",
                }}
              >
                {column.label ?? column.key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  title={formatCellValue(valueForColumn(item, column))}
                  style={{
                    ...tableCellStyle,
                    textAlign: column.align === "end" ? "right" : column.align === "center" ? "center" : "left",
                  }}
                >
                  {column.key === "title" && item.entity
                    ? renderEntityBoundary(item, <span>{item.title}</span>)
                    : formatCellValue(valueForColumn(item, column))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionHeader({
  section,
  showSubtitle,
}: {
  section: CenterQueryViewSection;
  showSubtitle: boolean;
}) {
  return (
    <div style={sectionHeaderStyle}>
      <h3 style={sectionTitleStyle}>{section.title}</h3>
      {showSubtitle && section.subtitle ? <span style={mutedStyle}>{section.subtitle}</span> : null}
    </div>
  );
}

export function WorkspaceQueryViewDataRenderer({
  value,
  dense = false,
  stopCanvasEvents = false,
  canvasAssetPreviewGrid = false,
  selectionOrigin,
  onEntitySelectStart,
  allowCanvasNodeDragOnThumbnails = false,
  lightboxModalId: providedLightboxModalId,
  gridMinColumnWidth,
  gridGap,
}: WorkspaceQueryViewDataRendererProps) {
  const data = useMemo(() => normalizeCenterQueryViewData(value), [value]);
  const session = useCenterSession();
  const selectionContext = useOptionalSelection();
  const workspaceUi = useWorkspaceUiContext();
  const lightboxModalInstanceId = useId();
  const generatedLightboxModalId = useMemo(
    () => `workspace.query-view-data.file-lightbox.${lightboxModalInstanceId.replace(/:/g, "")}`,
    [lightboxModalInstanceId],
  );
  const lightboxModalId = providedLightboxModalId ?? generatedLightboxModalId;
  const lightboxModal = useModal(lightboxModalId, {
    clearParamKeys: WORKSPACE_ENTITY_LIGHTBOX_PARAM_KEYS,
  });
  const [lightboxItems, setLightboxItems] = useState<WorkspaceEntityLightboxItem[]>([]);
  const [selectionAnchorKey, setSelectionAnchorKey] = useState<string | null>(null);
  const sections = useMemo(() => data ? allSections(data) : [], [data]);
  const lightboxItemsByEntityKey = useMemo(() => {
    if (!data) {
      return new Map<string, WorkspaceEntityLightboxItem>();
    }
    const entries = new Map<string, WorkspaceEntityLightboxItem>();
    for (const item of allItems(data)) {
      const lightboxItem = queryItemEntityLightboxItem(item);
      if (lightboxItem) {
        entries.set(entityLightboxKey(lightboxItem), lightboxItem);
      }
    }
    return entries;
  }, [data]);
  const lightboxEntityType = lightboxModal.getParam(WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM)?.trim() ?? "";
  const lightboxEntityId = lightboxModal.getParam(WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM)?.trim() ?? "";
  const lightboxRevisionId = lightboxModal.getParam(WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM)?.trim() ?? "";
  const lightboxActiveKey = entityLightboxKeyFromParts(lightboxEntityType, lightboxEntityId, lightboxRevisionId);
  const lightboxFallbackItem = lightboxActiveKey ? lightboxItemsByEntityKey.get(lightboxActiveKey) ?? null : null;
  const lightboxItem =
    lightboxItems.find((item) => entityLightboxKey(item) === lightboxActiveKey) ?? lightboxFallbackItem;
  const lightboxItemIndex = lightboxItem == null
    ? -1
    : lightboxItems.findIndex((item) => entityLightboxKey(item) === entityLightboxKey(lightboxItem));
  const lightboxCurrentFolder = lightboxItem?.file ? workspaceFileFolder(lightboxItem.file.fileName) : WORKSPACE_FILES_ROOT_FOLDER;
  const openEntityLightbox = useCallback(
    (selectedItem: CenterQueryViewItem, sectionItems: CenterQueryViewItem[]) => {
      const galleryItems = sectionItems.flatMap((candidate) => {
        const item = queryItemEntityLightboxItem(candidate);
        return item ? [item] : [];
      });
      const selectedLightboxItem = queryItemEntityLightboxItem(selectedItem);
      if (!selectedLightboxItem) {
        return;
      }
      setLightboxItems(galleryItems);
      lightboxModal.open({
        [WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM]: selectedLightboxItem.entity.entityType,
        [WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM]: selectedLightboxItem.entity.entityId,
        [WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM]: selectedLightboxItem.entity.revisionId,
      });
    },
    [lightboxModal.open],
  );
  const handleLightboxNavigate = useCallback(
    (item: WorkspaceEntityLightboxItem) => {
      lightboxModal.replace({
        [WORKSPACE_ENTITY_LIGHTBOX_TYPE_PARAM]: item.entity.entityType,
        [WORKSPACE_ENTITY_LIGHTBOX_ID_PARAM]: item.entity.entityId,
        [WORKSPACE_ENTITY_LIGHTBOX_REVISION_PARAM]: item.entity.revisionId,
      });
    },
    [lightboxModal.replace],
  );
  useWorkspaceEntityLightboxRenderer({
    modalId: lightboxModalId,
    modal: lightboxModal,
    item: lightboxItem,
    items: lightboxItems.length > 0 ? lightboxItems : lightboxItem ? [lightboxItem] : [],
    itemIndex: lightboxItemIndex,
    onNavigateEntity: handleLightboxNavigate,
    navigate: navigateWorkspacePath,
    currentFolder: lightboxCurrentFolder,
  });
  if (!data) {
    return null;
  }
  const itemCount = sections.reduce((total, section) => total + section.items.length, 0);
  if (itemCount === 0) {
    return <WorkspaceListEmptyState>{data.emptyMessage ?? "No results."}</WorkspaceListEmptyState>;
  }
  if (data.view === "table") {
    return <QueryTable data={data} />;
  }
  const contextThumbnailSize = workspaceUi?.thumbnailSize?.value;
  const resolvedGridMinColumnWidth = gridMinColumnWidth
    ?? (contextThumbnailSize != null
      ? workspaceThumbnailGridMinColumnWidth(contextThumbnailSize, { min: dense ? 3.25 : 3.5 })
      : dense ? "4.35rem" : "5.2rem");
  const resolvedGridGap = gridGap ?? (dense ? "0.38rem" : "0.5rem");
  const resolvedGridIconScale = contextThumbnailSize ?? 0.8;
  const handleGridSelectionClick = useCallback(
    (
      event: ReactMouseEvent<HTMLButtonElement>,
      selection: SelectionDescriptor,
      sectionItems: CenterQueryViewItem[],
    ): boolean => {
      if (!selectionContext) {
        setSelectionAnchorKey(selection.key);
        return false;
      }
      if (!event.shiftKey) {
        setSelectionAnchorKey(selection.key);
        return false;
      }
      const selectableKeys = sectionItems
        .map((item) => queryItemFileLightboxFile(item)?.id)
        .filter((id): id is string => Boolean(id))
        .map((fileId) => createSelectionKey("center.file", fileId));
      const anchorKey = selectionAnchorKey && selectableKeys.includes(selectionAnchorKey)
        ? selectionAnchorKey
        : selectionContext.selectedItems
            .map((item) => item.key)
            .find((key) => selectableKeys.includes(key));
      const anchorIndex = anchorKey ? selectableKeys.indexOf(anchorKey) : -1;
      const targetIndex = selectableKeys.indexOf(selection.key);
      if (anchorIndex < 0 || targetIndex < 0) {
        setSelectionAnchorKey(selection.key);
        return false;
      }
      const start = Math.min(anchorIndex, targetIndex);
      const end = Math.max(anchorIndex, targetIndex);
      const rangeKeys = new Set(selectableKeys.slice(start, end + 1));
      const rangeSelections: SelectionDescriptor[] = [];
      for (const item of sectionItems) {
        const file = queryItemFileLightboxFile(item);
        if (!file || !rangeKeys.has(createSelectionKey("center.file", file.id))) {
          continue;
        }
        const title = file.fileName.split("/").filter(Boolean).pop() || file.fileName || file.id;
        rangeSelections.push(buildWorkspaceEntitySelectionDescriptor({
          entity: { entityType: "center.file", entityId: file.id },
          label: title,
          context: "Workspace query image",
          summary: file.fileName,
          selectionOrigin,
          meta: {
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
            ...(selectionOrigin
              ? {
                  selectionOrigin,
                  selectionScreen: selectionOrigin.screen,
                  selectionSurface: selectionOrigin.surface,
                  owningEntityType: selectionOrigin.owningEntityType,
                  owningEntityId: selectionOrigin.owningEntityId,
                  owningLabel: selectionOrigin.owningLabel,
                }
              : {}),
          },
        }));
      }
      if (workspaceSelectionModifierIntent(event).isAdditiveClick) {
        selectionContext.addSelections(rangeSelections);
      } else {
        selectionContext.replaceSelections(rangeSelections);
      }
      return true;
    },
    [selectionAnchorKey, selectionContext, selectionOrigin],
  );
  const content = (
    <div
      style={{ display: "grid", gap: dense ? "0.55rem" : "0.8rem", minWidth: 0 }}
      onWheelCapture={stopNestedWheelWhenNeeded(stopCanvasEvents)}
    >
      {sections.map((section) => (
        <section key={section.id} style={sectionStyle}>
          {data.sections && data.sections.length > 0 ? (
            <SectionHeader section={section} showSubtitle={data.view !== "grid"} />
          ) : null}
          {data.view === "grid" ? (
            <FileBrowserIconGrid
              iconScale={resolvedGridIconScale}
              minColumnWidth={resolvedGridMinColumnWidth}
              gap={resolvedGridGap}
              className={stopCanvasEvents ? "nowheel" : undefined}
              data-canvas-asset-preview-grid={canvasAssetPreviewGrid ? "true" : undefined}
              onWheelCapture={stopNestedWheelWhenNeeded(stopCanvasEvents)}
              style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(${resolvedGridMinColumnWidth}, ${resolvedGridMinColumnWidth}))`,
                justifyContent: "start",
              }}
            >
              {section.items.map((item) => (
                <QueryGridItem
                  key={item.id}
                  item={item}
                  dense={dense}
                  isAuthReady={session.isAuthReady}
                  isAuthenticated={session.isAuthenticated}
                  selectionOrigin={selectionOrigin}
                  onEntitySelectStart={onEntitySelectStart}
                  allowCanvasNodeDragOnThumbnails={allowCanvasNodeDragOnThumbnails}
                  onSelectionClick={(event, selection) => handleGridSelectionClick(event, selection, section.items)}
                  onOpenFileLightbox={(selectedItem) => {
                    openEntityLightbox(selectedItem, section.items);
                  }}
                  onOpenEntityLightbox={(selectedItem) => {
                    openEntityLightbox(selectedItem, section.items);
                  }}
                />
              ))}
            </FileBrowserIconGrid>
          ) : (
            <div style={{ display: "grid", gap: "0.38rem", minWidth: 0 }}>
              {section.items.map((item) => (
                <QueryListItem
                  key={item.id}
                  item={item}
                  onOpenEntityLightbox={(selectedItem) => openEntityLightbox(selectedItem, section.items)}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );

  return content;
}
