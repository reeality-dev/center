import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentProps,
  type DragEvent,
  type HTMLAttributes,
  type MouseEvent,
  type RefObject,
  type ReactNode,
} from "react";
import { FiChevronDown } from "react-icons/fi";

import { centerBrandChipStyleCompact, type CenterBrandChipCssVar } from "./centerBrandPalette.js";
import { DevComponent } from "./DevComponent.js";
import { showWorkspaceErrorToast } from "./workspaceErrorToast.js";
import { useWorkspaceColumnSplitControls } from "./WorkspaceColumnSplit.js";
import {
  buildWorkspaceEntitySelectionItem,
  clearWorkspaceEntityDragData,
  writeWorkspaceEntityDragData,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import {
  useOptionalWorkspaceAssistantContext,
  type WorkspaceSelectionItem,
} from "./WorkspaceAssistantContext.js";
import { WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE } from "./workspaceInsets.js";
import {
  workspaceModifierDebugSnapshot,
  workspaceSelectionModifierIntent,
  workspaceSelectionDebugLog,
  type WorkspaceSelectionModifierEvent,
} from "./workspaceMetaHeld.js";

export { DevComponent } from "./DevComponent.js";
export type { DevComponentLayout } from "./DevComponent.js";

/** Thumbnail slot: image URL string, or arbitrary React (e.g. a scaled component preview). */
export type WorkspaceListAttachmentSlot = string | ReactNode;

export const WORKSPACE_COLUMN_SURFACE_BACKGROUND =
  "linear-gradient(180deg, rgba(20, 23, 31, 0.9), rgba(12, 14, 19, 0.86))";

/** See `docs/public/center/workspace-ui-layout.mdx` — default inner paddings for list/detail splits. */
const WORKSPACE_MASTER_DETAIL_SPLIT_DEFAULTS = {
  leftPadding: "0",
  rightPadding: "0",
  panelGap: "0.65rem",
  primaryPanel: "right",
  collapseSupportingBelowPx: 680,
  contentPanel: "right",
} as const;

/**
 * Resizable two-column layout for master/detail routes. Forwards to `WorkspacePersistedColumnSplit` with
 * canonical padding and gap so callers usually only provide panels and sizing.
 */
export function WorkspaceMasterDetailSplit(
  props: ComponentProps<typeof WorkspacePersistedColumnSplit>,
) {
  return (
    <DevComponent name="WorkspaceMasterDetailSplit">
      <WorkspacePersistedColumnSplit {...WORKSPACE_MASTER_DETAIL_SPLIT_DEFAULTS} {...props} />
    </DevComponent>
  );
}

export type WorkspaceColumnPadding = "none" | "page" | "panel" | "inspector";

const WORKSPACE_COLUMN_PADDING: Record<WorkspaceColumnPadding, CSSProperties | undefined> = {
  none: undefined,
  /** Matches `workspaceScrollColumnStyle` content padding. */
  page: { padding: "0.4rem 0 0.65rem" },
  panel: { padding: "0.4rem 0 0.65rem" },
  /** Inspector shell: `0.5rem` all sides (Tailwind `p-2`). */
  inspector: { padding: `0.5rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}` },
};

export const WORKSPACE_COLUMN_BODY_INSET_STYLE = {
  padding: `var(--workspace-column-content-y-gap) ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
} as const satisfies CSSProperties;

export type WorkspaceColumnViewProps = {
  children: ReactNode;
  /** When true (default), fills flex parent with `min-height: 0` for split columns. */
  grow?: boolean;
  padding?: WorkspaceColumnPadding;
  /** Use `hidden` when a child owns scrolling (editor, nested split). */
  scroll?: "auto" | "hidden";
  className?: string;
  style?: CSSProperties;
} & Pick<HTMLAttributes<HTMLDivElement>, "onMouseDownCapture">;

/**
 * Vertical stack used inside split columns (sidebar, document column, inspector body).
 * Prefer this over ad hoc `div`s so `min-height` / overflow stay consistent.
 */
export function WorkspaceColumnView({
  children,
  grow = true,
  padding = "none",
  scroll = "hidden",
  className,
  style,
  onMouseDownCapture,
}: WorkspaceColumnViewProps) {
  const base: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    ...(grow ? { flex: 1, minHeight: 0 } : { flexShrink: 0 }),
    overflowX: "hidden",
    overflowY: scroll,
    borderRadius: "1.25rem",
    border: "1px solid var(--workspace-border-soft)",
    boxSizing: "border-box",
    background: WORKSPACE_COLUMN_SURFACE_BACKGROUND,
    boxShadow:
      "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 18px 42px rgba(0, 0, 0, 0.22)",
    backdropFilter: "blur(18px) saturate(1.12)",
  };
  return (
    <div
      className={["workspace-column-view", className].filter(Boolean).join(" ")}
      style={{ ...base, ...WORKSPACE_COLUMN_PADDING[padding], ...style }}
      onMouseDownCapture={onMouseDownCapture}
    >
      {children}
    </div>
  );
}

export type WorkspaceCenteredLayoutProps = {
  children: ReactNode;
  maxWidth?: CSSProperties["maxWidth"];
  style?: CSSProperties;
};

/**
 * Centered page-width workspace content. The outer scroll column owns the shared
 * chrome inset; this wrapper keeps route content from stretching edge-to-edge.
 */
export function WorkspaceCenteredLayout({
  children,
  maxWidth = "72rem",
  style,
}: WorkspaceCenteredLayoutProps) {
  return (
    <DevComponent name="WorkspaceCenteredLayout">
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth,
          marginInline: "auto",
          padding: "0.4rem 0 1.6rem",
          minWidth: 0,
          ...style,
        }}
      >
        {children}
      </div>
    </DevComponent>
  );
}

/**
 * Host column for the documents route list/detail split (and modals): filled column, no outer scroll
 * on the shell. Wraps `WorkspaceColumnView` with the canonical document-route presets.
 */
export function DocumentColumnHost({
  children,
  ...rest
}: Omit<WorkspaceColumnViewProps, "grow" | "padding" | "scroll">) {
  return (
    <DevComponent name="DocumentColumnHost">
      <WorkspaceColumnView grow padding="none" scroll="hidden" {...rest}>
        {children}
      </WorkspaceColumnView>
    </DevComponent>
  );
}

export type WorkspaceCardProps = {
  children: ReactNode;
  border?: CSSProperties["border"];
  borderRadius?: CSSProperties["borderRadius"];
  background?: CSSProperties["background"];
  boxShadow?: CSSProperties["boxShadow"];
  style?: CSSProperties;
} & Omit<HTMLAttributes<HTMLDivElement>, "style" | "children">;

/** Shared card chrome: border, radius, background, and border-box sizing. */
export function WorkspaceCard({
  children,
  border = "1px solid rgba(226, 232, 240, 0.08)",
  borderRadius = "1.25rem",
  background = "linear-gradient(180deg, rgba(49, 59, 78, 0.42), rgba(18, 22, 30, 0.32))",
  boxShadow = "inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 16px 34px rgba(0, 0, 0, 0.26)",
  style,
  ...rest
}: WorkspaceCardProps) {
  return (
    <div
      style={{
        border,
        borderRadius,
        background,
        boxSizing: "border-box",
        boxShadow,
        backdropFilter: "blur(18px) saturate(1.15)",
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export const WORKSPACE_COLUMN_HEADER_HEIGHT = "2.5rem";

export type WorkspaceColumnHeaderProps = {
  title?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  mode?: "default" | "tabs";
  railLabel?: string | null;
  className?: string;
  style?: CSSProperties;
  /**
   * When this header sits in a `WorkspaceColumnSplit` / `WorkspacePersistedColumnSplit` column, set to
   * `"left"` or `"right"` so double-clicking the title strip toggles collapse/expand for
   * that column (rail snap or min-width snap). Omits when the header is not in a split.
   * If {@link onTitleDoubleClick} is set, that handler runs **instead of** the split
   * toggle.
   */
  splitColumnSide?: "left" | "right";
  titleAreaStyle?: CSSProperties;
  titleStyle?: CSSProperties;
  /**
   * Custom double-click on the **title** span (e.g. rename). When set, the split
   * double-click action is not used.
   */
  onTitleDoubleClick?: (event: MouseEvent<HTMLSpanElement>) => void;
};

export type WorkspaceColumnTabHeaderProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

function getWorkspaceColumnRailLabel(title: ReactNode): string | null {
  if (typeof title === "string") {
    const trimmed = title.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof title === "number") {
    return String(title);
  }
  return null;
}

/** Fixed-height column header shared by workspace split/list/inspector columns. */
export function WorkspaceColumnHeader({
  title,
  leading,
  actions,
  children,
  mode = "default",
  railLabel: railLabelOverride,
  className,
  style,
  splitColumnSide,
  titleAreaStyle,
  titleStyle,
  onTitleDoubleClick,
}: WorkspaceColumnHeaderProps) {
  const columnSplitControls = useWorkspaceColumnSplitControls();
  const railLabel = railLabelOverride ?? getWorkspaceColumnRailLabel(title);
  const lastSyncedRailLabelRef = useRef<{ side: "left" | "right"; label: string | null } | null>(null);

  useEffect(() => {
    if (splitColumnSide == null || columnSplitControls == null) {
      lastSyncedRailLabelRef.current = null;
      return;
    }
    const lastSynced = lastSyncedRailLabelRef.current;
    if (lastSynced?.side === splitColumnSide && lastSynced.label === railLabel) {
      return;
    }
    lastSyncedRailLabelRef.current = { side: splitColumnSide, label: railLabel };
    columnSplitControls.setColumnRailLabel(splitColumnSide, railLabel);
  }, [columnSplitControls, railLabel, splitColumnSide]);

  const onTitleStripDoubleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (splitColumnSide == null || columnSplitControls == null) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (splitColumnSide === "left") {
        columnSplitControls.toggleLeft();
      } else {
        columnSplitControls.toggleRight();
      }
    },
    [columnSplitControls, splitColumnSide],
  );

  const titleStripTitle = onTitleDoubleClick
    ? "Double-click to rename"
    : splitColumnSide != null && columnSplitControls != null
      ? "Double-click to collapse or expand this column"
      : undefined;

  return (
    <DevComponent name="WorkspaceColumnHeader" layout="shrink">
      <div
        className={className}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.55rem",
          height: WORKSPACE_COLUMN_HEADER_HEIGHT,
          minHeight: WORKSPACE_COLUMN_HEADER_HEIGHT,
          padding: `0 ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
          borderBottom: "none",
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.015)), var(--workspace-panel)",
          boxSizing: "border-box",
          boxShadow: "none",
          backdropFilter: "blur(14px) saturate(1.12)",
          userSelect: "none",
          ...style,
        }}
      >
        {mode === "tabs" ? (
          <div
            style={{
              display: "flex",
              flex: "1 1 0%",
              minWidth: 0,
              alignItems: "center",
              justifyContent: "center",
              lineHeight: 1,
            }}
          >
            {children}
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                alignSelf: "stretch",
                minWidth: 0,
                alignItems: "center",
                gap: "0.45rem",
                lineHeight: 1,
                transform: "translateY(-1px)",
                ...titleAreaStyle,
              }}
            >
              {leading != null ? (
                <span
                  style={{
                    display: "inline-flex",
                    height: "100%",
                    flexShrink: 0,
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1,
                    color: "var(--workspace-text-muted)",
                  }}
                  aria-hidden
                >
                  {leading}
                </span>
              ) : null}
              {title != null ? (
                <span
                  style={{
                    display: "inline-flex",
                    height: "100%",
                    alignItems: "center",
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    color: "var(--workspace-text-soft)",
                    fontSize: "0.76rem",
                    fontWeight: 700,
                    letterSpacing: "0.04em",
                    textTransform: "none",
                    lineHeight: 1,
                    ...titleStyle,
                  }}
                  onDoubleClick={
                    onTitleDoubleClick
                      ? (event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onTitleDoubleClick(event);
                        }
                      : splitColumnSide != null && columnSplitControls != null
                        ? onTitleStripDoubleClick
                        : undefined
                  }
                  title={titleStripTitle}
                >
                  {title}
                </span>
              ) : null}
            </div>
            {children != null || actions != null ? (
              <div
                style={{
                  display: "inline-flex",
                  alignSelf: "stretch",
                  minWidth: 0,
                  flexShrink: 0,
                  alignItems: "center",
                  gap: "0.4rem",
                  lineHeight: 1,
                  transform: "translateY(-1px)",
                }}
              >
                {children}
                {actions}
              </div>
            ) : null}
          </>
        )}
      </div>
    </DevComponent>
  );
}

