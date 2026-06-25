import { useActionQuery, useActions } from "@center/center";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  createPlainTextProseMirrorStarterKitExtension,
  createProseMirrorMarkdownHighlightExtension,
  plainTextToProseMirrorHtml,
  useProseMirrorEditor,
} from "@center/prosemirror";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { FiCpu, FiStar, FiUsers } from "react-icons/fi";
import { VscCode } from "react-icons/vsc";

import {
  WorkspaceButton,
  type WorkspaceButtonAppearance,
  type WorkspaceButtonSize,
} from "@/core/components/Button.js";
import { WorkspaceFormField, WorkspaceTextarea } from "@/core/components/FormField.js";

import {
  useOptionalWorkspaceAssistantContext,
  type WorkspaceSelectionItem,
} from "./WorkspaceAssistantContext.js";
import "./WorkspaceAgentChatPanel.css";
import {
  WorkspaceEntityReferenceMark,
  WorkspaceEntityReferenceMenu,
  insertWorkspaceEntityReferenceInEditor,
  readWorkspaceEntityMentionMatch,
  useWorkspaceEntityReferenceHighlight,
  useWorkspaceEntityReferenceMenuState,
  useWorkspaceEntityReferenceStyles,
  type WorkspaceEntityMentionMatch,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityReferences.js";
import {
  getWorkspaceEditorCursorOverlayPosition,
  type WorkspaceEditorOverlayPosition,
} from "./WorkspaceEditorOverlays.js";
import {
  type FriendRosterEntry,
  FriendSection,
  type FriendRosterDensity,
  RosterModelPickerSection,
  type RosterModelPickerItem,
} from "./WorkspaceFriendRosterSection.js";
import { WorkspaceFormDialog } from "./WorkspaceFormDialog.js";
import { WorkspaceTabButtonGroup, type WorkspaceTabButtonItem } from "./WorkspaceTabButtonGroup.js";
import { CenterSelect } from "./WorkspaceUiPrimitives.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceRequestsSearch,
} from "./parseWorkspacePath.js";
import {
  CENTER_BRAND_AVATAR_DEFAULTS,
} from "./centerBrandPalette.js";
import { CenterUIContext, useCenterUIFormFieldStyles } from "./CenterUIContext.js";
import { mutedStyle } from "./workspaceChromeStyles.js";
import { WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP } from "./workspaceInsets.js";
import { useModal } from "./WorkspaceModalState.js";
import {
  completeWorkspaceSlashCommandInEditor,
  filterWorkspaceSlashCommands,
  readWorkspaceSlashCommandMatchFromState,
  useDismissWorkspaceSlashCommandMenu,
  useWorkspaceSlashCommandHighlight,
  useWorkspaceSlashCommands,
  workspaceSlashCommandMatchKey,
  WorkspaceSlashCommandMenu,
  type WorkspaceSlashCommandEntry,
  type WorkspaceSlashCommandMatch,
} from "./WorkspaceSlashCommands.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import {
  useWorkspaceFriendDisplayMode,
  type WorkspaceFriendDisplayMode,
} from "./workspaceFriendDisplayMode.js";

const DEFAULT_MODEL_RECIPIENTS = [
  {
    id: "model:openai/gpt-5.4",
    kind: "model",
    label: "GPT-5.4",
    model: "openai/gpt-5.4",
    caption: "Default model",
    color: CENTER_BRAND_AVATAR_DEFAULTS.ai,
    icon: <FiCpu size={15} />,
  },
  {
    id: "model:openai/gpt-5.4-mini",
    kind: "model",
    label: "GPT-5.4 Mini",
    model: "openai/gpt-5.4-mini",
    caption: "Fast model",
    color: "var(--workspace-accent-cyan)",
    icon: <FiCpu size={15} />,
  },
  {
    id: "model:openrouter/openai/gpt-5.1-codex",
    kind: "model",
    label: "Codex",
    model: "openrouter/openai/gpt-5.1-codex",
    caption: "Unopinionated coding helper",
    color: CENTER_BRAND_AVATAR_DEFAULTS.self,
    icon: <VscCode size={15} />,
  },
] as const;

type LaunchAudience = "ai" | "friend" | "everyone";
type LaunchSurface = "chat" | "request";
type HandoffAccessMode = "selection" | "workspace";

type WorkspaceFriendRow = {
  id?: string;
  kind?: "human" | "virtual";
  clerkUserId?: string;
  username?: string;
  displayName?: string;
  avatarColor?: string;
  avatarUrl?: string;
  avatarFile?: {
    id: string;
    fileName: string;
    contentType: string;
    size: number;
  };
  status?: "owner" | "friend" | "virtual_friend";
  audienceAccess?: Array<"ai" | "friend" | "everyone">;
  model?: string;
  prompt?: string;
  note?: string;
};

type WorkspaceFriendsPayload = {
  friends?: WorkspaceFriendRow[];
};

type HandoffRecipient =
  | {
      id: string;
      kind: "human";
      label: string;
      caption: string;
      color: string;
      imageUrl?: string;
      avatarFile?: WorkspaceFriendRow["avatarFile"];
      clerkUserId: string;
      username?: string;
    }
  | {
      id: string;
      kind: "virtual";
      label: string;
      caption: string;
      color: string;
      imageUrl?: string;
      avatarFile?: WorkspaceFriendRow["avatarFile"];
      virtualFriendId: string;
      model: string;
      prompt?: string;
      note?: string;
      username?: string;
    }
  | {
      id: string;
      kind: "model";
      label: string;
      caption: string;
      color: string;
      model: string;
      icon: ReactNode;
    };

