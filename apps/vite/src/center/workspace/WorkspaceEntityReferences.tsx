import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { ProseMirrorEditor as Editor } from "@center/prosemirror";
import { runAction } from "@center/center/action-client";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { WorkspaceEntityListItemAdapter } from "./WorkspaceEntityListItemAdapter.js";
import { workspaceEntityTypeLabel } from "./workspaceEntityRegistry.js";

export type WorkspaceEntityReferenceKind =
  | "workspace"
  | "user"
  | "document"
  | "file"
  | "asset"
  | "canvas"
  | "chat"
  | "query"
  | "query-result"
  | "widget"
  | "request";

export type WorkspaceEntityReference = {
  id: string;
  entityType: string;
  entityId: string;
  kind: WorkspaceEntityReferenceKind;
  handle: string;
  title: string;
  subtitle?: string;
  path?: string;
  text?: string;
  updatedAt?: string;
  metadata?: Record<string, unknown>;
  prosCons?: {
    pros: string[];
    cons: string[];
  };
};

export type WorkspaceEntityMentionMatch = {
  query: string;
  from: number;
  to: number;
};

const WORKSPACE_ENTITY_MENTION_TOKEN_PATTERN = /(^|\s)@([A-Za-z0-9_.:/-]+)/g;
const WORKSPACE_ENTITY_REFERENCE_MARK_NAME = "workspaceEntityReference";

export const WorkspaceEntityReferenceMark = Mark.create({
  name: WORKSPACE_ENTITY_REFERENCE_MARK_NAME,

  inclusive: false,

  addAttributes() {
    return {
      entityType: { default: null },
      entityId: { default: null },
      kind: { default: null },
      handle: { default: null },
      title: { default: null },
      subtitle: { default: null },
      path: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-center-entity-reference]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-center-entity-reference": "true",
        "data-entity-type": HTMLAttributes.entityType,
        "data-entity-id": HTMLAttributes.entityId,
        "data-entity-kind": HTMLAttributes.kind,
        "data-entity-handle": HTMLAttributes.handle,
        "data-entity-title": HTMLAttributes.title,
        "data-entity-subtitle": HTMLAttributes.subtitle,
        "data-entity-path": HTMLAttributes.path,
        class: "center-workspace-entity-reference",
      }),
      0,
    ];
  },
});

function workspaceEntityMentionDecorationAttrs(handle: string) {
  const label = `@${handle}`;
  return {
    class: "center-workspace-entity-reference center-workspace-entity-reference--token",
    "aria-label": `Entity reference ${label}`,
    "data-center-entity-reference": "true",
    "data-entity-handle": handle,
    "data-entity-title": label,
    "data-entity-subtitle": "Entity reference",
  };
}

export function createWorkspaceEntityReferenceHighlightExtension() {
  return Extension.create({
    name: "centerWorkspaceEntityReferenceHighlight",
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey("centerWorkspaceEntityReferenceHighlight"),
          props: {
            decorations: (state) => {
              const decorations: Decoration[] = [];
              state.doc.descendants((node, pos) => {
                if (!node.isText || !node.text) {
                  return;
                }
                if (node.marks.some((mark) => mark.type.name === WORKSPACE_ENTITY_REFERENCE_MARK_NAME)) {
                  return;
                }
                WORKSPACE_ENTITY_MENTION_TOKEN_PATTERN.lastIndex = 0;
                let match: RegExpExecArray | null;
                while ((match = WORKSPACE_ENTITY_MENTION_TOKEN_PATTERN.exec(node.text))) {
                  const prefixLength = match[1]?.length ?? 0;
                  const handle = match[2] ?? "";
                  if (handle === "") {
                    continue;
                  }
                  const from = pos + match.index + prefixLength;
                  const to = from + handle.length + 1;
                  decorations.push(Decoration.inline(from, to, workspaceEntityMentionDecorationAttrs(handle)));
                }
              });
              return decorations.length === 0 ? DecorationSet.empty : DecorationSet.create(state.doc, decorations);
            },
          },
        }),
      ];
    },
  });
}