/** Fixed-height column header mode for centered tab button groups. */
export function WorkspaceColumnTabHeader({
  children,
  className,
  style,
}: WorkspaceColumnTabHeaderProps) {
  return (
    <WorkspaceColumnHeader title="" mode="tabs" className={className} style={style}>
      {children}
    </WorkspaceColumnHeader>
  );
}

/** Outer chrome for a single document column (dock tile or modal body). */
export function DocumentView({
  isActive,
  onMouseDownCapture,
  children,
  style,
}: {
  isActive: boolean;
  onMouseDownCapture?: () => void;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <DevComponent name="DocumentView">
      <WorkspaceColumnView
        grow
        padding="none"
        scroll="hidden"
        style={{
          background: isActive ? "var(--workspace-panel)" : "var(--workspace-panel-soft)",
          boxShadow: isActive ? "var(--workspace-shadow)" : "none",
          ...style,
        }}
        onMouseDownCapture={onMouseDownCapture}
      >
        {children}
      </WorkspaceColumnView>
    </DevComponent>
  );
}

/** Vertical stack inside `DocumentView`: title row, optional context row, and main content. */
export function ContentView({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Title / drag handle / close row. */
export function ContentHeader({
  active = true,
  children,
  style,
  ...rest
}: {
  active?: boolean;
  children: ReactNode;
  style?: CSSProperties;
} & Omit<HTMLAttributes<HTMLDivElement>, "style" | "children">) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.55rem",
        padding: `0.55rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
        borderBottom: "1px solid var(--workspace-border)",
        background: active ? "var(--workspace-panel)" : "var(--workspace-panel-soft)",
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

/** Row of extra document metadata (forms, links, chips). */
export function ContentContext({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.45rem",
        flexWrap: "wrap",
        padding: `0.42rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
        borderBottom: "1px solid var(--workspace-border)",
        background: "var(--workspace-panel-soft)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export type WorkspaceColumnContextRowsProps = {
  children: ReactNode;
  defaultExpanded?: boolean;
  toggleLabel?: string;
};

/** Collapsible host for one or more context rows directly beneath a column header. */
export function WorkspaceColumnContextRows({
  children,
  defaultExpanded = false,
  toggleLabel = "Column context",
}: WorkspaceColumnContextRowsProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const rowsId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) {
      return;
    }

    function collapseOnOutsidePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && rootRef.current?.contains(target)) {
        return;
      }
      setExpanded(false);
    }

    document.addEventListener("pointerdown", collapseOnOutsidePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", collapseOnOutsidePointerDown, true);
    };
  }, [expanded]);

  return (
    <DevComponent name="WorkspaceColumnContextRows" layout="shrink">
      <div
        ref={rootRef}
        style={{
          position: "relative",
          height: expanded ? undefined : 0,
          minHeight: expanded ? undefined : 0,
          flexShrink: 0,
          boxSizing: "border-box",
        }}
      >
        {!expanded ? (
          <button
            type="button"
            aria-expanded={false}
            aria-controls={rowsId}
            aria-label={`Show ${toggleLabel}`}
            title={`Show ${toggleLabel}`}
            onClick={() => setExpanded(true)}
            style={{
              position: "absolute",
              top: "0.08rem",
              left: 0,
              right: 0,
              zIndex: 10,
              display: "flex",
              height: "1.25rem",
              width: "100%",
              alignItems: "center",
              justifyContent: "center",
              border: 0,
              padding: 0,
              background: "transparent",
              color: "var(--workspace-text-muted)",
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            <FiChevronDown aria-hidden size={14} />
          </button>
        ) : null}
        {expanded ? (
          <div id={rowsId}>
            {children}
          </div>
        ) : (
          <div id={rowsId} hidden>
            {children}
          </div>
        )}
      </div>
    </DevComponent>
  );
}

const CONTENT_CONTEXT_ITEM_ACCENT: Record<"default" | "cyan" | "green", CSSProperties> = {
  default: { color: "var(--workspace-text-soft)" },
  cyan: { color: "color-mix(in srgb, var(--workspace-accent-cyan) 68%, var(--workspace-text-soft) 32%)" },
  green: { color: "color-mix(in srgb, var(--workspace-accent-green) 68%, var(--workspace-text-soft) 32%)" },
};

/** Pill / chip in the context row (and similar compact metadata). */
export function ContentContextItem({
  children,
  accent = "default",
  brand,
  style,
}: {
  children: ReactNode;
  accent?: "default" | "cyan" | "green";
  /** Kitchen-sink brand chip token — uses compact sizing for list-row status tokens. */
  brand?: CenterBrandChipCssVar;
  style?: CSSProperties;
}) {
  if (brand) {
    return <span style={{ ...centerBrandChipStyleCompact(brand), ...style }}>{children}</span>;
  }

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.28rem",
        minHeight: "1.55rem",
        padding: "0.16rem 0.48rem",
        border: "1px solid color-mix(in srgb, var(--workspace-border) 88%, rgba(255,255,255,0.08))",
        borderRadius: "0.45rem",
        background: "color-mix(in srgb, var(--workspace-panel-quiet) 94%, rgba(255,255,255,0.02))",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
        fontSize: "0.76rem",
        lineHeight: 1.25,
        whiteSpace: "nowrap",
        ...CONTENT_CONTEXT_ITEM_ACCENT[accent],
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** Scroll owner for the document body (editor, form surface, etc.). */
export function ContentInnerContent({
  children,
  style,
  ...rest
}: {
  children: ReactNode;
  style?: CSSProperties;
} & Pick<HTMLAttributes<HTMLDivElement>, "onFocusCapture" | "onBlurCapture">) {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
        padding: "0 0 0.45rem",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

const LIST_RESET: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  boxSizing: "border-box",
};
const WORKSPACE_LIST_SELECTED_BACKGROUND = "rgba(255, 255, 255, 0.045)";

const DEFAULT_WORKSPACE_LIST_SELECTION_SOURCE = "workspace.list-view";

export type WorkspaceListItemSelection = WorkspaceEntityReference & {
  key?: string;
  label?: string;
  path?: string;
  text?: string;
  meta?: Record<string, unknown>;
};

type WorkspaceListSelectionContextValue = {
  source: string;
  listRef: RefObject<HTMLUListElement>;
  anchorKey: string | null;
  setAnchorKey: (key: string | null) => void;
  registerItem: (item: WorkspaceSelectionItem) => () => void;
  itemForKey: (key: string) => WorkspaceSelectionItem | null;
  orderedKeys: () => string[];
  rangeItems: (targetKey: string, anchorKey?: string | null) => WorkspaceSelectionItem[];
  replaceSelectionForIntent: (
    targetKey: string,
    intent: WorkspaceListSelectionPointerIntent,
  ) => void;
};

const WorkspaceListSelectionContext = createContext<WorkspaceListSelectionContextValue | null>(null);

type WorkspaceListSelectionPointerIntent = {
  key: string;
  hasModifier: boolean;
  isRangeClick: boolean;
  isAdditiveClick: boolean;
};

function workspaceListSelectionPointerIntent(
  key: string,
  event: WorkspaceSelectionModifierEvent,
): WorkspaceListSelectionPointerIntent {
  const intent = workspaceSelectionModifierIntent(event);
  return {
    key,
    hasModifier: intent.hasModifier,
    isRangeClick: intent.isRangeClick,
    isAdditiveClick: intent.isAdditiveClick,
  };
}

function shouldIgnoreListSelection(target: EventTarget | null) {
  if (!(target instanceof Element)) {
    return false;
  }
  const ignoreMode = target.closest("[data-selection-ignore]")?.getAttribute("data-selection-ignore");
  return ignoreMode === "true";
}

function buildListSelectionItem(
  source: string,
  selection: WorkspaceListItemSelection,
): WorkspaceSelectionItem {
  const item = buildWorkspaceEntitySelectionItem({
    entity: selection,
    label: selection.label,
    path: selection.path,
    text: selection.text,
    source,
  });
  return {
    ...item,
    key: selection.key?.trim() || item.key,
    meta: selection.meta ?? item.meta,
  };
}

function useWorkspaceListSelectionController(source: string): WorkspaceListSelectionContextValue {
  const assistant = useOptionalWorkspaceAssistantContext();
  const listRef = useRef<HTMLUListElement>(null);
  const itemsByKeyRef = useRef(new Map<string, WorkspaceSelectionItem>());
  const [anchorKey, setAnchorKey] = useState<string | null>(null);

  const registerItem = useCallback((item: WorkspaceSelectionItem) => {
    itemsByKeyRef.current.set(item.key, item);
    return () => {
      itemsByKeyRef.current.delete(item.key);
    };
  }, []);

  const itemForKey = useCallback((key: string) => {
    return itemsByKeyRef.current.get(key) ?? null;
  }, []);

  const orderedKeys = useCallback(() => {
    return Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-workspace-list-selection-key]") ?? [],
    )
      .map((element) => element.dataset.workspaceListSelectionKey?.trim() ?? "")
      .filter(Boolean);
  }, []);

  const rangeItems = useCallback(
    (targetKey: string, explicitAnchorKey?: string | null) => {
      const keys = orderedKeys();
      const candidateAnchorKey = explicitAnchorKey ?? anchorKey;
      const resolvedAnchorKey = candidateAnchorKey && keys.includes(candidateAnchorKey) ? candidateAnchorKey : targetKey;
      const anchorIndex = keys.indexOf(resolvedAnchorKey);
      const targetIndex = keys.indexOf(targetKey);
      if (anchorIndex < 0 || targetIndex < 0) {
        const targetItem = itemsByKeyRef.current.get(targetKey);
        return targetItem ? [targetItem] : [];
      }
      const start = Math.min(anchorIndex, targetIndex);
      const end = Math.max(anchorIndex, targetIndex);
      return keys
        .slice(start, end + 1)
        .map((key) => itemsByKeyRef.current.get(key))
        .filter((item): item is WorkspaceSelectionItem => item != null);
    },
    [anchorKey, orderedKeys],
  );

  const replaceSelectionForIntent = useCallback(
    (targetKey: string, intent: WorkspaceListSelectionPointerIntent) => {
      const selectionItem = itemsByKeyRef.current.get(targetKey);
      if (!selectionItem) {
        workspaceSelectionDebugLog("list-replace-missing-item", {
          source,
          targetKey,
          intent,
        });
        return;
      }

      if (!assistant) {
        workspaceSelectionDebugLog("list-replace-no-assistant", {
          source,
          targetKey,
          intent,
        });
        setAnchorKey(selectionItem.key);
        return;
      }

      const sourceItems = assistant.selectedEntities.filter((item) => item.source === source);
      const sourceItemsByKey = new Map(sourceItems.map((item) => [item.key, item]));

      if (!intent.hasModifier) {
        setAnchorKey(selectionItem.key);
        workspaceSelectionDebugLog("list-replace-single", {
          source,
          targetKey,
          intent,
          previousSourceCount: sourceItems.length,
          previousGlobalCount: assistant.selectedEntities.length,
          nextSourceCount: 1,
        });
        assistant.clearSelection();
        assistant.replaceSelectionSource(source, [selectionItem]);
        return;
      }

      const nextItemsByKey = intent.isRangeClick && !intent.isAdditiveClick
        ? new Map<string, WorkspaceSelectionItem>()
        : sourceItemsByKey;

      if (intent.isRangeClick) {
        const rangeAnchorKey = resolveWorkspaceListRangeAnchorKey({
          orderedKeys: orderedKeys(),
          currentAnchorKey: anchorKey,
          targetKey: selectionItem.key,
          selectedSourceItems: sourceItems,
        });
        for (const item of rangeItems(selectionItem.key, rangeAnchorKey)) {
          nextItemsByKey.set(item.key, item);
        }
      } else if (nextItemsByKey.has(selectionItem.key)) {
        nextItemsByKey.delete(selectionItem.key);
      } else {
        nextItemsByKey.set(selectionItem.key, selectionItem);
      }

      setAnchorKey(selectionItem.key);
      workspaceSelectionDebugLog("list-replace-modifier", {
        source,
        targetKey,
        intent,
        previousSourceCount: sourceItems.length,
        previousGlobalCount: assistant.selectedEntities.length,
        nextSourceCount: nextItemsByKey.size,
        nextKeys: Array.from(nextItemsByKey.keys()),
      });
      assistant.replaceSelectionSource(source, Array.from(nextItemsByKey.values()));
    },
    [anchorKey, assistant, orderedKeys, rangeItems, source],
  );

  return useMemo(
    () => ({
      source,
      listRef,
      anchorKey,
      setAnchorKey,
      registerItem,
      itemForKey,
      orderedKeys,
      rangeItems,
      replaceSelectionForIntent,
    }),
    [
      anchorKey,
      itemForKey,
      orderedKeys,
      rangeItems,
      registerItem,
      replaceSelectionForIntent,
      source,
    ],
  );
}

