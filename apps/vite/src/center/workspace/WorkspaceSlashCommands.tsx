import { Extension } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";

import { runAction } from "@center/center/action-client";
import { WorkspaceButton } from "@/core/components/Button.js";

export type WorkspaceSlashCommandKind = "skill" | "agent" | "document" | "search";

export type WorkspaceSlashCommandEntry = {
  id: string;
  command: string;
  label: string;
  description: string;
  kind: WorkspaceSlashCommandKind;
  path: string;
};

export type WorkspaceSlashCommandMatch = {
  query: string;
  start: number;
  end: number;
  from?: number;
  to?: number;
};

const WORKSPACE_SLASH_COMMAND_TOKEN_PATTERN = /\/([A-Za-z0-9_-]+)/g;
const WORKSPACE_SLASH_COMMAND_ACTIVE_PATTERN = /(^|\s)\/([A-Za-z0-9_-]*)$/;

export const WORKSPACE_SEARCH_SLASH_COMMAND: WorkspaceSlashCommandEntry = {
  id: "builtin:search",
  command: "search",
  label: "Web search",
  description: "Run a web research session and insert the result.",
  kind: "search",
  path: "workspace://search",
};

export function slashCommandMatch(value: string): WorkspaceSlashCommandMatch | null {
  const match = WORKSPACE_SLASH_COMMAND_ACTIVE_PATTERN.exec(value);
  if (!match || match.index == null) {
    return null;
  }
  const prefixLength = match[1]?.length ?? 0;
  return {
    query: match[2] ?? "",
    start: match.index + prefixLength,
    end: value.length,
  };
}

function isWorkspaceSlashCommandBoundary(value: string): boolean {
  return value === "" || /\s|\u00a0/.test(value);
}

function hasWorkspaceSlashCommandBoundaries(
  state: EditorState,
  from: number,
  to: number,
): boolean {
  const before = state.doc.textBetween(Math.max(0, from - 1), from, "\n", "\n");
  const after = state.doc.textBetween(to, Math.min(state.doc.content.size, to + 1), "\n", "\n");
  return isWorkspaceSlashCommandBoundary(before) && isWorkspaceSlashCommandBoundary(after);
}

export function readWorkspaceSlashCommandMatchFromState(
  state: EditorState,
): WorkspaceSlashCommandMatch | null {
  const { selection } = state;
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
  const match = slashCommandMatch(textBeforeCursor);
  if (!match) {
    return null;
  }
  const blockStart = $from.start();
  return {
    ...match,
    from: blockStart + match.start,
    to: blockStart + match.end,
  };
}

export function slashCommandEntryMatchesQuery(
  command: WorkspaceSlashCommandEntry,
  query: string,
): boolean {
  const normalizedQuery = query.toLowerCase();
  return (
    normalizedQuery === "" ||
    command.command.toLowerCase().includes(normalizedQuery) ||
    command.label.toLowerCase().includes(normalizedQuery) ||
    command.description.toLowerCase().includes(normalizedQuery)
  );
}

export function workspaceSlashCommandEntryMatchesToken(
  command: WorkspaceSlashCommandEntry,
  token: string,
): boolean {
  return command.command.toLowerCase() === token.toLowerCase();
}

export function completedWorkspaceSlashCommandText(
  command: WorkspaceSlashCommandEntry,
): string {
  return `/${command.command}`;
}

export function workspaceSlashCommandMatchKey(match: WorkspaceSlashCommandMatch): string {
  return `${match.from ?? match.start}:${match.to ?? match.end}:${match.query}`;
}

export function completedWorkspaceSlashCommandMatchKey(input: {
  from: number;
  command: WorkspaceSlashCommandEntry;
}): string {
  const text = completedWorkspaceSlashCommandText(input.command);
  return `${input.from}:${input.from + text.length}:${input.command.command}`;
}

export function filterWorkspaceSlashCommands(
  commands: WorkspaceSlashCommandEntry[],
  match: WorkspaceSlashCommandMatch | null,
  limit = 8,
): WorkspaceSlashCommandEntry[] {
  if (!match) {
    return [];
  }
  return commands
    .filter((command) => slashCommandEntryMatchesQuery(command, match.query))
    .slice(0, limit);
}

