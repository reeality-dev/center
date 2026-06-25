import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type DragEvent,
  type HTMLAttributes,
  type MouseEvent,
  type PointerEvent,
  type RefCallback,
  type ReactNode,
} from "react";
import { useActions } from "@center/center";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  useOptionalWorkspaceAssistantContext,
  useRegisterWorkspaceVisibleEntities,
  type WorkspaceSelectionItem,
} from "./WorkspaceAssistantContext.js";
import { WorkspaceContextMenu } from "./WorkspaceContextMenu.js";
import { workspaceEntitySourceProps } from "./workspaceEntitySourceElement.js";
import { normalizeWorkspaceEntityType } from "./workspaceEntityRegistry.js";
import { useEntityActions } from "./useEntityActions.js";

export type WorkspaceEntityReference = {
  entityType: string;
  entityId: string;
  revisionId?: string;
};

export type WorkspaceEntitySource = {
  kind: string;
  data?: Record<string, unknown>;
};

export type WorkspaceTalkAboutEntityDetail = {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  source?: string;
  sources?: WorkspaceEntitySource[];
};

export type WorkspaceEntityDragData = {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  source?: string;
};

export type WorkspaceEntityActionSubject = {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  source?: string;
  selectionKey?: string;
};

export type WorkspaceEntityActionMenuItem = {
  id: string;
  label: string;
  disabled?: boolean;
  tone?: "default" | "danger";
  onSelect: () => void | Promise<void>;
};

export type WorkspaceEntityActionProviderValue = {
  getActions: (subjects: WorkspaceEntityActionSubject[]) => WorkspaceEntityActionMenuItem[];
};

export const WORKSPACE_ENTITY_DRAG_MIME = "application/x-center-workspace-entity";
export const WORKSPACE_ENTITY_DRAG_START_EVENT = "center:workspace-entity-drag-start";
export const WORKSPACE_ENTITY_DRAG_END_EVENT = "center:workspace-entity-drag-end";

const ARCHIVABLE_WORKSPACE_ENTITY_TYPES = new Set([
  "center.chat",
  "center.document",
  "center.file",
  "center.asset",
  "center.request",
]);

const WORKSPACE_ENTITY_TYPE_LABELS: Record<string, { singular: string; plural: string }> = {
  "center.asset": { singular: "asset", plural: "assets" },
  "center.chat": { singular: "chat", plural: "chats" },
  "center.document": { singular: "document", plural: "documents" },
  "center.file": { singular: "file", plural: "files" },
  "center.request": { singular: "request", plural: "requests" },
};

const WorkspaceEntityActionContext = createContext<WorkspaceEntityActionProviderValue | null>(null);

let activeWorkspaceEntityDragData: WorkspaceEntityDragData | null = null;

type WorkspaceEntityBoundaryProps = {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  source?: string;
  as?: "div" | "span" | "article" | "section";
  className?: string;
  style?: CSSProperties;
  role?: HTMLAttributes<HTMLElement>["role"];
  tabIndex?: HTMLAttributes<HTMLElement>["tabIndex"];
  "aria-label"?: string;
  draggable?: boolean;
  dragRequiresAlt?: boolean;
  dragEffectAllowed?: DataTransfer["effectAllowed"];
  onClickCapture?: HTMLAttributes<HTMLElement>["onClickCapture"];
  onClick?: HTMLAttributes<HTMLElement>["onClick"];
  onDoubleClick?: HTMLAttributes<HTMLElement>["onDoubleClick"];
  onKeyDown?: HTMLAttributes<HTMLElement>["onKeyDown"];
  onPointerEnter?: HTMLAttributes<HTMLElement>["onPointerEnter"];
  onPointerLeave?: HTMLAttributes<HTMLElement>["onPointerLeave"];
  onPointerDownCapture?: HTMLAttributes<HTMLElement>["onPointerDownCapture"];
  onMouseDownCapture?: HTMLAttributes<HTMLElement>["onMouseDownCapture"];
  onFocusCapture?: HTMLAttributes<HTMLElement>["onFocusCapture"];
  onBlurCapture?: HTMLAttributes<HTMLElement>["onBlurCapture"];
  rootRef?: RefCallback<HTMLElement>;
  enableContextMenu?: boolean;
  children: ReactNode;
};

export { normalizeWorkspaceEntityType };