type WorkspaceCollaborationLaunchButtonProps = {
  surface: LaunchSurface;
  buttonLabel: string;
  buttonTitle?: string;
  /**
   * Icon-only control (e.g. column header +). Renders `icon` with no visible label; use `buttonLabel`
   * for `aria-label` and keep `title` / `buttonTitle` for the tooltip.
   */
  iconOnly?: boolean;
  appearance?: WorkspaceButtonAppearance;
  size?: WorkspaceButtonSize;
  disabled?: boolean;
  icon?: ReactNode;
  navigate?: ((path: string, search?: string) => void) | null;
  selectionItems?: WorkspaceSelectionItem[];
};

type WorkspaceCollaborationLaunchChatResponse = {
  threadId?: string;
  sid?: string;
  wsPath?: string;
};

const packageSurfaceStyle: CSSProperties = {
  display: "grid",
  gap: "0.75rem",
  padding: "0.95rem",
  borderRadius: "0.95rem",
  border: "1px solid var(--workspace-border)",
  background: "var(--workspace-panel-soft)",
};

const calloutStyle: CSSProperties = {
  display: "grid",
  gap: "0.65rem",
  padding: "0.95rem",
  borderRadius: "0.95rem",
  border: "1px solid rgba(248, 113, 113, 0.28)",
  background: "rgba(127, 29, 29, 0.12)",
};

const packageHeaderStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.75rem",
};

const packageCountStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  minHeight: "1.6rem",
  padding: "0.1rem 0.55rem",
  borderRadius: "999px",
  border: "1px solid var(--workspace-border)",
  background: "rgba(148, 163, 184, 0.08)",
  color: "var(--workspace-text-muted)",
  fontSize: "0.72rem",
  fontWeight: 600,
};

const packageChipWrapStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.45rem",
};

const packageChipStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.35rem",
  maxWidth: "100%",
  minHeight: "1.9rem",
  padding: "0.25rem 0.6rem",
  borderRadius: "999px",
  border: "1px solid var(--workspace-border)",
  background: "rgba(148, 163, 184, 0.08)",
  color: "var(--workspace-text-soft)",
  fontSize: "0.76rem",
  lineHeight: 1.2,
};

function selectionItemLabel(item: WorkspaceSelectionItem): string {
  return item.label?.trim() || item.path?.trim() || item.entityType.trim() || item.entityId.trim();
}

function titleForSurface(surface: LaunchSurface): string {
  return surface === "chat" ? "Ask for help" : "Make a request";
}

function descriptionForSurface(surface: LaunchSurface): string {
  return surface === "chat"
    ? "Share what you picked, add a quick note, and choose who should help."
    : "Choose what to share, then add it to the Requests section in Chats.";
}

function recipientModel(recipient: HandoffRecipient): string | null {
  return recipient.kind === "human" ? null : recipient.model;
}

function normalizeHumanRecipients(rows: WorkspaceFriendRow[] | undefined): HandoffRecipient[] {
  return (
    rows?.flatMap((row) => {
      if (
        row?.kind !== "human" ||
        row.status !== "friend" ||
        typeof row.clerkUserId !== "string"
      ) {
        return [];
      }
      const displayName = row.displayName?.trim() || row.username?.trim() || row.clerkUserId;
      const username = row.username?.trim() || undefined;
      return [
        {
          id: `human:${row.clerkUserId}`,
          kind: "human",
          label: displayName,
          caption: username ? `@${username}` : "Friend",
          color: row.avatarColor?.trim() || CENTER_BRAND_AVATAR_DEFAULTS.human,
          imageUrl: row.avatarUrl?.trim() || undefined,
          avatarFile: row.avatarFile,
          clerkUserId: row.clerkUserId,
          username,
        } satisfies HandoffRecipient,
      ];
    }) ?? []
  );
}

function normalizeVirtualRecipients(rows: WorkspaceFriendRow[] | undefined): HandoffRecipient[] {
  return (
    rows?.flatMap((row) => {
      if (row?.kind !== "virtual" || typeof row.id !== "string") {
        return [];
      }
      const displayName = row.displayName?.trim() || "Virtual friend";
      const model = row.model?.trim() || DEFAULT_MODEL_RECIPIENTS[0].model;
      const username = row.username?.trim() || undefined;
      return [
        {
          id: `virtual:${row.id}`,
          kind: "virtual",
          label: displayName,
          caption: username ? `@${username}` : model,
          color: row.avatarColor?.trim() || CENTER_BRAND_AVATAR_DEFAULTS.virtual,
          imageUrl: row.avatarUrl?.trim() || undefined,
          avatarFile: row.avatarFile,
          virtualFriendId: row.id,
          model,
          prompt: row.prompt?.trim() || undefined,
          note: row.note?.trim() || undefined,
          username,
        } satisfies HandoffRecipient,
      ];
    }) ?? []
  );
}

function handoffHumanToFriendRoster(
  r: Extract<HandoffRecipient, { kind: "human" }>,
): FriendRosterEntry {
  return {
    id: r.id,
    kind: "human",
    displayName: r.label,
    avatarColor: r.color,
    avatarUrl: r.imageUrl,
    avatarFile: r.avatarFile,
    status: "friend",
    clerkUserId: r.clerkUserId,
    username: r.username,
    displayCaption: r.caption,
  };
}

function handoffVirtualToFriendRoster(
  r: Extract<HandoffRecipient, { kind: "virtual" }>,
): FriendRosterEntry {
  return {
    id: r.id,
    kind: "virtual",
    displayName: r.label,
    avatarColor: r.color,
    avatarUrl: r.imageUrl,
    avatarFile: r.avatarFile,
    status: "virtual_friend",
    model: r.model,
    prompt: r.prompt,
    note: r.note,
    username: r.username,
    displayCaption: r.caption,
  };
}