function resolveWorkspaceListRangeAnchorKey(input: {
  orderedKeys: string[];
  currentAnchorKey: string | null;
  targetKey: string;
  selectedSourceItems: WorkspaceSelectionItem[];
}) {
  if (input.currentAnchorKey && input.orderedKeys.includes(input.currentAnchorKey)) {
    return input.currentAnchorKey;
  }

  for (let index = input.selectedSourceItems.length - 1; index >= 0; index -= 1) {
    const key = input.selectedSourceItems[index]?.key;
    if (key && key !== input.targetKey && input.orderedKeys.includes(key)) {
      return key;
    }
  }

  return input.targetKey;
}

/** Negative margin pattern for full-bleed lists inside padded split panels. */
export function workspaceListEdgeToEdgeMarginStyle(panelPadding: string): CSSProperties {
  if (panelPadding === "0" || panelPadding === "0px") {
    return {};
  }
  return {
    width: `calc(100% + (${panelPadding} * 2))`,
    marginInline: `calc(${panelPadding} * -1)`,
  };
}

export function workspaceListViewUlStyle(
  edgeToEdgeFromPanelPadding?: string,
): CSSProperties {
  if (edgeToEdgeFromPanelPadding == null) {
    return LIST_RESET;
  }
  return {
    ...LIST_RESET,
    ...workspaceListEdgeToEdgeMarginStyle(edgeToEdgeFromPanelPadding),
  };
}