export function normalizeWorkspaceEntityReference(
  entity: WorkspaceEntityReference,
): WorkspaceEntityReference {
  return {
    ...entity,
    entityType: normalizeWorkspaceEntityType(entity.entityType),
    entityId: entity.entityId.trim(),
    revisionId: entity.revisionId?.trim() || undefined,
  };
}

export function buildWorkspaceEntitySelectionItem(input: {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
  source?: string;
  meta?: Record<string, unknown>;
}): WorkspaceSelectionItem {
  const entity = normalizeWorkspaceEntityReference(input.entity);
  return {
    key: `${entity.entityType}:${entity.entityId}:${entity.revisionId ?? ""}`,
    entityType: entity.entityType,
    entityId: entity.entityId,
    label: input.label,
    path: input.path,
    text: input.text,
    source: input.source ?? "workspace.entity-boundary",
    selectedAt: new Date().toISOString(),
    meta: entity.revisionId || input.meta
      ? { ...input.meta, ...(entity.revisionId ? { revisionId: entity.revisionId } : {}) }
      : undefined,
  };
}

function workspaceEntitySelectionRevisionId(item: WorkspaceSelectionItem): string | undefined {
  const revisionId = item.meta?.revisionId;
  return typeof revisionId === "string" && revisionId.trim() ? revisionId.trim() : undefined;
}

function workspaceEntityReferenceKey(entity: WorkspaceEntityReference): string {
  const normalized = normalizeWorkspaceEntityReference(entity);
  return `${normalized.entityType}:${normalized.entityId}:${normalized.revisionId ?? ""}`;
}

function workspaceSelectionItemMatchesEntity(
  item: WorkspaceSelectionItem,
  entity: WorkspaceEntityReference,
): boolean {
  const normalized = normalizeWorkspaceEntityReference(entity);
  return (
    item.entityType === normalized.entityType &&
    item.entityId === normalized.entityId &&
    (workspaceEntitySelectionRevisionId(item) ?? "") === (normalized.revisionId ?? "")
  );
}

function workspaceSelectionItemToActionSubject(item: WorkspaceSelectionItem): WorkspaceEntityActionSubject {
  return {
    entity: {
      entityType: item.entityType,
      entityId: item.entityId,
      revisionId: workspaceEntitySelectionRevisionId(item),
    },
    label: item.label,
    path: item.path,
    text: item.text,
    source: item.source,
    selectionKey: item.key,
  };
}

function entityTypeLabelForCount(entityTypes: string[], count: number): string {
  const uniqueTypes = Array.from(new Set(entityTypes));
  if (uniqueTypes.length === 1) {
    const labels = WORKSPACE_ENTITY_TYPE_LABELS[uniqueTypes[0] ?? ""];
    if (labels) {
      return count === 1 ? labels.singular : labels.plural;
    }
  }
  return count === 1 ? "item" : "items";
}

function archiveActionLabel(subjects: WorkspaceEntityActionSubject[]): string {
  if (subjects.length === 1) {
    return "Archive";
  }
  return `Archive ${subjects.length} ${entityTypeLabelForCount(
    subjects.map((subject) => subject.entity.entityType),
    subjects.length,
  )}`;
}

export function buildWorkspaceEntitySource(input: {
  entity: WorkspaceEntityReference;
  label?: string;
  path?: string;
  text?: string;
}): WorkspaceEntitySource {
  const entity = normalizeWorkspaceEntityReference(input.entity);
  return {
    kind: "entity",
    data: {
      entityType: entity.entityType,
      entityId: entity.entityId,
      ...(entity.revisionId ? { revisionId: entity.revisionId } : {}),
      ...(input.label ? { label: input.label } : {}),
      ...(input.path ? { path: input.path } : {}),
      ...(input.text ? { text: input.text } : {}),
    },
  };
}

export function dispatchWorkspaceTalkAboutEntity(detail: WorkspaceTalkAboutEntityDetail): void {
  const entity = normalizeWorkspaceEntityReference(detail.entity);
  window.dispatchEvent(
    new CustomEvent<WorkspaceTalkAboutEntityDetail>("center:workspace-talk-about-entity", {
      detail: {
        ...detail,
        entity,
        sources: detail.sources ?? [
          buildWorkspaceEntitySource({
            entity,
            label: detail.label,
            path: detail.path,
            text: detail.text,
          }),
        ],
      },
    }),
  );
}