function workspaceSlashCommandDecorationAttrs(command: WorkspaceSlashCommandEntry) {
  const description = command.description || command.path;
  const tooltipText = description
    ? `/${command.command} - ${description}`
    : `/${command.command}`;
  return {
    class: "center-workspace-slash-command-valid",
    title: tooltipText,
    "aria-label": tooltipText,
    "data-workspace-slash-command-id": command.id,
    "data-workspace-slash-command-label": `/${command.command}`,
    "data-workspace-slash-command-description": description,
    "data-workspace-slash-command-kind": command.kind,
    "data-workspace-slash-command-path": command.path,
  };
}

function workspaceSlashCommandTokenDecorationAttrs(token: string) {
  const label = `/${token}`;
  return {
    class: "center-workspace-slash-command-valid center-workspace-slash-command-valid--unresolved",
    "aria-label": `Slash command ${label}`,
    "data-workspace-slash-command-label": label,
    "data-workspace-slash-command-description": "Slash command reference",
    "data-workspace-slash-command-kind": "command",
  };
}

export function createWorkspaceSlashCommandHighlightExtension(
  getCommands: () => WorkspaceSlashCommandEntry[],
) {
  return Extension.create({
    name: "centerWorkspaceSlashCommandHighlight",
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey("centerWorkspaceSlashCommandHighlight"),
          props: {
            decorations: (state) => {
              const commands = getCommands();
              if (commands.length === 0) {
                return DecorationSet.empty;
              }
              const activeMatch = readWorkspaceSlashCommandMatchFromState(state);
              const decorations: Decoration[] = [];
              state.doc.descendants((node, pos) => {
                if (!node.isText || !node.text) {
                  return;
                }
                WORKSPACE_SLASH_COMMAND_TOKEN_PATTERN.lastIndex = 0;
                let tokenMatch: RegExpExecArray | null;
                while ((tokenMatch = WORKSPACE_SLASH_COMMAND_TOKEN_PATTERN.exec(node.text))) {
                  const token = tokenMatch[1] ?? "";
                  const command = commands.find((entry) =>
                    workspaceSlashCommandEntryMatchesToken(entry, token),
                  );
                  if (token === "") {
                    continue;
                  }
                  const from = pos + tokenMatch.index;
                  const to = from + token.length + 1;
                  if (!hasWorkspaceSlashCommandBoundaries(state, from, to)) {
                    continue;
                  }
                  decorations.push(
                    Decoration.inline(
                      from,
                      to,
                      command
                        ? workspaceSlashCommandDecorationAttrs(command)
                        : workspaceSlashCommandTokenDecorationAttrs(token),
                    ),
                  );
                }
              });
              if (
                activeMatch &&
                activeMatch.query.trim() !== "" &&
                activeMatch.from != null &&
                activeMatch.to != null &&
                commands.some((command) => slashCommandEntryMatchesQuery(command, activeMatch.query)) &&
                !decorations.some((decoration) =>
                  decoration.from === activeMatch.from && decoration.to === activeMatch.to,
                )
              ) {
                const command = filterWorkspaceSlashCommands(commands, activeMatch, 1)[0];
                if (!command) {
                  return decorations.length === 0
                    ? DecorationSet.empty
                    : DecorationSet.create(state.doc, decorations);
                }
                decorations.push(
                  Decoration.inline(
                    activeMatch.from,
                    activeMatch.to,
                    workspaceSlashCommandDecorationAttrs(command),
                  ),
                );
              }
              if (decorations.length === 0) {
                return DecorationSet.empty;
              }
              return DecorationSet.create(state.doc, decorations);
            },
          },
        }),
      ];
    },
  });
}

export function createWorkspaceSlashCommandCompletionExtension(input: {
  getCommands: () => WorkspaceSlashCommandEntry[];
  onSelect: (command: WorkspaceSlashCommandEntry, match: WorkspaceSlashCommandMatch) => void;
  shouldHandle?: () => boolean;
}) {
  return Extension.create({
    name: "centerWorkspaceSlashCommandCompletion",
    addKeyboardShortcuts() {
      const accept = () => {
        if (input.shouldHandle && !input.shouldHandle()) {
          return false;
        }
        const match = readWorkspaceSlashCommandMatchFromState(this.editor.state);
        if (!match) {
          return false;
        }
        const command = filterWorkspaceSlashCommands(input.getCommands(), match, 1)[0];
        if (!command) {
          return false;
        }
        input.onSelect(command, match);
        return true;
      };
      return {
        Enter: accept,
        Tab: accept,
      };
    },
  });
}