export function WorkspaceListView({
  children,
  edgeToEdgeFromPanelPadding,
  selectionSource = DEFAULT_WORKSPACE_LIST_SELECTION_SOURCE,
}: {
  children: ReactNode;
  /** When set, list spans flush to split gutters (panel padding must match the split). */
  edgeToEdgeFromPanelPadding?: string;
  /** Source key used when list items write entity-backed multi-selection. */
  selectionSource?: string;
}) {
  const selectionController = useWorkspaceListSelectionController(selectionSource);
  const nativeHandledSelectionKeyRef = useRef<string | null>(null);
  const nativeHandledClearTimerRef = useRef<number | null>(null);

  const markNativeSelectionHandled = useCallback((key: string) => {
    nativeHandledSelectionKeyRef.current = key;
    if (nativeHandledClearTimerRef.current != null) {
      window.clearTimeout(nativeHandledClearTimerRef.current);
    }
    nativeHandledClearTimerRef.current = window.setTimeout(() => {
      nativeHandledClearTimerRef.current = null;
      if (nativeHandledSelectionKeyRef.current === key) {
        nativeHandledSelectionKeyRef.current = null;
      }
    }, 1500);
  }, []);

  useEffect(() => {
    return () => {
      if (nativeHandledClearTimerRef.current != null) {
        window.clearTimeout(nativeHandledClearTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const listElement = selectionController.listRef.current;
    if (!listElement) {
      return;
    }
    const activeListElement = listElement;

    function stopNativeSelectionEvent(event: globalThis.MouseEvent | globalThis.PointerEvent) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }

    function listSelectionKeyFromEvent(event: globalThis.MouseEvent | globalThis.PointerEvent) {
      if (shouldIgnoreListSelection(event.target)) {
        return null;
      }
      const target = event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-workspace-list-selection-key]")
        : null;
      if (!target || !activeListElement.contains(target)) {
        return null;
      }
      const key = target.dataset.workspaceListSelectionKey?.trim();
      if (!key || !selectionController.itemForKey(key)) {
        workspaceSelectionDebugLog("list-event-no-registered-key", {
          source: selectionSource,
          event: workspaceModifierDebugSnapshot(event),
          key,
          targetTagName: target.tagName,
        });
        return null;
      }
      return key;
    }

    function onNativePointerDownCapture(event: globalThis.PointerEvent) {
      if (event.button !== 0) {
        return;
      }
      const key = listSelectionKeyFromEvent(event);
      if (!key) {
        return;
      }
      const intent = workspaceListSelectionPointerIntent(key, event);
      workspaceSelectionDebugLog("list-pointerdown", {
        source: selectionSource,
        key,
        intent,
        event: workspaceModifierDebugSnapshot(event),
      });
      selectionController.replaceSelectionForIntent(key, intent);
      if (!intent.hasModifier) {
        return;
      }

      markNativeSelectionHandled(key);
      stopNativeSelectionEvent(event);
    }

    function onNativeMouseOrClickCapture(event: globalThis.MouseEvent) {
      if (event.button !== 0) {
        return;
      }
      const key = listSelectionKeyFromEvent(event);
      if (!key) {
        return;
      }
      if (nativeHandledSelectionKeyRef.current === key) {
        workspaceSelectionDebugLog("list-mouse-click-suppressed-after-pointer", {
          source: selectionSource,
          key,
          event: workspaceModifierDebugSnapshot(event),
        });
        stopNativeSelectionEvent(event);
        return;
      }

      const intent = workspaceListSelectionPointerIntent(key, event);
      workspaceSelectionDebugLog("list-mouse-or-click", {
        source: selectionSource,
        key,
        intent,
        event: workspaceModifierDebugSnapshot(event),
      });
      if (!intent.hasModifier) {
        return;
      }
      markNativeSelectionHandled(key);
      selectionController.replaceSelectionForIntent(key, intent);
      stopNativeSelectionEvent(event);
    }

    activeListElement.addEventListener("pointerdown", onNativePointerDownCapture, true);
    activeListElement.addEventListener("mousedown", onNativeMouseOrClickCapture, true);
    activeListElement.addEventListener("click", onNativeMouseOrClickCapture, true);
    return () => {
      activeListElement.removeEventListener("pointerdown", onNativePointerDownCapture, true);
      activeListElement.removeEventListener("mousedown", onNativeMouseOrClickCapture, true);
      activeListElement.removeEventListener("click", onNativeMouseOrClickCapture, true);
    };
  }, [markNativeSelectionHandled, selectionController]);

  return (
    <DevComponent name="WorkspaceListView">
      <style>
        {`
          .workspace-list-row-title {
            font-weight: 380;
          }
          .workspace-list-selection-item[data-workspace-list-selected="true"] .workspace-list-row-title {
            font-weight: 530;
          }
          .workspace-list-selection-item {
            position: relative;
            border-radius: 0;
          }
          .workspace-list-selection-item[data-workspace-list-selected="true"]::after {
            content: "";
            position: absolute;
            inset: 0;
            border-radius: inherit;
            background: ${WORKSPACE_LIST_SELECTED_BACKGROUND};
            pointer-events: none;
            z-index: 2;
          }
          .workspace-list-selection-item > * {
            position: relative;
            z-index: 1;
          }
        `}
      </style>
      <ul
        ref={selectionController.listRef}
        style={{
          ...workspaceListViewUlStyle(edgeToEdgeFromPanelPadding),
          minWidth: 0,
          overflowX: "hidden",
          // Edge-bleed rows widen the <ul> via width + negative margin; do not also max-width
          // clamp there (see `workspaceListViewUlStyle`).
          ...(edgeToEdgeFromPanelPadding == null ||
          edgeToEdgeFromPanelPadding === "0" ||
          edgeToEdgeFromPanelPadding === "0px"
            ? { maxWidth: "100%" }
            : {}),
        }}
      >
        <WorkspaceListSelectionContext.Provider value={selectionController}>
          {children}
        </WorkspaceListSelectionContext.Provider>
      </ul>
    </DevComponent>
  );
}

export function WorkspaceListItem({
  children,
  selectionEntity,
  selected = false,
}: {
  children: ReactNode;
  selectionEntity?: WorkspaceListItemSelection | null;
  selected?: boolean;
}) {
  const assistant = useOptionalWorkspaceAssistantContext();
  const selectionContext = useContext(WorkspaceListSelectionContext);
  const selectionItem = useMemo(() => {
    if (!selectionEntity || !selectionContext) {
      return null;
    }
    return buildListSelectionItem(selectionContext.source, selectionEntity);
  }, [selectionContext, selectionEntity]);
  const isSelectionEntitySelected = selectionItem
    ? assistant?.selectedEntities.some(
        (item) => item.source === selectionContext?.source && item.key === selectionItem.key,
      ) ?? false
    : false;
  const isSelected = selected || isSelectionEntitySelected;

  useEffect(() => {
    if (!selectionContext || !selectionItem) {
      return;
    }
    return selectionContext.registerItem(selectionItem);
  }, [selectionContext, selectionItem]);

  const onDragStartCapture = useCallback(
    (event: DragEvent<HTMLLIElement>) => {
      if (!selectionItem || !selectionContext) {
        return;
      }
      writeWorkspaceEntityDragData(event.dataTransfer, {
        entity: selectionItem,
        label: selectionItem.label,
        path: selectionItem.path,
        text: selectionItem.text,
        source: selectionContext.source,
      });
      event.dataTransfer.effectAllowed = "copyMove";
    },
    [selectionContext, selectionItem],
  );
  const onDragEndCapture = useCallback(() => {
    clearWorkspaceEntityDragData();
  }, []);

  return (
    <li
      className="workspace-list-selection-item"
      draggable={selectionItem != null}
      data-selected={selectionItem ? isSelected : undefined}
      data-workspace-list-selected={selectionItem ? String(isSelected) : undefined}
      data-workspace-list-selection-key={selectionItem?.key}
      onDragStartCapture={onDragStartCapture}
      onDragEndCapture={onDragEndCapture}
      style={{
        minWidth: 0,
        contentVisibility: "auto",
        containIntrinsicSize: "0 3rem",
      }}
    >
      {children}
    </li>
  );
}

function WorkspaceListSectionHeaderActions({
  actions,
  visible,
}: {
  actions: ReactNode;
  visible: boolean;
}) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.25rem",
        flexShrink: 0,
        minWidth: 0,
        paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
        transition: "opacity 120ms ease-out",
      }}
    >
      {actions}
    </div>
  );
}