export function WorkspaceEntityActionProvider({
  value,
  children,
}: {
  value: WorkspaceEntityActionProviderValue;
  children: ReactNode;
}) {
  return (
    <WorkspaceEntityActionContext.Provider value={value}>
      {children}
    </WorkspaceEntityActionContext.Provider>
  );
}

function useDefaultWorkspaceEntityActions(options: {
  onActionComplete?: () => void | Promise<void>;
} = {}): WorkspaceEntityActionProviderValue["getActions"] {
  const workspaceActions = useActions();
  const assistant = useOptionalWorkspaceAssistantContext();
  return useCallback(
    (subjects: WorkspaceEntityActionSubject[]) => {
      const normalizedSubjects = subjects
        .map((subject) => ({
          ...subject,
          entity: normalizeWorkspaceEntityReference(subject.entity),
        }))
        .filter((subject) => subject.entity.entityId !== "");
      if (normalizedSubjects.length === 0) {
        return [];
      }

      const menuItems: WorkspaceEntityActionMenuItem[] = [];
      if (normalizedSubjects.length === 1) {
        const subject = normalizedSubjects[0];
        menuItems.push({
          id: "talk-about-this",
          label: "Talk about this",
          onSelect: () => {
            dispatchWorkspaceTalkAboutEntity({
              entity: subject.entity,
              label: subject.label,
              path: subject.path,
              text: subject.text,
            });
          },
        });
      }

      if (normalizedSubjects.every((subject) => ARCHIVABLE_WORKSPACE_ENTITY_TYPES.has(subject.entity.entityType))) {
        menuItems.push({
          id: "archive",
          label: archiveActionLabel(normalizedSubjects),
          tone: "danger",
          disabled: workspaceActions.isPending,
          onSelect: async () => {
            try {
              await workspaceActions.run({
                action: "center.workspace.entities.archive",
                opts: {
                  entities: normalizedSubjects.map((subject) => subject.entity),
                },
              });
              assistant?.removeSelectionEntities(normalizedSubjects.map((subject) => subject.entity));
              await options.onActionComplete?.();
            } catch (error) {
              window.alert(error instanceof Error ? error.message : String(error));
            }
          },
        });
      }

      return menuItems;
    },
    [assistant, options.onActionComplete, workspaceActions],
  );
}

export function useWorkspaceEntityActions(options: {
  onActionComplete?: () => void | Promise<void>;
} = {}): WorkspaceEntityActionProviderValue["getActions"] {
  const provided = useContext(WorkspaceEntityActionContext);
  const fallback = useDefaultWorkspaceEntityActions(options);
  return provided?.getActions ?? fallback;
}

export type WorkspaceEntityMenuState = {
  position: { x: number; y: number };
  subjects: WorkspaceEntityActionSubject[];
} | null;