function handoffModelsToPickerItems(recipients: readonly HandoffRecipient[]): RosterModelPickerItem[] {
  return recipients
    .filter((r): r is Extract<HandoffRecipient, { kind: "model" }> => r.kind === "model")
    .map((r) => ({
      id: r.id,
      label: r.label,
      caption: r.caption,
      color: r.color,
      icon: r.icon,
    }));
}

export function WorkspaceHandoffSelectionPackage({
  items,
}: {
  items: WorkspaceSelectionItem[];
}) {
  const visibleItems = items.slice(0, 8);
  const hiddenCount = Math.max(0, items.length - visibleItems.length);

  return (
    <div style={packageSurfaceStyle}>
      <div style={packageHeaderStyle}>
        <strong style={{ fontSize: "0.92rem", color: "var(--workspace-text)" }}>
          {items.length === 0 ? "Nothing selected yet" : "What you're sharing"}
        </strong>
        <span style={packageCountStyle}>
          {items.length} item{items.length === 1 ? "" : "s"}
        </span>
      </div>

      {visibleItems.length > 0 ? (
        <div style={packageChipWrapStyle}>
          {visibleItems.map((item) => (
            <span key={item.key} style={packageChipStyle}>
              <span
                style={{
                  display: "inline-flex",
                  padding: "0.1rem 0.35rem",
                  borderRadius: "999px",
                  background: "rgba(15, 23, 42, 0.45)",
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.68rem",
                  textTransform: "uppercase",
                }}
              >
                {item.entityType}
              </span>
              <span
                style={{
                  maxWidth: "13rem",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={selectionItemLabel(item)}
              >
                {selectionItemLabel(item)}
              </span>
            </span>
          ))}
          {hiddenCount > 0 ? <span style={packageChipStyle}>+{hiddenCount} more</span> : null}
        </div>
      ) : (
        <span style={{ ...mutedStyle(), margin: 0, fontSize: "0.82rem" }}>
          Select chats, docs, or files in the workspace, then hand them off here.
        </span>
      )}
    </div>
  );
}

const handoffFormGap: CSSProperties = { display: "grid", gap: "1.05rem" };
const handoffFormInlineGap: CSSProperties = {
  display: "grid",
  gap: WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP,
};

/** Lower half of default scope tabs after `translateY(-50%)` on the pane top border. */
const handoffInlineScopeTabBodyInset = `calc(0.94rem + ${WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP})`;

type WorkspaceHandoffPromptEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: WorkspaceEditorOverlayPosition;
};

type WorkspaceHandoffPromptSlashCommandState = {
  match: WorkspaceSlashCommandMatch;
  position: WorkspaceEditorOverlayPosition;
};

function WorkspaceHandoffPromptEditor({
  value,
  onChange,
  placeholder,
  autoFocus,
  editorRef,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus: boolean;
  editorRef?: RefObject<HTMLElement | null>;
}) {
  const { commands: slashCommands, loaded: slashCommandsLoaded } = useWorkspaceSlashCommands(true);
  const [selectedSlashCommandIndex, setSelectedSlashCommandIndex] = useState(0);
  const [dismissedSlashCommandKey, setDismissedSlashCommandKey] = useState<string | null>(null);
  const [slashCommandState, setSlashCommandState] =
    useState<WorkspaceHandoffPromptSlashCommandState | null>(null);
  const [entityMentionState, setEntityMentionState] =
    useState<WorkspaceHandoffPromptEntityMentionState | null>(null);
  const [visibleEntityReferences, setVisibleEntityReferences] = useState<WorkspaceEntityReference[]>([]);
  const localFrameRef = useRef<HTMLDivElement | null>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const editorId = useId();
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(
    entityMentionState?.match.query ?? null,
  );
  const slashCommandHighlight = useWorkspaceSlashCommandHighlight(slashCommands);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  useWorkspaceEntityReferenceStyles();

  const setFrameRef = useCallback(
    (node: HTMLDivElement | null) => {
      localFrameRef.current = node;
      if (editorRef && "current" in editorRef) {
        (editorRef as { current: HTMLElement | null }).current = node;
      }
    },
    [editorRef],
  );

  const visibleSlashCommands = useMemo(
    () => filterWorkspaceSlashCommands(slashCommands, slashCommandState?.match ?? null, 8),
    [slashCommandState?.match, slashCommands],
  );
  const showSlashMenu =
    slashCommandState != null && slashCommandsLoaded && visibleSlashCommands.length > 0;
  const currentSlashCommandKey = slashCommandState
    ? workspaceSlashCommandMatchKey(slashCommandState.match)
    : null;
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor(
    {
      extensions: [
        createPlainTextProseMirrorStarterKitExtension(),
        markdownHighlight,
        WorkspaceEntityReferenceMark,
        entityReferenceHighlight.extension,
        slashCommandHighlight.extension,
      ],
      content: plainTextToProseMirrorHtml(value),
      editable: true,
      editorProps: {
        attributes: {
          class: "center-workspace-chat-composer-prosemirror center-workspace-handoff-prosemirror ProseMirror",
          "aria-describedby": `${editorId}-hint`,
          "aria-label": "Handoff instructions",
        },
      },
      onUpdate: ({ editor: currentEditor }) => {
        onChange(currentEditor.getText({ blockSeparator: "\n" }));
      },
    },
    [],
  );

  const dismissSlashMenu = useCallback(() => {
    if (slashCommandState) {
      setDismissedSlashCommandKey(workspaceSlashCommandMatchKey(slashCommandState.match));
    }
    setSlashCommandState(null);
  }, [slashCommandState]);
  useDismissWorkspaceSlashCommandMenu({
    open: showSlashMenu,
    menuRef: slashMenuRef,
    onDismiss: dismissSlashMenu,
  });

  useEffect(() => {
    slashCommandHighlight.refresh(editor);
  }, [editor, slashCommandHighlight, slashCommands]);

  const refreshAutocompleteMenus = useCallback(() => {
    if (!editor || !localFrameRef.current) {
      setSlashCommandState(null);
      setEntityMentionState(null);
      return;
    }

    const entityMatch = readWorkspaceEntityMentionMatch(editor);
    const entityPosition = entityMatch
      ? getWorkspaceEditorCursorOverlayPosition(editor, localFrameRef.current, entityMenuRef.current)
      : null;
    setEntityMentionState(
      entityMatch && entityPosition ? { match: entityMatch, position: entityPosition } : null,
    );

    const slashMatch = readWorkspaceSlashCommandMatchFromState(editor.state);
    if (!slashMatch) {
      setDismissedSlashCommandKey(null);
      setSlashCommandState(null);
      return;
    }
    const slashMatchKey = workspaceSlashCommandMatchKey(slashMatch);
    if (
      slashMatchKey === dismissedSlashCommandKey ||
      filterWorkspaceSlashCommands(slashCommands, slashMatch, 8).length === 0
    ) {
      setSlashCommandState(null);
      return;
    }
    const slashPosition = getWorkspaceEditorCursorOverlayPosition(
      editor,
      localFrameRef.current,
      slashMenuRef.current,
    );
    setSlashCommandState(slashPosition ? { match: slashMatch, position: slashPosition } : null);
  }, [dismissedSlashCommandKey, editor, slashCommands]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const refresh = () => refreshAutocompleteMenus();
    editor.on("update", refresh);
    editor.on("selectionUpdate", refresh);
    editor.on("focus", refresh);
    editor.on("blur", refresh);
    window.addEventListener("resize", refresh);
    refresh();
    return () => {
      editor.off("update", refresh);
      editor.off("selectionUpdate", refresh);
      editor.off("focus", refresh);
      editor.off("blur", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [editor, refreshAutocompleteMenus]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    const editorText = editor.getText({ blockSeparator: "\n" });
    if (editorText === value) {
      return;
    }
    editor.commands.setContent(plainTextToProseMirrorHtml(value), { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    if (!autoFocus || !editor) {
      return;
    }
    const frame = requestAnimationFrame(() => editor.chain().focus().run());
    return () => cancelAnimationFrame(frame);
  }, [autoFocus, editor]);

  useEffect(() => {
    setSelectedSlashCommandIndex(0);
  }, [slashCommandState?.match.query]);

  useEffect(() => {
    setDismissedSlashCommandKey((current) =>
      current != null && currentSlashCommandKey !== current ? null : current,
    );
  }, [currentSlashCommandKey]);

  const selectEntityReference = useCallback(() => {
    const selected =
      visibleEntityReferences[entityMentionMenu.selectedIndex] ?? visibleEntityReferences[0];
    if (!editor || !entityMentionState || !selected) {
      return false;
    }
    insertWorkspaceEntityReferenceInEditor({
      editor,
      match: entityMentionState.match,
      entity: selected,
    });
    setEntityMentionState(null);
    return true;
  }, [editor, entityMentionMenu.selectedIndex, entityMentionState, visibleEntityReferences]);

  const selectSlashCommand = useCallback(
    (command: WorkspaceSlashCommandEntry) => {
      if (!editor || !slashCommandState) {
        return;
      }
      const completed = completeWorkspaceSlashCommandInEditor({
        editor,
        match: slashCommandState.match,
        command,
      });
      if (completed) {
        setDismissedSlashCommandKey(
          workspaceSlashCommandMatchKey({
            ...slashCommandState.match,
            query: command.command,
            from: completed.from,
            to: completed.to,
          }),
        );
      }
      setSlashCommandState(null);
      onChange(editor.getText({ blockSeparator: "\n" }));
    },
    [editor, onChange, slashCommandState],
  );

  const handleKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) {
      return;
    }
    if (entityMentionState) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) =>
          visibleEntityReferences.length > 0 ? (index + 1) % visibleEntityReferences.length : index + 1,
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) =>
          visibleEntityReferences.length > 0
            ? (index - 1 + visibleEntityReferences.length) % visibleEntityReferences.length
            : Math.max(0, index - 1),
        );
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setEntityMentionState(null);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        if (selectEntityReference()) {
          event.preventDefault();
        }
        return;
      }
    }
    if (showSlashMenu) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedSlashCommandIndex((index) => (index + 1) % visibleSlashCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedSlashCommandIndex(
          (index) => (index - 1 + visibleSlashCommands.length) % visibleSlashCommands.length,
        );
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        if (currentSlashCommandKey) {
          setDismissedSlashCommandKey(currentSlashCommandKey);
        }
        setSlashCommandState(null);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        const command = visibleSlashCommands[selectedSlashCommandIndex] ?? visibleSlashCommands[0];
        if (command) {
          selectSlashCommand(command);
        }
      }
    }
  };

  const { frameClassName } = useCenterUIFormFieldStyles();

  return (
    <div
      ref={setFrameRef}
      className={frameClassName}
      tabIndex={-1}
      onKeyDownCapture={handleKeyDownCapture}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          editor?.chain().focus().run();
        }
      }}
      style={{
        position: "relative",
        minHeight: "200px",
        overflow: "visible",
      }}
    >
      {value.trim() === "" ? (
        <span
          id={`${editorId}-hint`}
          style={{
            position: "absolute",
            left: "var(--handoff-editor-padding-x)",
            top: "var(--handoff-editor-padding-top)",
            pointerEvents: "none",
            color: "var(--workspace-text-muted)",
            fontSize: "0.86rem",
            lineHeight: 1.55,
          }}
        >
          {placeholder}
        </span>
      ) : null}
      <ProseMirrorMarkdownTokenStyles />
      <ProseMirrorEditorContent editor={editor} />
      <WorkspaceEntityReferenceMenu
        query={entityMentionState?.match.query ?? ""}
        open={entityMentionState != null}
        selectedIndex={entityMentionMenu.selectedIndex}
        anchor={entityMentionState?.position ?? null}
        menuRef={entityMenuRef}
        onEntitiesChange={setVisibleEntityReferences}
        onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
        onSelect={(entity) => {
          if (!editor || !entityMentionState) {
            return;
          }
          insertWorkspaceEntityReferenceInEditor({
            editor,
            match: entityMentionState.match,
            entity,
          });
          setEntityMentionState(null);
        }}
      />
      {showSlashMenu && slashCommandState ? (
        <WorkspaceSlashCommandMenu
          position={slashCommandState.position}
          commands={visibleSlashCommands}
          selectedIndex={selectedSlashCommandIndex}
          menuRef={slashMenuRef}
          footerText="Enter adds command reference"
          onHover={setSelectedSlashCommandIndex}
          onSelect={selectSlashCommand}
        />
      ) : null}
    </div>
  );
}