export type WorkspaceListTokenProps = {
  children: ReactNode;
  title?: string;
};

export function WorkspaceListToken({
  children,
  title,
}: WorkspaceListTokenProps) {
  return (
    <span
      title={title}
      style={{
        color: "var(--workspace-text-subtle)",
        display: "inline-flex",
        alignItems: "center",
        alignSelf: "center",
        flex: "0 1 auto",
        minWidth: 0,
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        fontSize: "0.72rem",
        fontWeight: 500,
        lineHeight: 1.35,
        textAlign: "end",
      }}
    >
      {children}
    </span>
  );
}

export type ListItemCtxChipProps = {
  icon: ReactNode;
  count: number;
  label: string;
  title?: string;
};

export function ListItemCtxChip({ icon, count, label, title }: ListItemCtxChipProps) {
  if (count < 1) {
    return null;
  }
  const resolvedTitle = title ?? `${count} ${label}${count === 1 ? "" : "s"}`;
  return (
    <span
      title={resolvedTitle}
      aria-label={resolvedTitle}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.24rem",
        minWidth: 0,
        maxWidth: "100%",
        padding: "0.12rem 0.38rem",
        border: "1px solid color-mix(in srgb, var(--workspace-border) 88%, rgba(255,255,255,0.08))",
        borderRadius: "0.42rem",
        background: "color-mix(in srgb, var(--workspace-panel-soft) 94%, rgba(255,255,255,0.02))",
        color: "var(--workspace-text-muted)",
        fontSize: "0.72rem",
        fontWeight: 600,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      <span aria-hidden style={{ display: "inline-flex", flexShrink: 0, lineHeight: 1, opacity: 0.75 }}>
        {icon}
      </span>
      <span>{count}</span>
    </span>
  );
}