export function useWorkspaceEntityMenu({
  subject,
  onOpenSingle,
}: {
  subject: WorkspaceEntityActionSubject | null;
  onOpenSingle?: (subject: WorkspaceEntityActionSubject) => void;
}) {
  const assistant = useOptionalWorkspaceAssistantContext();
  const providedEntityActions = useContext(WorkspaceEntityActionContext);
  const [menu, setMenu] = useState<WorkspaceEntityMenuState>(null);
  const backendEntityActions = useEntityActions(menu?.subjects ?? [], {
    enabled: providedEntityActions == null && menu != null,
    onActionComplete: (action, subjects) => {
      if (action.id === "archive") {
        assistant?.removeSelectionEntities(subjects.map((subject) => subject.entity));
      }
    },
  });

  const resolveSubjects = useCallback((overrideSubject?: WorkspaceEntityActionSubject | null) => {
    const targetSubject = overrideSubject ?? subject;
    if (!targetSubject) {
      return [];
    }
    const normalizedSubject = {
      ...targetSubject,
      entity: normalizeWorkspaceEntityReference(targetSubject.entity),
    };
    const candidateSelections = assistant?.selectedEntities ?? [];
    const clickedIsSelected = candidateSelections.some(
      (item) =>
        (normalizedSubject.selectionKey && item.key === normalizedSubject.selectionKey) ||
        workspaceSelectionItemMatchesEntity(item, normalizedSubject.entity),
    );
    if (!clickedIsSelected) {
      return [normalizedSubject];
    }
    const selectedSubjects = candidateSelections.map(workspaceSelectionItemToActionSubject);
    return selectedSubjects.length > 0 ? selectedSubjects : [normalizedSubject];
  }, [assistant?.selectedEntities, subject]);

  const openMenuForSubject = useCallback(
    (nextSubject: WorkspaceEntityActionSubject | null, event: MouseEvent<HTMLElement>) => {
      if (!nextSubject) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const subjects = resolveSubjects(nextSubject);
      if (subjects.length === 1) {
        onOpenSingle?.(subjects[0] as WorkspaceEntityActionSubject);
      }
      setMenu({
        position: { x: event.clientX, y: event.clientY },
        subjects,
      });
    },
    [onOpenSingle, resolveSubjects],
  );

  const openMenu = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      openMenuForSubject(subject, event);
    },
    [openMenuForSubject, subject],
  );

  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);

  const items = useMemo(() => {
    if (!menu || menu.subjects.length === 0) {
      return [];
    }
    if (providedEntityActions) {
      return providedEntityActions.getActions(menu.subjects);
    }
    const localItems: WorkspaceEntityActionMenuItem[] = [];
    if (menu.subjects.length === 1) {
      const subject = menu.subjects[0] as WorkspaceEntityActionSubject;
      localItems.push({
        id: "talk-about-this",
        label: "Talk about this",
        onSelect: () => {
          dispatchWorkspaceTalkAboutEntity({
            entity: subject.entity,
            label: subject.label,
            path: subject.path,
            text: subject.text,
          });
        },
      });
    }
    return [...localItems, ...backendEntityActions.actions];
  }, [backendEntityActions.actions, menu, providedEntityActions]);

  useEffect(() => {
    if (menu == null) {
      return;
    }
    function close() {
      setMenu(null);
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
  }, [menu]);

  return {
    menu,
    items,
    openMenu,
    openMenuForSubject,
    closeMenu,
  };
}

export function writeWorkspaceEntityDragData(
  dataTransfer: DataTransfer,
  detail: WorkspaceEntityDragData,
): void {
  const entity = normalizeWorkspaceEntityReference(detail.entity);
  const payload: WorkspaceEntityDragData = {
    entity,
    label: detail.label,
    path: detail.path,
    text: detail.text,
    source: detail.source,
  };
  dataTransfer.setData(WORKSPACE_ENTITY_DRAG_MIME, JSON.stringify(payload));
  dataTransfer.setData("text/plain", detail.label ?? detail.path ?? `${entity.entityType}:${entity.entityId}`);
  if (detail.path) {
    dataTransfer.setData("text/uri-list", detail.path);
  }
  activeWorkspaceEntityDragData = payload;
  window.dispatchEvent(
    new CustomEvent<WorkspaceEntityDragData>(WORKSPACE_ENTITY_DRAG_START_EVENT, {
      detail: payload,
    }),
  );
}

export function readWorkspaceEntityDragData(
  dataTransfer: DataTransfer,
): WorkspaceEntityDragData | null {
  if (!Array.from(dataTransfer.types).includes(WORKSPACE_ENTITY_DRAG_MIME)) {
    return null;
  }
  try {
    const raw = dataTransfer.getData(WORKSPACE_ENTITY_DRAG_MIME);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceEntityDragData>;
    const entity = parsed.entity;
    if (
      entity == null ||
      typeof entity.entityType !== "string" ||
      typeof entity.entityId !== "string" ||
      entity.entityId.trim() === ""
    ) {
      return null;
    }
    const revisionId = typeof entity.revisionId === "string" ? entity.revisionId : undefined;
    return {
      entity: normalizeWorkspaceEntityReference({
        entityType: entity.entityType,
        entityId: entity.entityId,
        revisionId,
      }),
      label: typeof parsed.label === "string" ? parsed.label : undefined,
      path: typeof parsed.path === "string" ? parsed.path : undefined,
      text: typeof parsed.text === "string" ? parsed.text : undefined,
      source: typeof parsed.source === "string" ? parsed.source : undefined,
    };
  } catch {
    return null;
  }
}

export function getActiveWorkspaceEntityDragData(): WorkspaceEntityDragData | null {
  return activeWorkspaceEntityDragData;
}