export function completeWorkspaceSlashCommandInEditor(input: {
  editor: {
    chain: () => {
      focus: () => {
        insertContentAt: (
          range: { from: number; to: number },
          value: string,
        ) => {
          setTextSelection: (position: number) => {
            run: () => boolean;
          };
        };
      };
    };
  };
  match: WorkspaceSlashCommandMatch;
  command: WorkspaceSlashCommandEntry;
}): { from: number; to: number; text: string } | null {
  if (input.match.from == null || input.match.to == null) {
    return null;
  }
  const text = completedWorkspaceSlashCommandText(input.command);
  const insertedText = `${text} `;
  const from = input.match.from;
  const to = from + text.length;
  input.editor
    .chain()
    .focus()
    .insertContentAt({ from: input.match.from, to: input.match.to }, insertedText)
    .setTextSelection(to + 1)
    .run();
  return { from, to, text };
}

type WorkspaceSlashCommandsOptions = {
  enabled?: boolean;
  includeSearch?: boolean;
};

function normalizeWorkspaceSlashCommandsOptions(
  input: boolean | WorkspaceSlashCommandsOptions,
): Required<WorkspaceSlashCommandsOptions> {
  if (typeof input === "boolean") {
    return { enabled: input, includeSearch: false };
  }
  return {
    enabled: input.enabled ?? true,
    includeSearch: input.includeSearch ?? false,
  };
}

export function useWorkspaceSlashCommands(input: boolean | WorkspaceSlashCommandsOptions = true): {
  commands: WorkspaceSlashCommandEntry[];
  loaded: boolean;
  errorText: string | null;
} {
  const options = normalizeWorkspaceSlashCommandsOptions(input);
  const [commands, setCommands] = useState<WorkspaceSlashCommandEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!options.enabled || loaded) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const response = (await runAction({
          action: "center.workspace.slashCommands.list",
          opts: {},
        })) as { commands?: WorkspaceSlashCommandEntry[] };
        if (cancelled) {
          return;
        }
        setCommands(response.commands ?? []);
        setErrorText(null);
        setLoaded(true);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setErrorText(error instanceof Error ? error.message : String(error));
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [options.enabled, loaded]);

  const visibleCommands = useMemo(
    () => {
      if (!options.enabled) {
        return [];
      }
      return options.includeSearch
        ? [WORKSPACE_SEARCH_SLASH_COMMAND, ...commands]
        : commands;
    },
    [commands, options.enabled, options.includeSearch],
  );

  return { commands: visibleCommands, loaded, errorText };
}

export function useDismissWorkspaceSlashCommandMenu(input: {
  open: boolean;
  menuRef: RefObject<HTMLElement>;
  onDismiss: () => void;
}) {
  const { open, menuRef, onDismiss } = input;
  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (menuRef.current?.contains(target)) {
        return;
      }
      onDismiss();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [menuRef, onDismiss, open]);
}

export function useWorkspaceSlashCommandHighlight(
  commands: WorkspaceSlashCommandEntry[],
) {
  useWorkspaceSlashCommandStyles();
  const commandsRef = useRef(commands);
  const extension = useMemo(
    () => createWorkspaceSlashCommandHighlightExtension(() => commandsRef.current),
    [],
  );
  const refresh = useCallback((editor: { state: EditorState; view: { dispatch: (tr: EditorState["tr"]) => void } } | null | undefined) => {
    if (!editor) {
      return;
    }
    editor.view.dispatch(
      editor.state.tr.setMeta("centerWorkspaceSlashCommandHighlight", Date.now()),
    );
  }, []);

  useEffect(() => {
    commandsRef.current = commands;
  }, [commands]);

  return useMemo(() => ({ extension, refresh }), [extension, refresh]);
}

export function useWorkspaceSlashCommandStyles() {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const id = "center-workspace-slash-command-styles";
    if (document.getElementById(id)) {
      return;
    }
    const style = document.createElement("style");
    style.id = id;
    style.textContent = `
      .center-workspace-slash-command-valid {
        position: relative;
        display: inline;
        padding: 0;
        border-radius: 0;
        color: #f472b6;
        background: transparent;
        box-shadow: none;
        font-weight: 700;
        cursor: help;
        white-space: nowrap;
      }
      .center-workspace-slash-command-valid:hover {
        color: #f9a8d4;
        text-decoration: underline;
        text-decoration-thickness: 0.08em;
        text-underline-offset: 0.14em;
        z-index: 90;
      }
    `;
    document.head.appendChild(style);
  }, []);
}