const menuStyle: CSSProperties = {
  position: "absolute",
  zIndex: 80,
  minWidth: "19rem",
  maxWidth: "26rem",
  maxHeight: "min(22rem, calc(100vh - 1rem))",
  overflowY: "auto",
  padding: "0.35rem",
  border: "1px solid var(--workspace-border, rgba(148, 163, 184, 0.22))",
  borderRadius: "8px",
  background: "var(--workspace-panel, #0f172a)",
  boxShadow: "0 18px 44px rgba(2, 6, 23, 0.32)",
};

const portalMenuStyle: CSSProperties = {
  ...menuStyle,
  position: "fixed",
  zIndex: 100000,
};

const optionStyle: CSSProperties = {
  width: "100%",
  display: "block",
  height: "4.65rem",
  minWidth: 0,
  padding: "0.12rem",
  border: "1px solid transparent",
  borderRadius: "6px",
  cursor: "pointer",
  outline: "none",
};

const activeOptionStyle: CSSProperties = {
  border: "1px solid rgba(56, 189, 248, 0.42)",
  background: "transparent",
  boxShadow: "0 0 0 1px rgba(56, 189, 248, 0.16)",
};

const referenceTypeLabels: Record<WorkspaceEntityReferenceKind, string> = {
  workspace: "Workspace",
  user: "User",
  document: "Document",
  file: "File",
  asset: "Asset",
  canvas: "Canvas",
  chat: "Chat",
  query: "Query",
  "query-result": "Query result",
  widget: "Widget",
  request: "Request",
};

function subtitleForWorkspaceEntityReference(entity: WorkspaceEntityReference): string {
  const subtitle = entity.subtitle?.trim();
  const typeLabel = referenceTypeLabels[entity.kind] ?? entity.kind;
  return subtitle ? `@${entity.handle} - ${subtitle}` : `@${entity.handle} - ${typeLabel}`;
}

function typeLabelForWorkspaceEntityReference(entity: WorkspaceEntityReference): string {
  return workspaceEntityTypeLabel(entity.entityType) || referenceTypeLabels[entity.kind] || entity.kind;
}

export function WorkspaceEntityReferenceListItem({
  entity,
  selected = false,
}: {
  entity: WorkspaceEntityReference;
  selected?: boolean;
}) {
  return (
    <div style={{ pointerEvents: "none" }}>
      <WorkspaceEntityListItemAdapter
        entity={{
          entityType: entity.entityType,
          entityId: entity.entityId,
        }}
        title={entity.title}
        subtitle={subtitleForWorkspaceEntityReference(entity)}
        text={entity.text}
        path={entity.path}
        typeLabel={typeLabelForWorkspaceEntityReference(entity)}
        selected={selected}
        height="4.4rem"
        subtitleLineClamp={2}
        source="workspace.entity-reference-menu"
      />
    </div>
  );
}

export function normalizeWorkspaceEntityMentionQuery(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

const workspaceEntityReferenceSearchCache = new Map<string, WorkspaceEntityReference[]>();
const workspaceEntityReferenceSearchInflight = new Map<string, Promise<WorkspaceEntityReference[]>>();

export function useWorkspaceEntityReferenceSearch(query: string, enabled: boolean) {
  const normalizedQuery = normalizeWorkspaceEntityMentionQuery(query);
  const [entities, setEntities] = useState<WorkspaceEntityReference[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setEntities([]);
      setLoading(false);
      return;
    }
    const cached = workspaceEntityReferenceSearchCache.get(normalizedQuery);
    if (cached) {
      setEntities(cached);
      setLoading(false);
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      setLoading(true);
      let request = workspaceEntityReferenceSearchInflight.get(normalizedQuery);
      if (!request) {
        request = runAction<
          "center.workspace.entityReferences.search",
          { query: string; limit: number },
          { entities?: WorkspaceEntityReference[] }
        >({
          action: "center.workspace.entityReferences.search",
          opts: { query: normalizedQuery, limit: 12 },
        }).then((result) => (Array.isArray(result.entities) ? result.entities : []));
        workspaceEntityReferenceSearchInflight.set(normalizedQuery, request);
      }
      void request
        .then((result) => {
          if (!cancelled) {
            workspaceEntityReferenceSearchCache.set(normalizedQuery, result);
            setEntities(result);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEntities([]);
          }
        })
        .finally(() => {
          if (workspaceEntityReferenceSearchInflight.get(normalizedQuery) === request) {
            workspaceEntityReferenceSearchInflight.delete(normalizedQuery);
          }
          if (!cancelled) {
            setLoading(false);
          }
        });
    }, cached ? 0 : 70);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [enabled, normalizedQuery]);

  return { entities, loading };
}