export function useWorkspaceChatHandoff({
  navigate,
  friendsQueryEnabled,
  onLaunchSuccess,
}: {
  navigate?: ((path: string, search?: string) => void) | null;
  friendsQueryEnabled: boolean;
  onLaunchSuccess?: () => void;
}) {
  const [note, setNote] = useState("");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>(DEFAULT_MODEL_RECIPIENTS[0]!.id);
  const [accessMode, setAccessMode] = useState<HandoffAccessMode>("selection");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [friendDisplayMode] = useWorkspaceFriendDisplayMode();
  const actions = useActions();
  const workspaceAssistant = useOptionalWorkspaceAssistantContext();
  const selectionItems = workspaceAssistant?.selectedEntities ?? [];

  const friendsQuery = useActionQuery<"center.workspace.friends.get", undefined, WorkspaceFriendsPayload>(
    "center.workspace.friends.get",
    undefined,
    { enabled: friendsQueryEnabled },
  );

  const humanRecipients = useMemo(
    () => normalizeHumanRecipients(friendsQuery.data?.friends),
    [friendsQuery.data?.friends],
  );
  const virtualRecipients = useMemo(
    () => normalizeVirtualRecipients(friendsQuery.data?.friends),
    [friendsQuery.data?.friends],
  );
  const modelRecipients = useMemo(() => [...DEFAULT_MODEL_RECIPIENTS], []);

  const handoffRecipients = useMemo(() => {
    if (friendDisplayMode === "human") {
      return [...humanRecipients, ...virtualRecipients];
    }
    if (friendDisplayMode === "ai") {
      return [...virtualRecipients, ...modelRecipients];
    }
    return [...humanRecipients, ...virtualRecipients, ...modelRecipients];
  }, [friendDisplayMode, humanRecipients, modelRecipients, virtualRecipients]);

  const selectedRecipient = useMemo(
    () => handoffRecipients.find((recipient) => recipient.id === selectedRecipientId) ?? null,
    [handoffRecipients, selectedRecipientId],
  );

  useEffect(() => {
    if (handoffRecipients.length === 0) {
      return;
    }
    if (!handoffRecipients.some((recipient) => recipient.id === selectedRecipientId)) {
      setSelectedRecipientId(handoffRecipients[0]!.id);
    }
  }, [handoffRecipients, selectedRecipientId]);

  useEffect(() => {
    if (!friendsQueryEnabled) {
      return;
    }
    setAccessMode(selectionItems.length > 0 ? "selection" : "workspace");
  }, [friendsQueryEnabled, selectionItems.length]);

  const createChat = useCallback(async () => {
    setErrorMessage(null);
    if (!selectedRecipient) {
      setErrorMessage("Choose who should help.");
      return;
    }
    try {
      const result = (await actions.run({
        action: "center.workspace.collaboration.launchChat",
        opts: {
          audience: selectedRecipient.kind === "human" ? "friend" : "ai",
          model: recipientModel(selectedRecipient) ?? undefined,
          friendClerkUserId:
            selectedRecipient.kind === "human" ? selectedRecipient.clerkUserId : undefined,
          assistantProfile:
            selectedRecipient.kind === "human"
              ? undefined
              : {
                  id:
                    selectedRecipient.kind === "virtual"
                      ? selectedRecipient.virtualFriendId
                      : undefined,
                  kind: selectedRecipient.kind,
                  label: selectedRecipient.label,
                  prompt:
                    selectedRecipient.kind === "virtual"
                      ? selectedRecipient.prompt
                      : undefined,
                  note:
                    selectedRecipient.kind === "virtual"
                      ? selectedRecipient.note
                      : undefined,
                  avatarFile:
                    selectedRecipient.kind === "virtual"
                      ? selectedRecipient.avatarFile
                      : undefined,
                },
          accessMode,
          note,
          emptyChat: note.trim() === "",
          workspaceContext: workspaceAssistant?.workspaceContext ?? undefined,
        },
      })) as WorkspaceCollaborationLaunchChatResponse;
      if (!result.threadId || result.threadId.trim() === "") {
        throw new Error("Couldn't open the chat.");
      }
      setSelectedRecipientId(DEFAULT_MODEL_RECIPIENTS[0]!.id);
      setAccessMode(selectionItems.length > 0 ? "selection" : "workspace");
      setNote("");
      onLaunchSuccess?.();
      const params = new URLSearchParams();
      const sid = result.sid?.trim();
      if (sid) {
        params.set("assistantSid", sid);
      }
      const wsPath = result.wsPath?.trim();
      if (wsPath) {
        params.set("assistantWsPath", wsPath);
      }
      if (selectedRecipient.kind !== "human" && !sid) {
        params.set("assistantAutoStart", "1");
      }
      navigate?.(buildWorkspaceChatsPath(result.threadId), params.toString() || undefined);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }, [
    accessMode,
    actions,
    navigate,
    note,
    onLaunchSuccess,
    selectedRecipient,
    selectionItems.length,
    workspaceAssistant?.workspaceContext,
  ]);

  return {
    accessMode,
    setAccessMode,
    createChat,
    errorMessage,
    humanRecipients,
    isPending: actions.isPending,
    modelRecipients,
    note,
    friendDisplayMode,
    selectedRecipient,
    selectedRecipientId,
    selectionItems,
    setErrorMessage,
    setNote,
    setSelectedRecipientId,
    virtualRecipients,
  };
}

type WorkspaceChatHandoffFormViewProps = {
  formStyle?: CSSProperties;
  humanRecipients: HandoffRecipient[];
  accessMode: HandoffAccessMode;
  onAccessModeChange: (mode: HandoffAccessMode) => void;
  instructionsRef?: RefObject<HTMLElement | null>;
  layout: "dialog" | "inline";
  modelRecipients: HandoffRecipient[];
  note: string;
  onNoteChange: (value: string) => void;
  onSelectRecipient: (id: string) => void;
  errorMessage: string | null;
  selectedRecipientId: string;
  selectionItems: WorkspaceSelectionItem[];
  virtualRecipients: HandoffRecipient[];
  /** inline: bottom button; dialog: hidden (modal footer submits) */
  submitButton: "inline" | "hidden";
  onSubmit?: () => void | Promise<void>;
  isBusy: boolean;
  friendDisplayMode?: WorkspaceFriendDisplayMode;
};

export function WorkspaceChatHandoffFormView({
  formStyle,
  humanRecipients,
  accessMode,
  onAccessModeChange,
  instructionsRef,
  layout,
  modelRecipients,
  note,
  onNoteChange,
  onSelectRecipient,
  errorMessage,
  selectedRecipientId,
  selectionItems,
  virtualRecipients,
  submitButton,
  onSubmit,
  isBusy,
  friendDisplayMode = "human",
}: WorkspaceChatHandoffFormViewProps) {
  const localRef = useRef<HTMLElement | null>(null);
  const textRef = instructionsRef ?? localRef;
  const gapStyle = layout === "inline" ? handoffFormInlineGap : handoffFormGap;
  const mergedFormStyle: CSSProperties = { ...gapStyle, ...formStyle };

  const visibleHumanFriendRows = useMemo(
    () => {
      const sourceRecipients =
        friendDisplayMode === "ai"
          ? virtualRecipients
          : friendDisplayMode === "human"
            ? [...humanRecipients, ...virtualRecipients]
            : humanRecipients;
      return sourceRecipients
        .filter((r): r is Extract<HandoffRecipient, { kind: "human" }> => r.kind === "human")
        .map(handoffHumanToFriendRoster);
    },
    [friendDisplayMode, humanRecipients, virtualRecipients],
  );
  const virtualFriendRows = useMemo(
    () =>
      virtualRecipients
        .filter((r): r is Extract<HandoffRecipient, { kind: "virtual" }> => r.kind === "virtual")
        .map(handoffVirtualToFriendRoster),
    [virtualRecipients],
  );
  const handoffModelItems = useMemo(
    () => (friendDisplayMode === "human" ? [] : handoffModelsToPickerItems([...modelRecipients])),
    [friendDisplayMode, modelRecipients],
  );
  const mergedFriendRows = useMemo(
    () => [
      ...visibleHumanFriendRows,
      ...(friendDisplayMode === "human" || friendDisplayMode === "ai" ? virtualFriendRows : []),
    ],
    [friendDisplayMode, visibleHumanFriendRows, virtualFriendRows],
  );
  const revealVirtualIdentity = friendDisplayMode !== "human";
  const rosterDensity: FriendRosterDensity = layout === "inline" ? "inspector" : "compact";
  const whoGapClass = layout === "inline" ? "gap-1" : "gap-2.5";

  const accessTabItems = useMemo<WorkspaceTabButtonItem[]>(
    () => [
      { id: "selection", label: "Selected items", disabled: selectionItems.length === 0 },
      { id: "workspace", label: "Workspace access" },
    ],
    [selectionItems.length],
  );

  const scopeTabGroup = (
    <WorkspaceTabButtonGroup
      idPrefix="handoff-access"
      ariaLabel="Handoff access scope"
      items={accessTabItems}
      value={accessMode}
      onChange={(id) => onAccessModeChange(id as HandoffAccessMode)}
      align="center"
      fullWidth={layout === "inline" ? false : true}
      tone={layout === "dialog" ? "brand" : "brand-gold"}
    />
  );

  const formFields = (
    <>
      {layout === "dialog" ? <WorkspaceFormField>{scopeTabGroup}</WorkspaceFormField> : null}

      <WorkspaceFormField label="What do you need help with?">
        <WorkspaceHandoffPromptEditor
          editorRef={textRef}
          autoFocus={layout === "dialog"}
          value={note}
          onChange={onNoteChange}
          placeholder='e.g. Please tidy up this to match formatted in @anotherdocument"'
        />
      </WorkspaceFormField>

      <WorkspaceFormField>
        <div className={`flex min-h-0 min-w-0 flex-col ${whoGapClass}`}>
          <FriendSection
            addTitle="Add friend"
            canManage={false}
            constrainGrid
            density={rosterDensity}
            emptyIcon={
              friendDisplayMode === "ai" ? (
                <FiStar size={rosterDensity === "inspector" ? 14 : 22} aria-hidden />
              ) : (
                <FiUsers size={rosterDensity === "inspector" ? 14 : 22} aria-hidden />
              )
            }
            emptyLabel={friendDisplayMode === "ai" ? "No AI friends yet." : "No friends yet."}
            friends={mergedFriendRows}
            selection={{ onSelect: onSelectRecipient, selectedId: selectedRecipientId }}
            title="Who"
            revealVirtualIdentity={revealVirtualIdentity}
          />
          {friendDisplayMode === "hybrid" ? (
            <FriendSection
              addTitle="Add virtual friend"
              canManage={false}
              constrainGrid
              density={rosterDensity}
              emptyIcon={<FiStar size={rosterDensity === "inspector" ? 14 : 22} aria-hidden />}
              emptyLabel="No virtual friends yet."
              friends={virtualFriendRows}
              selection={{ onSelect: onSelectRecipient, selectedId: selectedRecipientId }}
              title="Virtual friends"
            />
          ) : null}
          {handoffModelItems.length > 0 ? (
            <RosterModelPickerSection
              constrainGrid
              density={rosterDensity}
              items={handoffModelItems}
              onSelect={onSelectRecipient}
              selectedId={selectedRecipientId}
              title="Models"
            />
          ) : null}
        </div>
      </WorkspaceFormField>

      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.collaboration.launch" message={errorMessage} />
      ) : null}

      {layout === "inline" && submitButton === "inline" ? (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <WorkspaceButton
            type="button"
            appearance="primary"
            size="sm"
            disabled={isBusy}
            onClick={() => void onSubmit?.()}
          >
            Start chat
          </WorkspaceButton>
        </div>
      ) : null}
    </>
  );

  if (layout === "dialog") {
    return (
      <CenterUIContext pane="purple-pane">
        <div style={mergedFormStyle}>{formFields}</div>
      </CenterUIContext>
    );
  }

  return (
    <div className="relative min-w-0 shrink-0 overflow-visible">
      <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2">
        {scopeTabGroup}
      </div>
      <div
        className="min-w-0 shrink-0"
        style={{ ...mergedFormStyle, paddingTop: handoffInlineScopeTabBodyInset }}
      >
        {formFields}
      </div>
    </div>
  );
}