const workspaceSlashCommandMenuStyle: CSSProperties = {
  position: "absolute",
  zIndex: 30,
  width: "min(27rem, calc(100% - 1rem))",
  display: "grid",
  gap: "0.2rem",
  maxHeight: "min(22rem, calc(100vh - 1rem))",
  overflowY: "auto",
  padding: "0.4rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.85rem",
  background: "var(--workspace-panel)",
  boxShadow: "var(--workspace-shadow)",
  backdropFilter: "blur(10px)",
};

export function WorkspaceSlashCommandMenu({
  position,
  commands,
  selectedIndex,
  menuRef,
  footerText,
  fixed = false,
  onSelect,
  onHover,
}: {
  position: { left: number; top: number; viewportLeft?: number; viewportTop?: number };
  commands: WorkspaceSlashCommandEntry[];
  selectedIndex: number;
  menuRef: RefObject<HTMLDivElement>;
  footerText?: string;
  fixed?: boolean;
  onSelect: (command: WorkspaceSlashCommandEntry) => void;
  onHover: (index: number) => void;
}) {
  const selectedCommand = commands[selectedIndex] ?? commands[0];
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    selectedOptionRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, commands]);
  const resolvedFooterText =
    footerText ??
    (selectedCommand?.kind === "search"
      ? "Enter opens search"
      : "Enter references without inserting into the document");
  const useViewportPosition =
    fixed ||
    (
      typeof document !== "undefined" &&
      typeof position.viewportLeft === "number" &&
      typeof position.viewportTop === "number"
    );
  const menu = (
    <div
      ref={menuRef}
      role="listbox"
      aria-label="Reference commands"
      style={{
        ...workspaceSlashCommandMenuStyle,
        position: useViewportPosition ? "fixed" : workspaceSlashCommandMenuStyle.position,
        zIndex: useViewportPosition ? 100050 : workspaceSlashCommandMenuStyle.zIndex,
        left: useViewportPosition ? position.viewportLeft ?? position.left : position.left,
        top: useViewportPosition ? position.viewportTop ?? position.top : position.top,
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
    >
      {commands.map((command, index) => {
        const selected = index === selectedIndex;
        return (
          <WorkspaceButton
            key={command.id}
            ref={selected ? selectedOptionRef : null}
            appearance="custom"
            type="button"
            role="option"
            aria-selected={selected}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(command)}
            style={{
              display: "grid",
              gap: "0.14rem",
              width: "100%",
              height: "4.35rem",
              minHeight: "4.35rem",
              maxHeight: "4.35rem",
              border: selected
                ? "1px solid rgba(34, 211, 238, 0.38)"
                : "1px solid transparent",
              borderRadius: "0.55rem",
              background: selected ? "rgba(34, 211, 238, 0.1)" : "transparent",
              color: "var(--workspace-text)",
              padding: "0.5rem 0.55rem",
              textAlign: "left",
              cursor: "pointer",
              overflow: "hidden",
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.6rem",
                minWidth: 0,
              }}
            >
              <strong
                style={{
                  minWidth: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  fontSize: "0.82rem",
                }}
              >
                /{command.command}
              </strong>
              <span
                style={{
                  flexShrink: 0,
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.66rem",
                  textTransform: "uppercase",
                }}
              >
                {command.kind}
              </span>
            </span>
            <span
              style={{
                color: "var(--workspace-text-muted)",
                fontSize: "0.72rem",
                lineHeight: 1.35,
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 2,
                overflow: "hidden",
                overflowWrap: "anywhere",
              }}
            >
              {command.description || command.path}
            </span>
          </WorkspaceButton>
        );
      })}
      <span
        style={{
          color: "var(--workspace-text-muted)",
          fontSize: "0.7rem",
          padding: "0.1rem 0.25rem 0.05rem",
        }}
      >
        {resolvedFooterText}
      </span>
      </div>
  );

  if (!fixed && useViewportPosition && typeof document !== "undefined") {
    return createPortal(menu, document.body);
  }

  return menu;
}