export function WorkspaceEntityReferenceMenu({
  query,
  open,
  selectedIndex,
  anchor,
  menuRef,
  onSelect,
  onEntitiesChange,
  onSelectedIndexChange,
}: {
  query: string;
  open: boolean;
  selectedIndex: number;
  anchor: { left: number; top: number; viewportLeft?: number; viewportTop?: number } | null;
  menuRef?: RefObject<HTMLDivElement>;
  onSelect: (entity: WorkspaceEntityReference) => void;
  onEntitiesChange?: (entities: WorkspaceEntityReference[]) => void;
  onSelectedIndexChange?: (index: number) => void;
}) {
  const { entities, loading } = useWorkspaceEntityReferenceSearch(query, open);
  const clampedIndex = Math.min(Math.max(0, selectedIndex), Math.max(entities.length - 1, 0));

  useEffect(() => {
    onEntitiesChange?.(entities);
  }, [entities, onEntitiesChange]);

  useEffect(() => {
    if (clampedIndex !== selectedIndex) {
      onSelectedIndexChange?.(clampedIndex);
    }
  }, [clampedIndex, onSelectedIndexChange, selectedIndex]);

  if (!open || !anchor) {
    return null;
  }

  const menu = (
    <div
      ref={menuRef}
      style={{
        ...(typeof anchor.viewportLeft === "number" && typeof anchor.viewportTop === "number"
          ? portalMenuStyle
          : menuStyle),
        left: anchor.viewportLeft ?? anchor.left,
        top: anchor.viewportTop ?? anchor.top,
      }}
      role="listbox"
      aria-label="Entity references"
    >
      {entities.map((entity, index) => {
        const active = index === clampedIndex;
        return (
          <div
            key={entity.id}
            style={{ ...optionStyle, ...(active ? activeOptionStyle : null) }}
            onMouseEnter={() => onSelectedIndexChange?.(index)}
            onMouseDown={(event) => {
              event.preventDefault();
              onSelect(entity);
            }}
            role="option"
            aria-selected={active}
          >
            <WorkspaceEntityReferenceListItem entity={entity} selected={active} />
          </div>
        );
      })}
      {entities.length === 0 ? (
        <div style={{ padding: "0.45rem 0.5rem", color: "var(--workspace-text-muted)", fontSize: "0.72rem" }}>
          {loading ? "Searching..." : "No matching entities"}
        </div>
      ) : null}
    </div>
  );

  if (
    typeof document !== "undefined" &&
    typeof anchor.viewportLeft === "number" &&
    typeof anchor.viewportTop === "number"
  ) {
    return createPortal(menu, document.body);
  }

  return menu;
}

export function useWorkspaceEntityReferenceMenuState(query: string | null) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);
  return useMemo(() => ({ selectedIndex, setSelectedIndex }), [selectedIndex]);
}

export function useWorkspaceEntityReferenceHighlight() {
  const extension = useMemo(() => createWorkspaceEntityReferenceHighlightExtension(), []);
  const refresh = useCallback((editor: { state: EditorState; view: { dispatch: (tr: EditorState["tr"]) => void } } | null | undefined) => {
    if (!editor) {
      return;
    }
    editor.view.dispatch(
      editor.state.tr.setMeta("centerWorkspaceEntityReferenceHighlight", Date.now()),
    );
  }, []);

  return useMemo(() => ({ extension, refresh }), [extension, refresh]);
}