export type WorkspaceListRowProps = {
  title: ReactNode;
  titleText?: string;
  token?: ReactNode;
  tokenTitle?: string;
  accessory?: ReactNode;
  titleWeight?: CSSProperties["fontWeight"];
};

export function WorkspaceListRow({
  title,
  titleText,
  token,
  tokenTitle,
  accessory,
  titleWeight = 380,
}: WorkspaceListRowProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.8rem",
        minWidth: 0,
        maxWidth: "100%",
        width: "100%",
        textAlign: "left",
      }}
    >
      <span
        className="workspace-list-row-title"
        title={titleText}
        style={{
          display: "inline-flex",
          alignItems: "center",
          flex: "1 1 0%",
          minWidth: 0,
          maxWidth: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: "inherit",
          fontSize: "0.89rem",
          lineHeight: 1.4,
          ...(titleWeight !== 380 ? { fontWeight: titleWeight } : {}),
        }}
      >
        {title}
      </span>
      {accessory != null ? (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            alignSelf: "center",
            flexShrink: 0,
            minWidth: 0,
            lineHeight: 0,
          }}
        >
          {accessory}
        </span>
      ) : null}
      {token != null ? <WorkspaceListToken title={tokenTitle}>{token}</WorkspaceListToken> : null}
    </div>
  );
}

export function WorkspaceListEmptyState({
  title,
  children,
}: {
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        ...WORKSPACE_COLUMN_BODY_INSET_STYLE,
        display: "grid",
        gap: "0.35rem",
        color: "var(--workspace-text-muted)",
        fontSize: "0.82rem",
        lineHeight: 1.45,
      }}
    >
      {title != null ? (
        <strong style={{ color: "var(--workspace-text-soft)", fontSize: "0.78rem" }}>
          {title}
        </strong>
      ) : null}
      {children}
    </div>
  );
}

/** Centered empty placeholder for split/detail column bodies (icon above message). */
export type WorkspaceColumnEmptyStateDensity = "default" | "compact" | "inspector";

const WORKSPACE_COLUMN_EMPTY_STATE_DENSITY: Record<
  WorkspaceColumnEmptyStateDensity,
  {
    padding: string;
    gap: string;
    fontSize: string;
    iconBoxSize: string;
    iconBorderRadius: string;
  }