export function clearWorkspaceEntityDragData(): void {
  if (activeWorkspaceEntityDragData == null) {
    return;
  }
  activeWorkspaceEntityDragData = null;
  window.dispatchEvent(new CustomEvent(WORKSPACE_ENTITY_DRAG_END_EVENT));
}

function WorkspaceEntityRegistrar({ entity }: { entity: WorkspaceEntityReference }) {
  useRegisterWorkspaceVisibleEntities([
    {
      entityType: entity.entityType,
      entityId: entity.entityId,
    },
  ]);
  return null;
}

export function WorkspaceEntityBoundary({
  entity,
  label,
  path,
  text,
  source,
  as = "div",
  className,
  style,
  role,
  tabIndex,
  "aria-label": ariaLabel,
  draggable = false,
  dragRequiresAlt = false,
  dragEffectAllowed = "copyMove",
  onClickCapture,
  onClick,
  onDoubleClick,
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  onPointerDownCapture: providedOnPointerDownCapture,
  onMouseDownCapture: providedOnMouseDownCapture,
  onFocusCapture,
  onBlurCapture,
  rootRef,
  enableContextMenu = true,
  children,
}: WorkspaceEntityBoundaryProps) {
  const assistant = useOptionalWorkspaceAssistantContext();
  const normalizedEntity = useMemo(
    () => normalizeWorkspaceEntityReference(entity),
    [entity.entityId, entity.entityType, entity.revisionId],
  );
  const entityMenu = useWorkspaceEntityMenu({
    subject: {
      entity: normalizedEntity,
      label,
      path,
      text,
      source,
      selectionKey: workspaceEntityReferenceKey(normalizedEntity),
    },
  });

  const onContextMenu = enableContextMenu
    ? entityMenu.openMenu
    : undefined;
  const onDragStart = draggable
    ? (event: DragEvent<HTMLElement>) => {
        if (dragRequiresAlt && !event.altKey) {
          event.preventDefault();
          return;
        }
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest("button, a, input, textarea, select, [contenteditable='true'], [data-workspace-entity-drag-ignore='true']")
        ) {
          event.preventDefault();
          return;
        }
        writeWorkspaceEntityDragData(event.dataTransfer, {
          entity: normalizedEntity,
          label,
          path,
          text,
          source,
        });
        event.dataTransfer.effectAllowed = dragEffectAllowed;
      }
    : undefined;
  const onDragEnd = draggable ? clearWorkspaceEntityDragData : undefined;
  const onPointerDownCapture = (draggable && dragRequiresAlt) || providedOnPointerDownCapture
    ? (event: PointerEvent<HTMLElement>) => {
        providedOnPointerDownCapture?.(event);
        if (!event.altKey) {
          return;
        }
        event.stopPropagation();
      }
    : undefined;
  const onMouseDownCapture = (draggable && dragRequiresAlt) || providedOnMouseDownCapture
    ? (event: MouseEvent<HTMLElement>) => {
        providedOnMouseDownCapture?.(event);
        if (!event.altKey) {
          return;
        }
        event.stopPropagation();
      }
    : undefined;

  const Tag = as;

  return (
    <Tag
      className={className}
      style={style}
      role={role}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      data-center-entity-type={normalizedEntity.entityType}
      data-center-entity-id={normalizedEntity.entityId}
      data-center-entity-revision-id={normalizedEntity.revisionId}
      data-center-entity-label={label}
      {...workspaceEntitySourceProps(normalizedEntity)}
      draggable={draggable}
      onClickCapture={onClickCapture}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDownCapture={onPointerDownCapture}
      onMouseDownCapture={onMouseDownCapture}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      onContextMenu={onContextMenu}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      ref={rootRef}
    >
      {assistant ? <WorkspaceEntityRegistrar entity={normalizedEntity} /> : null}
      {children}
      {entityMenu.menu != null && entityMenu.items.length > 0 ? (
        <WorkspaceContextMenu
          position={entityMenu.menu.position}
          onClick={(event) => event.stopPropagation()}
        >
          {entityMenu.items.map((item) => (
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
                entityMenu.closeMenu();
                void item.onSelect();
              }}
            >
              {item.label}
            </WorkspaceButton>
          ))}
        </WorkspaceContextMenu>
      ) : null}
    </Tag>
  );
}