export function entityReferenceAttrs(entity: WorkspaceEntityReference) {
  return {
    entityType: entity.entityType,
    entityId: entity.entityId,
    kind: entity.kind,
    handle: entity.handle,
    title: entity.title,
    subtitle: entity.subtitle ?? "",
    path: entity.path ?? "",
  };
}

export function workspaceEntityReferenceText(entity: WorkspaceEntityReference): string {
  return `@${entity.handle}`;
}

export function readWorkspaceEntityMentionMatch(editor: Editor): WorkspaceEntityMentionMatch | null {
  const { selection } = editor.state;
  if (!selection.empty) {
    return null;
  }
  const { $from } = selection;
  if (!$from.parent.isTextblock) {
    return null;
  }
  const textBeforeCursor = $from.parent
    .textBetween(0, $from.parentOffset, "\n", "\n")
    .replace(/\u00a0/g, " ");
  const match = /(^|\s)@([a-zA-Z0-9_.:/-]{0,80})$/.exec(textBeforeCursor);
  if (!match) {
    return null;
  }
  const query = match[2] ?? "";
  return {
    query,
    from: $from.pos - query.length - 1,
    to: $from.pos,
  };
}

export function insertWorkspaceEntityReferenceInEditor(input: {
  editor: Editor;
  match: WorkspaceEntityMentionMatch;
  entity: WorkspaceEntityReference;
}): void {
  input.editor
    .chain()
    .focus()
    .insertContentAt(
      { from: input.match.from, to: input.match.to },
      [
        {
          type: "text",
          text: workspaceEntityReferenceText(input.entity),
          marks: [{ type: WORKSPACE_ENTITY_REFERENCE_MARK_NAME, attrs: entityReferenceAttrs(input.entity) }],
        },
        { type: "text", text: " " },
      ],
    )
    .run();
}

export function useWorkspaceEntityReferenceStyles() {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const id = "center-workspace-entity-reference-styles";
    if (document.getElementById(id)) {
      return;
    }
    const style = document.createElement("style");
    style.id = id;
    style.textContent = `
      .center-workspace-entity-reference {
        position: relative;
        display: inline;
        padding: 0;
        border-radius: 0;
        color: #38bdf8;
        background: transparent;
        box-shadow: none;
        font-weight: 700;
        cursor: default;
        white-space: nowrap;
      }
      .center-workspace-entity-reference--token {
        color: #38bdf8;
        background: transparent;
        box-shadow: none;
      }
      .center-workspace-entity-reference:hover {
        color: #7dd3fc;
        text-decoration: underline;
        text-decoration-thickness: 0.08em;
        text-underline-offset: 0.14em;
        z-index: 90;
      }
      .center-workspace-entity-reference--token:hover {
        color: #7dd3fc;
      }
    `;
    document.head.appendChild(style);
  }, []);
}

export function useTextareaEntityMention(input: {
  value: string;
  selectionStart: number | null;
}) {
  return useMemo<WorkspaceEntityMentionMatch | null>(() => {
    if (input.selectionStart == null) {
      return null;
    }
    const beforeCursor = input.value.slice(0, input.selectionStart);
    const match = /(^|\s)@([a-zA-Z0-9_.:/-]{0,80})$/.exec(beforeCursor);
    if (!match) {
      return null;
    }
    const query = match[2] ?? "";
    const at = beforeCursor.length - query.length - 1;
    return { query, from: at, to: input.selectionStart };
  }, [input.selectionStart, input.value]);
}

export function replaceTextareaEntityMention(input: {
  value: string;
  match: WorkspaceEntityMentionMatch;
  entity: WorkspaceEntityReference;
}) {
  const mention = workspaceEntityReferenceText(input.entity);
  return `${input.value.slice(0, input.match.from)}${mention} ${input.value.slice(input.match.to)}`;
}