> = {
  default: {
    padding: `1.25rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
    gap: "0.65rem",
    fontSize: "0.78rem",
    iconBoxSize: "2.75rem",
    iconBorderRadius: "0.5rem",
  },
  compact: {
    padding: "0.85rem 0.5rem",
    gap: "0.5rem",
    fontSize: "0.74rem",
    iconBoxSize: "2.25rem",
    iconBorderRadius: "0.45rem",
  },
  inspector: {
    padding: "0.45rem 0.35rem",
    gap: "0.32rem",
    fontSize: "0.68rem",
    iconBoxSize: "1.85rem",
    iconBorderRadius: "0.4rem",
  },
};

export function WorkspaceColumnEmptyState({
  icon,
  title,
  children,
  className,
  style,
  density = "default",
}: {
  icon?: ReactNode;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  density?: WorkspaceColumnEmptyStateDensity;
}) {
  const densityStyle = WORKSPACE_COLUMN_EMPTY_STATE_DENSITY[density];
  return (
    <div
      className={className}
      style={{
        flex: density === "default" ? "1 1 0%" : "0 0 auto",
        minHeight: density === "default" ? "100%" : 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: densityStyle.padding,
        textAlign: "center",
        boxSizing: "border-box",
        ...style,
      }}
    >
      <div
        style={{
          display: "grid",
          gap: densityStyle.gap,
          justifyItems: "center",
          maxWidth: density === "inspector" ? "14rem" : "18rem",
          color: "var(--workspace-text-muted)",
          fontSize: densityStyle.fontSize,
          lineHeight: 1.45,
        }}
      >
        {icon != null ? (
          <div
            aria-hidden
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: densityStyle.iconBoxSize,
              height: densityStyle.iconBoxSize,
              borderRadius: densityStyle.iconBorderRadius,
              border: "1px solid var(--workspace-border)",
              background: "var(--workspace-surface-soft)",
              color: "var(--workspace-text-muted)",
            }}
          >
            {icon}
          </div>
        ) : null}
        {title != null ? (
          <strong style={{ color: "var(--workspace-text-soft)", fontSize: density === "inspector" ? "0.72rem" : "0.82rem" }}>
            {title}
          </strong>
        ) : null}
        {children}
      </div>
    </div>
  );
}

function WorkspaceCenteredSpinner({ label = "Loading" }: { label?: ReactNode }) {
  return (
    <div
      aria-live="polite"
      aria-busy="true"
      aria-label={typeof label === "string" ? label : "Loading"}
      style={{
        flex: "1 1 0%",
        minHeight: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        width="22"
        height="22"
        style={{ color: "var(--workspace-accent-cyan)", opacity: 0.86 }}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="2.4"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.4"
        >
          <animateTransform
            attributeName="transform"
            dur="0.9s"
            from="0 12 12"
            repeatCount="indefinite"
            to="360 12 12"
            type="rotate"
          />
        </path>
      </svg>
    </div>
  );
}

export function WorkspaceListLoadingState({ label = "Loading" }: { label?: ReactNode }) {
  return (
    <WorkspaceListEmptyState>
      <WorkspaceCenteredSpinner label={label} />
    </WorkspaceListEmptyState>
  );
}

export function WorkspaceListDetailLoadingState({
  storageKey,
  label = "Loading",
  listTitle,
  detailTitle,
  initialSizes,
  minWidths,
}: {
  storageKey?: string;
  label?: ReactNode;
  listTitle?: ReactNode;
  detailTitle?: ReactNode;
  initialSizes?: number[];
  minWidths?: number[];
}) {
  const leftHeader = listTitle != null ? <WorkspaceColumnHeader title={listTitle} splitColumnSide="left" /> : null;
  const rightHeader = detailTitle != null ? <WorkspaceColumnHeader title={detailTitle} splitColumnSide="right" /> : null;
  return (
    <DevComponent name="WorkspaceListDetailLoadingState">
      <WorkspaceMasterDetailSplit
        storageKey={storageKey}
        initialSizes={initialSizes}
        minWidths={minWidths}
        leftPanelOverflow="hidden"
        leftPanel={
          <WorkspaceColumnView grow padding="none" scroll="hidden">
            {leftHeader}
            <WorkspaceCenteredSpinner label={label} />
          </WorkspaceColumnView>
        }
        rightPanel={
          <WorkspaceColumnView grow padding="none" scroll="hidden">
            {rightHeader}
            <WorkspaceCenteredSpinner label={label} />
          </WorkspaceColumnView>
        }
        rightEmpty={null}
      />
    </DevComponent>
  );
}

export function WorkspaceListErrorState({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (typeof children === "string") {
      showWorkspaceErrorToast(children, "workspace.list");
    }
  }, [children]);
  return null;
}

export const WORKSPACE_LIST_ITEM_SECONDARY_STYLE: CSSProperties = {
  color: "var(--workspace-text-subtle)",
  fontSize: "0.78rem",
};

/** Label cell shared by `WorkspaceListSectionHeader` and {@link WorkspaceListSectionHeaderBlock}. */
const workspaceListSectionLabelCellStyle: CSSProperties = {
  paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
  paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
  paddingTop: "0.4rem",
  paddingBottom: "0.35rem",
  fontSize: "0.72rem",
  fontWeight: 650,
  letterSpacing: "0.04em",
  textTransform: "none",
  color: "var(--workspace-text-subtle)",
};

const workspaceListSectionOuterStyle = (first: boolean | undefined): CSSProperties => ({
  marginTop: first ? 0 : "1.35rem",
  minWidth: 0,
});

/**
 * List column chrome matching {@link WorkspaceListSectionHeader} for slots above the list `<ul>`
 * (e.g. `WorkspaceListDetailView` `listHeader`).
 */
export function WorkspaceListSectionHeaderBlock({
  label,
  description,
  first,
  actions,
}: {
  label: string;
  description?: string;
  actions?: ReactNode;
  /** First section in the list — skips top spacing. */
  first?: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <div
      style={workspaceListSectionOuterStyle(first)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        role="presentation"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          minWidth: 0,
        }}
      >
        <div style={workspaceListSectionLabelCellStyle}>{label}</div>
        {actions ? <WorkspaceListSectionHeaderActions actions={actions} visible={isHovered} /> : null}
      </div>
      {description ? (
        <div
          style={{
            paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
            paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
            paddingBottom: "0.4rem",
            color: "var(--workspace-text-muted)",
            fontSize: "0.78rem",
            lineHeight: 1.4,
          }}
        >
          {description}
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceListSectionHeader({
  label,
  first,
  actions,
}: {
  label: string;
  actions?: ReactNode;
  /** First section in the list — skips top spacing. */
  first?: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <li
      style={workspaceListSectionOuterStyle(first)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        role="presentation"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
          minWidth: 0,
        }}
      >
        <div style={workspaceListSectionLabelCellStyle}>{label}</div>
        {actions ? <WorkspaceListSectionHeaderActions actions={actions} visible={isHovered} /> : null}
      </div>
    </li>
  );
}

const workspaceListAttachmentThumbFrameStyle: CSSProperties = {
  boxSizing: "border-box",
  flex: "1 1 4.5rem",
  minWidth: "3.25rem",
  maxWidth: "100%",
  /** Keep previews legible while still allowing rows to grow for taller adaptive widgets. */
  minHeight: "3rem",
  overflow: "hidden",
  borderRadius: "0.35rem",
  border: "1px solid var(--workspace-border)",
  background: "rgba(15, 23, 42, 0.5)",
  pointerEvents: "none",
  padding: "3px",
};

function WorkspaceListAttachmentThumb({ slot }: { slot: WorkspaceListAttachmentSlot }) {
  if (typeof slot === "string") {
    return (
      <div style={workspaceListAttachmentThumbFrameStyle}>
        <img
          src={slot}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }
  return (
    <div style={workspaceListAttachmentThumbFrameStyle}>
      <div
        style={{
          width: "100%",
          minWidth: 0,
          display: "grid",
        }}
      >
        {slot}
      </div>
    </div>
  );
}

/**
 * List row body for {@link WorkspaceListDetailView}: primary + trailing on one line, optional
 * attachment strip below (image URL(s) and/or React previews).
 */
export function WorkspaceListRowWithAttachments({
  primary,
  trailing,
  attachments,
}: {
  primary: ReactNode;
  trailing: ReactNode;
  attachments?: WorkspaceListAttachmentSlot | readonly WorkspaceListAttachmentSlot[];
}) {
  const slots =
    attachments == null ? [] : Array.isArray(attachments) ? [...attachments] : [attachments];
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.35rem",
        minWidth: 0,
        maxWidth: "100%",
        width: "100%",
        textAlign: "left",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.65rem",
          minWidth: 0,
          maxWidth: "100%",
          width: "100%",
        }}
      >
        <div style={{ flex: "1 1 0%", minWidth: 0, overflow: "hidden" }}>{primary}</div>
        <div
          style={{
            ...WORKSPACE_LIST_ITEM_SECONDARY_STYLE,
            flex: "0 1 auto",
            minWidth: 0,
            maxWidth: "100%",
            overflow: "hidden",
            textAlign: "end",
          }}
        >
          {trailing}
        </div>
      </div>
      {slots.length > 0 ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.35rem",
            alignItems: "stretch",
          }}
        >
          {slots.map((slot, index) => (
            <WorkspaceListAttachmentThumb key={index} slot={slot} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function cx(...classNames: Array<string | false | null | undefined>) {
  return classNames.filter(Boolean).join(" ");
}

/** Uppercase micro-label for inspector blocks (see `docs/public/center/workspace-ui-layout.mdx`). */
export function WorkspaceInspectorLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "text-[0.65rem] font-medium text-[var(--workspace-text-muted)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** One bordered section in an inspector stack. */
export function WorkspaceInspectorSection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <DevComponent name="WorkspaceInspectorSection" layout="shrink">
      <section
        className={cx(
          "border-t border-[var(--workspace-border)] pt-3 first:border-t-0 first:pt-0",
          className,
        )}
      >
        {children}
      </section>
    </DevComponent>
  );
}

/** Default spacing between inspector label and body content. */
export function WorkspaceInspectorSectionContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cx("mt-2", className)}>{children}</div>;
}

/**
 * Stacked header + body for the documents route right-hand inspector columns (web search, todos,
 * revisions). Matches inspector shell padding from `docs/public/center/workspace-ui-layout.mdx` (`p-2` on the body).
 */
export type DocumentInspectorColumnSectionProps = {
  title: ReactNode;
  headerEnd?: ReactNode;
  children: ReactNode;
  /** Use `auto` when the body should scroll (e.g. revision list). */
  bodyOverflow?: "auto" | "hidden";
  bodyPadding?: boolean;
  borderBottom?: boolean;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
};

export function DocumentInspectorColumnSection({
  title,
  headerEnd,
  children,
  bodyOverflow = "hidden",
  bodyPadding = true,
  borderBottom = true,
  className,
  headerClassName,
  bodyClassName,
}: DocumentInspectorColumnSectionProps) {
  return (
    <DevComponent name="DocumentInspectorColumnSection" layout="shrink">
      <section
        className={cx(
          "flex min-h-0 min-w-0 flex-col overflow-hidden",
          borderBottom && "border-b border-[var(--workspace-border)] last:border-b-0",
          className,
        )}
      >
        <div
          className={cx(
            "flex shrink-0 items-center justify-between gap-2 border-b border-[var(--workspace-border)] px-[var(--workspace-column-content-x-inset)] py-2.5 text-[0.75rem] font-semibold text-[var(--workspace-text-soft)]",
            headerClassName,
          )}
        >
          <span className="min-w-0">{title}</span>
          {headerEnd != null ? (
            <div className="flex shrink-0 items-center gap-[0.35rem]">{headerEnd}</div>
          ) : null}
        </div>
        <div
          className={cx(
            "flex min-h-0 flex-1 flex-col",
            bodyOverflow === "auto" ? "overflow-x-hidden overflow-y-auto" : "overflow-hidden",
            bodyPadding && "py-[var(--workspace-column-content-y-gap)] px-[var(--workspace-column-content-x-inset)]",
            bodyClassName,
          )}
        >
          {children}
        </div>
      </section>
    </DevComponent>
  );
}

/** Web search + todos column in the documents inspector split; second row grows to fill. */
export function DocumentsInspectorUtilityStack({ children }: { children: ReactNode }) {
  return (
    <DevComponent name="DocumentsInspectorUtilityStack">
      <div
        className="grid h-full min-h-0 w-full flex-1 overflow-hidden"
        style={{ gridTemplateRows: "auto minmax(0, 1fr)" }}
      >
        {children}
      </div>
    </DevComponent>
  );
}

/** Fills the docked inspector panel beside the document editor (embeds, split, revision preview). */
export function DocumentsInspectorDockedChrome({ children }: { children: ReactNode }) {
  return (
    <DevComponent name="DocumentsInspectorDockedChrome">
      <DocumentColumnHost>{children}</DocumentColumnHost>
    </DevComponent>
  );
}

export {
  WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceGridColumn,
  type WorkspaceGridColumnProps,
} from "./WorkspaceGridColumn.js";
export {
  WorkspaceEntityDropPreview,
  type WorkspaceEntityDropPreviewContent,
} from "./WorkspaceEntityDropPreview.js";
export { WorkspaceTimeRangePopover, type WorkspaceTimeRangePopoverProps } from "./WorkspaceTimeRangePopover.js";
export { CenterSelect, type CenterSelectOption, type CenterSelectProps, type CenterSelectSize } from "./CenterSelect.js";