export function WorkspaceCollaborationLaunchButton({
  surface,
  buttonLabel,
  buttonTitle,
  iconOnly = false,
  appearance = "primary",
  size,
  disabled = false,
  icon,
  navigate,
  selectionItems: selectionItemsOverride,
}: WorkspaceCollaborationLaunchButtonProps) {
  const resolvedSize = iconOnly ? (size ?? "sm") : size;
  const modalId = surface === "chat" ? "workspace.launch.chat" : "workspace.launch.request";
  const launchModal = useModal(modalId);
  const [audience, setAudience] = useState<LaunchAudience>(surface === "request" ? "everyone" : "ai");
  const [requestNote, setRequestNote] = useState("");
  const [confirmPublicFileExport, setConfirmPublicFileExport] = useState(false);
  const [requestErrorMessage, setRequestErrorMessage] = useState<string | null>(null);
  const actions = useActions();
  const handoffTextRef = useRef<HTMLElement | null>(null);
  const workspaceAssistant = useOptionalWorkspaceAssistantContext();
  const selectionItems = selectionItemsOverride ?? workspaceAssistant?.selectedEntities ?? [];

  const chatHandoff = useWorkspaceChatHandoff({
    navigate,
    friendsQueryEnabled: launchModal.isOpen && surface === "chat",
    onLaunchSuccess: launchModal.close,
  });

  const selectedFiles = useMemo(
    () =>
      selectionItems.flatMap((item) => {
        const entityType = item.entityType.trim().toLowerCase();
        if (entityType !== "file") {
          return [];
        }
        return [
          {
            entityId: item.entityId,
            label: selectionItemLabel(item),
          },
        ];
      }),
    [selectionItems],
  );

  useEffect(() => {
    if (selectedFiles.length === 0 || audience !== "everyone") {
      setConfirmPublicFileExport(false);
    }
  }, [audience, selectedFiles.length]);

  async function createRequest() {
    if (surface !== "request") {
      return;
    }
    setRequestErrorMessage(null);
    const content = requestNote.trim();
    if (content === "") {
      setRequestErrorMessage("Write the request before posting.");
      return;
    }
    const requestAudience = audience === "friend" ? "friend" : "everyone";
    if (requestAudience === "everyone" && selectedFiles.length > 0 && !confirmPublicFileExport) {
      setRequestErrorMessage("Confirm the public file sharing warning before posting this request.");
      return;
    }
    try {
      const result = (await actions.run({
        action: "center.workspace.requests.create",
        opts: {
          content,
          audience: requestAudience,
          selection: selectionItems.slice(0, 25),
          confirmPublicFileExport:
            requestAudience === "everyone" && selectedFiles.length > 0 ? confirmPublicFileExport : undefined,
        },
      })) as { request?: { id?: string } };
      const requestId = result.request?.id?.trim() ?? "";
      setAudience("everyone");
      setRequestNote("");
      setConfirmPublicFileExport(false);
      launchModal.close();
      const requestSearch = buildWorkspaceRequestsSearch({ requestId });
      navigate?.(buildWorkspaceChatsPath(), requestSearch || undefined);
    } catch (error) {
      setRequestErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }

  const launchDialog =
    surface === "chat" ? (
      <WorkspaceFormDialog
        open={launchModal.isOpen}
        onClose={() => {
          chatHandoff.setErrorMessage(null);
          launchModal.close();
        }}
        title="Handoff"
        panelStyle={{ maxWidth: "44rem", gap: "1rem" }}
        formStyle={{ gap: "1.05rem" }}
        defaultFocusRef={handoffTextRef}
        onSubmit={(event) => {
          event.preventDefault();
          void chatHandoff.createChat();
        }}
        submitLabel="Start chat"
        submitAppearance="primary"
        submitDisabled={chatHandoff.isPending}
      >
        <WorkspaceChatHandoffFormView
          layout="dialog"
          formStyle={undefined}
          humanRecipients={chatHandoff.humanRecipients}
          virtualRecipients={chatHandoff.virtualRecipients}
          modelRecipients={chatHandoff.modelRecipients}
          accessMode={chatHandoff.accessMode}
          onAccessModeChange={chatHandoff.setAccessMode}
          instructionsRef={handoffTextRef}
          note={chatHandoff.note}
          onNoteChange={chatHandoff.setNote}
          selectedRecipientId={chatHandoff.selectedRecipientId}
          onSelectRecipient={chatHandoff.setSelectedRecipientId}
          errorMessage={chatHandoff.errorMessage}
          selectionItems={chatHandoff.selectionItems}
          friendDisplayMode={chatHandoff.friendDisplayMode}
          isBusy={chatHandoff.isPending}
          submitButton="hidden"
          onSubmit={() => void chatHandoff.createChat()}
        />
      </WorkspaceFormDialog>
    ) : (
      <WorkspaceFormDialog
        open={launchModal.isOpen}
        onClose={() => {
          setRequestErrorMessage(null);
          launchModal.close();
        }}
        title={titleForSurface(surface)}
        description={descriptionForSurface(surface)}
        panelStyle={{
          maxWidth: "42rem",
          background: "rgb(15, 17, 21)",
          border: "1px solid var(--workspace-border-strong)",
          boxShadow: "0 32px 96px rgba(0, 0, 0, 0.62)",
        }}
        overlayStyle={{ background: "rgba(0, 0, 0, 0.68)" }}
        onSubmit={(event) => {
          event.preventDefault();
          void createRequest();
        }}
        submitLabel="Create request"
        submitDisabled={actions.isPending}
      >
        <>
          <WorkspaceHandoffSelectionPackage items={selectionItems} />
          <WorkspaceFormField label="Who should help?">
            <CenterSelect
              value={audience === "friend" ? "friend" : "everyone"}
              onChange={(value) => setAudience(value as LaunchAudience)}
              ariaLabel="Who should help?"
              options={[
                { value: "friend", label: "Ask a friend" },
                { value: "everyone", label: "Open request" },
              ]}
              fullWidth
            />
          </WorkspaceFormField>
          <WorkspaceFormField label="What needs doing?">
            <WorkspaceTextarea
              value={requestNote}
              onChange={(event) => setRequestNote(event.currentTarget.value)}
              placeholder="Clean up this doc, tighten the wording, sort the notes..."
              style={{ minHeight: "9rem" }}
            />
          </WorkspaceFormField>
          {audience === "everyone" && selectedFiles.length > 0 ? (
            <div style={calloutStyle}>
              <strong style={{ fontSize: "0.82rem", color: "var(--workspace-text)" }}>
                Sharing files publicly
              </strong>
              <span style={{ ...mutedStyle(), marginTop: 0, fontSize: "0.82rem" }}>
                You selected {selectedFiles.length} workspace file{selectedFiles.length === 1 ? "" : "s"}. Posting
                this request for everyone will make those files public and read-only while people help.
              </span>
              <label style={{ display: "grid", gap: "0.5rem" }}>
                <span style={{ ...mutedStyle(), marginTop: 0, fontSize: "0.8rem" }}>
                  Selected files: {selectedFiles.map((file) => file.label).join(", ")}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                  <input
                    type="checkbox"
                    checked={confirmPublicFileExport}
                    onChange={(event) => setConfirmPublicFileExport(event.currentTarget.checked)}
                  />
                  <span>I understand these files will be shared publicly as read-only files.</span>
                </span>
              </label>
            </div>
          ) : null}
          {requestErrorMessage ? (
            <WorkspaceErrorToast actionName="workspace.collaboration.request" message={requestErrorMessage} />
          ) : null}
        </>
      </WorkspaceFormDialog>
    );

  return (
    <>
      <WorkspaceButton
        type="button"
        appearance={appearance}
        size={resolvedSize}
        disabled={disabled}
        onClick={() => {
          if (surface === "request") {
            setRequestErrorMessage(null);
          } else {
            chatHandoff.setErrorMessage(null);
          }
          launchModal.open();
        }}
        icon={icon}
        title={buttonTitle ?? titleForSurface(surface)}
        aria-label={iconOnly ? buttonLabel : undefined}
      >
        {iconOnly ? null : buttonLabel}
      </WorkspaceButton>
      {launchDialog}
    </>
  );
}
