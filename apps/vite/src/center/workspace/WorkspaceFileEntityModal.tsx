import { useActionQuery, useActions } from "@center/center";
import {
  CENTER_IMAGE_DESCRIPTION_ENTITY_METADATA_KEY,
  getEntityMetadataStringValue,
} from "@center/center/workspace/workspaceEntityMetadata";
import {
  ProseMirrorEditorContent,
  ProseMirrorMarkdownTokenStyles,
  ProseMirrorStarterKit,
  createProseMirrorMarkdownHighlightExtension,
  useProseMirrorEditor,
} from "@center/prosemirror";
import { FiTrash2 } from "react-icons/fi";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceDocumentAttachmentsSection } from "./WorkspaceDocumentAttachments.js";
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
  type WorkspaceEntityModalEntity,
  useWorkspaceEntityModalRenderer,
} from "./WorkspaceEntityModal.js";
import { getWorkspaceEditorCursorOverlayPosition, type WorkspaceEditorOverlayPosition } from "./WorkspaceEditorOverlays.js";
import { WorkspaceEntityMetadataTable } from "./WorkspaceEntityMetadataTable.js";
import { WorkspaceFileTileVisual, isPreviewableMedia } from "./WorkspaceFileTileVisual.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { resolveWorkspaceHttpUrl } from "./workspaceHttpUrl.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { normalizeWorkspaceEntityType } from "./workspaceEntityRegistry.js";
import {
  completeWorkspaceSlashCommandInEditor,
  completedWorkspaceSlashCommandMatchKey,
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
import { useOptionalSelection } from "../visual-lab/selection.js";
import { useWorkspaceEditorUndoScope } from "./WorkspaceUndoContext.js";

export type WorkspaceFileEntityFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  entityMetadata?: unknown;
};

type WorkspaceAnnotationRecord = {
  id: string;
  body: { text: string; html?: string; kind?: string };
  position?: { kind: "point"; x: number; y: number; unit?: "fraction" } | null;
};

type WorkspaceAnnotationPayload = {
  annotations?: WorkspaceAnnotationRecord[];
};

type RenderedWorkspaceEntityCard = {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
};

type WorkspaceEntityCardsRenderPayload = {
  cards?: unknown[];
};

type WorkspaceFileDetailPayload = WorkspaceFileEntityFile & {
  uploaded?: boolean;
};

const mutedTextStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text-muted)",
  fontSize: "0.8rem",
  lineHeight: 1.45,
};

function splitFilePath(fileName: string): { base: string } {
  const normalized = fileName.trim();
  const parts = normalized.split("/").filter(Boolean);
  return { base: parts.at(-1) ?? normalized };
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  return target.isContentEditable || tagName === "input" || tagName === "textarea" || tagName === "select";
}

function normalizeRenderedWorkspaceEntityCard(card: unknown): RenderedWorkspaceEntityCard | null {
  if (!card || typeof card !== "object") return null;
  const rawCard = card as Record<string, unknown>;
  const title = typeof rawCard.title === "string" ? rawCard.title : "";
  if (!title.trim()) return null;
  return {
    title,
    body: typeof rawCard.body === "string" ? rawCard.body : undefined,
    data: rawCard.data && typeof rawCard.data === "object" && !Array.isArray(rawCard.data)
      ? (rawCard.data as Record<string, unknown>)
      : undefined,
  };
}

function fileFromCard(entity: WorkspaceEntityModalEntity, card: RenderedWorkspaceEntityCard | null): WorkspaceFileEntityFile | null {
  const data = card?.data;
  const fileName =
    typeof data?.fileName === "string" && data.fileName.trim()
      ? data.fileName
      : card?.title ?? entity.entityId;
  const contentType = typeof data?.contentType === "string" ? data.contentType : "";
  const size = typeof data?.size === "number" && Number.isFinite(data.size) ? data.size : 0;
  if (!entity.entityId.trim()) {
    return null;
  }
  return {
    id: entity.entityId,
    fileName,
    contentType,
    size,
    entityMetadata: data?.entityMetadata,
  };
}

function sectionTitle(label: string) {
  return (
    <div
      style={{
        color: "var(--workspace-text-muted)",
        fontSize: "0.68rem",
        fontWeight: 760,
        letterSpacing: 0,
        textTransform: "uppercase",
      }}
    >
      {label}
    </div>
  );
}

function annotationBodyHtml(annotation: WorkspaceAnnotationRecord): string {
  return annotation.body.html?.trim() || `<p>${escapeHtml(annotation.body.text)}</p>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

type AnnotationEntityMentionState = {
  match: WorkspaceEntityMentionMatch;
  position: WorkspaceEditorOverlayPosition;
};

type AnnotationSlashCommandState = {
  match: WorkspaceSlashCommandMatch;
  position: WorkspaceEditorOverlayPosition;
};

function WorkspaceAnnotationRichEditor({
  value,
  onChange,
  onSubmit,
  onCancel,
  disabled,
}: {
  value: string;
  onChange: (html: string, text: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  disabled: boolean;
}) {
  const editorFrameRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const entityReferenceHighlight = useWorkspaceEntityReferenceHighlight();
  useWorkspaceEntityReferenceStyles();
  const { commands: slashCommands } = useWorkspaceSlashCommands({ enabled: !disabled, includeSearch: true });
  const slashCommandHighlight = useWorkspaceSlashCommandHighlight(slashCommands);
  const [entityMentionState, setEntityMentionState] = useState<AnnotationEntityMentionState | null>(null);
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(entityMentionState?.match.query ?? null);
  const [visibleEntityReferences, setVisibleEntityReferences] = useState<WorkspaceEntityReference[]>([]);
  const [slashCommandState, setSlashCommandState] = useState<AnnotationSlashCommandState | null>(null);
  const [selectedSlashCommandIndex, setSelectedSlashCommandIndex] = useState(0);
  const [dismissedSlashCommandKey, setDismissedSlashCommandKey] = useState<string | null>(null);
  const visibleSlashCommands = useMemo(
    () => filterWorkspaceSlashCommands(slashCommands, slashCommandState?.match ?? null, 8),
    [slashCommandState?.match, slashCommands],
  );
  const markdownHighlight = useMemo(() => createProseMirrorMarkdownHighlightExtension(), []);
  const editor = useProseMirrorEditor({
    extensions: [
      ProseMirrorStarterKit,
      markdownHighlight,
      WorkspaceEntityReferenceMark,
      entityReferenceHighlight.extension,
      slashCommandHighlight.extension,
    ],
    content: value || "<p></p>",
    editable: !disabled,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "center-workspace-annotation-editor ProseMirror",
        "aria-label": "Comment",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML(), currentEditor.getText({ blockSeparator: "\n" }));
    },
  });
  useWorkspaceEditorUndoScope({
    id: "workspace.file.annotation-editor",
    label: "file annotation",
    editor,
    readOnly: disabled,
    priority: 140,
  });

  const refreshMenus = useCallback(() => {
    if (!editor || !editorFrameRef.current || disabled) {
      setEntityMentionState(null);
      setSlashCommandState(null);
      return;
    }
    const entityMatch = readWorkspaceEntityMentionMatch(editor);
    const entityPosition = entityMatch
      ? getWorkspaceEditorCursorOverlayPosition(editor, editorFrameRef.current, entityMenuRef.current)
      : null;
    setEntityMentionState(entityMatch && entityPosition ? { match: entityMatch, position: entityPosition } : null);

    const slashMatch = readWorkspaceSlashCommandMatchFromState(editor.state);
    if (!slashMatch) {
      setDismissedSlashCommandKey(null);
      setSlashCommandState(null);
      return;
    }
    const slashKey = workspaceSlashCommandMatchKey(slashMatch);
    if (slashKey === dismissedSlashCommandKey || filterWorkspaceSlashCommands(slashCommands, slashMatch, 8).length === 0) {
      setSlashCommandState(null);
      return;
    }
    const slashPosition = getWorkspaceEditorCursorOverlayPosition(editor, editorFrameRef.current, slashMenuRef.current);
    setSlashCommandState(slashPosition ? { match: slashMatch, position: slashPosition } : null);
  }, [disabled, dismissedSlashCommandKey, editor, slashCommands]);

  const dismissSlashMenu = useCallback(() => {
    if (slashCommandState) {
      setDismissedSlashCommandKey(workspaceSlashCommandMatchKey(slashCommandState.match));
    }
    setSlashCommandState(null);
  }, [slashCommandState]);
  useDismissWorkspaceSlashCommandMenu({
    open: slashCommandState != null,
    menuRef: slashMenuRef,
    onDismiss: dismissSlashMenu,
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    slashCommandHighlight.refresh(editor);
  }, [editor, slashCommandHighlight, slashCommands]);

  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", refreshMenus);
    editor.on("selectionUpdate", refreshMenus);
    editor.on("focus", refreshMenus);
    window.addEventListener("resize", refreshMenus);
    refreshMenus();
    return () => {
      editor.off("transaction", refreshMenus);
      editor.off("selectionUpdate", refreshMenus);
      editor.off("focus", refreshMenus);
      window.removeEventListener("resize", refreshMenus);
    };
  }, [editor, refreshMenus]);

  useEffect(() => {
    if (!editor || disabled) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      editor.chain().focus().run();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [disabled, editor]);

  const insertEntityReference = useCallback(
    (entity: WorkspaceEntityReference) => {
      if (!editor || !entityMentionState) return;
      insertWorkspaceEntityReferenceInEditor({ editor, match: entityMentionState.match, entity });
      setEntityMentionState(null);
    },
    [editor, entityMentionState],
  );

  const selectSlashCommand = useCallback(
    (command: WorkspaceSlashCommandEntry) => {
      if (!editor || !slashCommandState) return;
      const completed = completeWorkspaceSlashCommandInEditor({
        editor,
        match: slashCommandState.match,
        command,
      });
      if (!completed) return;
      setDismissedSlashCommandKey(completedWorkspaceSlashCommandMatchKey({ from: completed.from, command }));
      setSlashCommandState(null);
      setSelectedSlashCommandIndex(0);
    },
    [editor, slashCommandState],
  );

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (entityMentionState) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) => index + 1);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        entityMentionMenu.setSelectedIndex((index) => Math.max(0, index - 1));
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        const selected = visibleEntityReferences[entityMentionMenu.selectedIndex] ?? visibleEntityReferences[0];
        if (selected) {
          event.preventDefault();
          insertEntityReference(selected);
          return;
        }
      }
    }
    if (slashCommandState && visibleSlashCommands.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedSlashCommandIndex((index) => (index + 1) % visibleSlashCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedSlashCommandIndex((index) => (index - 1 + visibleSlashCommands.length) % visibleSlashCommands.length);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        event.preventDefault();
        const selected = visibleSlashCommands[selectedSlashCommandIndex] ?? visibleSlashCommands[0];
        if (selected) selectSlashCommand(selected);
        return;
      }
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <div ref={editorFrameRef} onKeyDownCapture={handleKeyDown} style={{ display: "grid", gap: "0.35rem", minWidth: 0 }}>
      {slashCommandState && visibleSlashCommands.length > 0 ? (
        <WorkspaceSlashCommandMenu
          position={slashCommandState.position}
          commands={visibleSlashCommands}
          selectedIndex={selectedSlashCommandIndex}
          menuRef={slashMenuRef}
          onHover={setSelectedSlashCommandIndex}
          onSelect={selectSlashCommand}
        />
      ) : null}
      <WorkspaceEntityReferenceMenu
        query={entityMentionState?.match.query ?? ""}
        open={entityMentionState != null}
        selectedIndex={entityMentionMenu.selectedIndex}
        anchor={entityMentionState?.position ?? null}
        menuRef={entityMenuRef}
        onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
        onEntitiesChange={setVisibleEntityReferences}
        onSelect={insertEntityReference}
      />
      <div
        style={{
          minHeight: "5.75rem",
          maxHeight: "14rem",
          overflowY: "auto",
          background: "transparent",
          color: "#e2e8f0",
        }}
      >
        <ProseMirrorMarkdownTokenStyles />
        <ProseMirrorEditorContent editor={editor} />
      </div>
    </div>
  );
}

function WorkspaceFileAnnotationImage({
  file,
  url,
  annotations,
  contractSessionId,
  onChange,
}: {
  file: WorkspaceFileEntityFile;
  url: string;
  annotations: readonly WorkspaceAnnotationRecord[];
  contractSessionId?: string | null;
  onChange: () => void;
}) {
  const selection = useOptionalSelection();
  const actions = useActions();
  const imageFrameRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActiveTool, setFallbackActiveTool] = useState<"pointer" | "annotation">("pointer");
  const [draftPosition, setDraftPosition] = useState<{ x: number; y: number } | null>(null);
  const [draftBodyHtml, setDraftBodyHtml] = useState("<p></p>");
  const [draftBodyText, setDraftBodyText] = useState("");
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState<string | null>(null);
  const activeTool = selection?.activeTool ?? fallbackActiveTool;
  const setActiveTool = selection?.setActiveTool ?? setFallbackActiveTool;
  const isAnnotationToolActive = activeTool === "annotation";

  useEffect(() => {
    setDraftPosition(null);
    setDraftBodyHtml("<p></p>");
    setDraftBodyText("");
    setHoveredAnnotationId(null);
  }, [activeTool, file.id]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) {
        return;
      }
      if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        setActiveTool("annotation");
        return;
      }
      if (event.key === "v" || event.key === "V") {
        event.preventDefault();
        setActiveTool("pointer");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setActiveTool]);

  function pointFromImageEvent(event: MouseEvent<HTMLDivElement>): { x: number; y: number } | null {
    const target = event.target;
    if (target instanceof Element && target.closest("[data-annotation-ui='true']")) {
      return null;
    }
    const rect = imageFrameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function startAnnotationDraft(event: MouseEvent<HTMLDivElement>) {
    if (!isAnnotationToolActive) {
      return;
    }
    const point = pointFromImageEvent(event);
    if (!point) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setDraftPosition(point);
    setDraftBodyHtml("<p></p>");
    setDraftBodyText("");
  }

  function closeAnnotationDraft() {
    setDraftPosition(null);
    setDraftBodyHtml("<p></p>");
    setDraftBodyText("");
  }

  function handleDraftKeyDownCapture(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      closeAnnotationDraft();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      submitAnnotationDraft();
    }
  }

  function submitAnnotationDraft() {
    const text = draftBodyText.replace(/\s+/g, " ").trim();
    if (!text || !draftPosition || actions.isPending) {
      return;
    }
    void actions.run({
      action: "center.workspace.annotations.create",
      opts: {
        target: { entityType: "center.file", entityId: file.id },
        body: {
          html: draftBodyHtml,
          text,
        },
        position: {
          kind: "point",
          x: draftPosition.x,
          y: draftPosition.y,
        },
        contractSessionId: contractSessionId ?? undefined,
      },
    }).then(() => {
      setDraftPosition(null);
      setDraftBodyHtml("<p></p>");
      setDraftBodyText("");
      onChange();
    });
  }

  function deleteAnnotation(annotation: WorkspaceAnnotationRecord) {
    if (actions.isPending) {
      return;
    }
    void actions.run({
      action: "center.workspace.annotations.delete",
      opts: {
        annotationId: annotation.id,
        contractSessionId: contractSessionId ?? undefined,
      },
    }).then(() => {
      setHoveredAnnotationId((current) => (current === annotation.id ? null : current));
      onChange();
    });
  }

  function keepAnnotationPopoverFocused(event: ReactFocusEvent<HTMLDivElement>, annotationId: string) {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }
    setHoveredAnnotationId((current) => (current === annotationId ? null : current));
  }

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: "0.75rem",
        background: "rgba(15, 23, 42, 0.35)",
      }}
    >
      <div
        ref={imageFrameRef}
        onClick={startAnnotationDraft}
        data-annotation-surface="true"
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          minWidth: 0,
          minHeight: 0,
          cursor: isAnnotationToolActive ? "crosshair" : "default",
        }}
      >
        <img
          src={url}
          alt={splitFilePath(file.fileName).base || file.fileName}
          draggable={false}
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "contain",
            userSelect: "none",
          }}
        />
        {annotations.map((annotation, index) => {
          const position = annotation.position;
          if (!position) {
            return null;
          }
          const isHovered = hoveredAnnotationId === annotation.id;
          return (
            <div
              key={annotation.id}
              data-annotation-ui="true"
              onMouseEnter={() => setHoveredAnnotationId(annotation.id)}
              onMouseMove={() => setHoveredAnnotationId(annotation.id)}
              onMouseOver={() => setHoveredAnnotationId(annotation.id)}
              onMouseLeave={() => setHoveredAnnotationId(null)}
              onFocusCapture={() => setHoveredAnnotationId(annotation.id)}
              onBlurCapture={(event) => keepAnnotationPopoverFocused(event, annotation.id)}
              style={{
                position: "absolute",
                left: `${position.x * 100}%`,
                top: `${position.y * 100}%`,
                transform: "translate(-50%, -50%)",
                zIndex: 2,
              }}
            >
              <button
                type="button"
                aria-label={`Annotation ${index + 1}`}
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: "1.45rem",
                  height: "1.45rem",
                  borderRadius: "999px",
                  border: "1px solid rgba(15, 23, 42, 0.65)",
                  background: "#f8fafc",
                  color: "#0f172a",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  lineHeight: 1,
                  boxShadow: "0 0 0 2px rgba(34, 211, 238, 0.55), 0 8px 18px rgba(0, 0, 0, 0.38)",
                  cursor: "default",
                }}
              >
                {index + 1}
              </button>
              {isHovered ? (
                <div
                  role="dialog"
                  aria-label={`Annotation ${index + 1} comment`}
                  style={{
                    position: "absolute",
                    left: "50%",
                    bottom: "calc(100% + 0.45rem)",
                    transform: "translateX(-50%)",
                    width: "min(16rem, 72vw)",
                    maxWidth: "16rem",
                    border: "1px solid rgba(148, 163, 184, 0.24)",
                    borderRadius: "0.35rem",
                    background: "rgba(15, 23, 42, 0.96)",
                    color: "#e2e8f0",
                    padding: "0.45rem 0.55rem",
                    fontSize: "0.78rem",
                    lineHeight: 1.4,
                    boxShadow: "0 14px 30px rgba(0, 0, 0, 0.38)",
                    pointerEvents: "auto",
                    zIndex: 3,
                  }}
                >
                  <button
                    type="button"
                    aria-label={`Delete annotation ${index + 1}`}
                    title="Delete annotation"
                    disabled={actions.isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      deleteAnnotation(annotation);
                    }}
                    style={{
                      position: "absolute",
                      top: "0.3rem",
                      right: "0.3rem",
                      display: "grid",
                      placeItems: "center",
                      width: "1.45rem",
                      height: "1.45rem",
                      border: "1px solid rgba(248, 113, 113, 0.34)",
                      borderRadius: "999px",
                      background: "rgba(127, 29, 29, 0.72)",
                      color: "#fecaca",
                      cursor: actions.isPending ? "wait" : "pointer",
                    }}
                  >
                    <FiTrash2 size={12} aria-hidden />
                  </button>
                  <div
                    className="center-workspace-annotation-rich-content"
                    style={{ paddingRight: "1.8rem" }}
                    dangerouslySetInnerHTML={{ __html: annotationBodyHtml(annotation) }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
        {draftPosition ? (
          <div
            data-annotation-ui="true"
            data-workspace-escape-scope="annotation-draft"
            onKeyDownCapture={handleDraftKeyDownCapture}
            style={{
              position: "absolute",
              left: `${draftPosition.x * 100}%`,
              top: `${draftPosition.y * 100}%`,
              transform: "translate(-0.75rem, -0.75rem)",
              zIndex: 4,
              width: "min(17rem, 74vw)",
              margin: 0,
              padding: 0,
              border: 0,
              background: "transparent",
              boxShadow: "none",
            }}
          >
            <WorkspaceAnnotationRichEditor
              value={draftBodyHtml}
              disabled={actions.isPending}
              onChange={(html, text) => {
                setDraftBodyHtml(html);
                setDraftBodyText(text);
              }}
              onSubmit={submitAnnotationDraft}
              onCancel={closeAnnotationDraft}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function WorkspaceFileEntitySurface({
  entity,
  file: initialFile,
  text,
  contractSessionId,
  headerEnd,
  navigate = () => {},
  search = "",
}: {
  entity: WorkspaceEntityModalEntity;
  file?: WorkspaceFileEntityFile | null;
  text?: string;
  contractSessionId?: string | null;
  headerEnd?: ReactNode;
  navigate?: (pathname: string, search?: string) => void;
  search?: string;
}) {
  const session = useCenterSession();
  const cardQuery = useActionQuery<
    "center.workspace.entityReferences.renderCards",
    { entities: { entityType: string; entityId: string; revisionId?: string }[] },
    WorkspaceEntityCardsRenderPayload
  >(
    "center.workspace.entityReferences.renderCards",
    {
      entities: [entity],
    },
    {
      enabled: entity.entityId.trim() !== "" && initialFile == null,
      staleTime: 20 * 1000,
      retry: false,
    },
  );
  const card = useMemo(
    () => normalizeRenderedWorkspaceEntityCard(cardQuery.data?.cards?.[0]),
    [cardQuery.data?.cards],
  );
  const needsCanonicalFile =
    initialFile == null ||
    initialFile.entityMetadata == null;
  const fileDetailQuery = useActionQuery<
    "center.workspace.files.get",
    { fileId: string; contractSessionId?: string },
    WorkspaceFileDetailPayload
  >(
    "center.workspace.files.get",
    { fileId: entity.entityId, contractSessionId: contractSessionId ?? undefined },
    {
      enabled:
        session.isAuthReady &&
        session.isAuthenticated &&
        entity.entityId.trim() !== "" &&
        needsCanonicalFile,
      staleTime: 20 * 1000,
      retry: false,
    },
  );
  const file = fileDetailQuery.data ?? initialFile ?? fileFromCard(entity, card);
  const contentType = file?.contentType.trim().toLowerCase() ?? "";
  const isImage = contentType.startsWith("image/");
  const isVideo = contentType.startsWith("video/");
  const previewable = file ? isPreviewableMedia(file) : false;
  const previewFileId = file?.id.trim() ?? "";
  const signedUrlQueryOpts = useMemo(
    () => ({ fileId: previewFileId, contractSessionId: contractSessionId ?? undefined }),
    [contractSessionId, previewFileId],
  );
  const signedUrlQuery = useActionQuery<
    "center.workspace.files.previewSignedUrl",
    { fileId: string; contractSessionId?: string },
    { url: string }
  >(
    "center.workspace.files.previewSignedUrl",
    signedUrlQueryOpts,
    {
      enabled:
        session.isAuthReady &&
        session.isAuthenticated &&
        file != null &&
        previewable &&
        previewFileId !== "",
      staleTime: 4 * 60 * 1000,
      retry: false,
    },
  );
  const signedPreviewUrl = resolveWorkspaceHttpUrl(signedUrlQuery.data?.url);
  const signedPreviewLoading = previewable && previewFileId !== "" && !signedPreviewUrl && signedUrlQuery.isFetching;
  const annotationsQuery = useActionQuery<
    "center.workspace.annotations.list",
    { target: { entityType: string; entityId: string }; contractSessionId?: string },
    WorkspaceAnnotationPayload
  >(
    "center.workspace.annotations.list",
    {
      target: { entityType: "center.file", entityId: file?.id ?? "" },
      contractSessionId: contractSessionId ?? undefined,
    },
    {
      enabled:
        session.isAuthReady &&
        session.isAuthenticated &&
        file != null &&
        isImage &&
        file.id.trim() !== "",
      staleTime: 20 * 1000,
      retry: false,
    },
  );
  const annotations = annotationsQuery.data?.annotations?.filter((annotation) => annotation.position?.kind === "point") ?? [];

  if (!file && cardQuery.isLoading) {
    return <WorkspaceInlineLoading label="Loading file" style={{ margin: "0.75rem" }} />;
  }

  if (!file) {
    return <p style={{ ...mutedTextStyle, padding: "0.75rem" }}>File not found.</p>;
  }

  const baseName = splitFilePath(file.fileName).base || file.fileName;
  const description =
    text ??
    card?.body ??
    getEntityMetadataStringValue(file.entityMetadata, CENTER_IMAGE_DESCRIPTION_ENTITY_METADATA_KEY) ??
    "";

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        minHeight: 0,
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <style>{`
        .center-workspace-annotation-editor {
          min-height: 5.75rem;
          max-height: 14rem;
          overflow-y: auto;
          margin: 0;
          padding: 0.45rem 0.5rem;
          border: 0;
          border-radius: 0.35rem;
          background: rgba(2, 6, 23, 0.88);
          color: var(--workspace-text);
          font: inherit;
          font-size: 0.84rem;
          line-height: 1.45;
          outline: none;
          box-shadow: none;
        }
        .center-workspace-annotation-editor.ProseMirror-focused,
        .center-workspace-annotation-editor:focus,
        .center-workspace-annotation-editor:focus-visible {
          outline: none;
          box-shadow: none;
        }
        .center-workspace-annotation-editor p {
          margin: 0 0 0.35rem;
        }
        .center-workspace-annotation-editor p:last-child {
          margin-bottom: 0;
        }
        .center-workspace-annotation-rich-content {
          min-width: 0;
          color: inherit;
          font-size: inherit;
          line-height: 1.45;
        }
        .center-workspace-annotation-rich-content p {
          margin: 0 0 0.35rem;
        }
        .center-workspace-annotation-rich-content p:last-child {
          margin-bottom: 0;
        }
        .center-workspace-annotation-rich-content ul,
        .center-workspace-annotation-rich-content ol {
          margin: 0.2rem 0 0.35rem 1.1rem;
          padding: 0;
        }
        .center-workspace-annotation-rich-content blockquote {
          margin: 0.25rem 0;
          padding-left: 0.65rem;
          border-left: 2px solid rgba(148, 163, 184, 0.42);
          color: var(--workspace-text-muted);
        }
        .center-workspace-annotation-rich-content pre {
          margin: 0.25rem 0;
          overflow-x: auto;
          border-radius: 0.3rem;
          background: rgba(2, 6, 23, 0.72);
          padding: 0.45rem;
        }
        .center-workspace-file-modal-image-layout {
          display: flex !important;
          flex-direction: row !important;
          min-height: 0;
          overflow: hidden !important;
        }
        .center-workspace-file-modal-preview {
          flex: 1 1 auto;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
          border-right: 1px solid var(--workspace-border);
        }
        .center-workspace-file-modal-image-layout .center-workspace-file-modal-details {
          flex: 0 0 clamp(15rem, 28vw, 20rem);
          display: flex !important;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
          border-top: 0 !important;
        }
        .center-workspace-file-modal-details-scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        @media (max-width: 820px) {
          .center-workspace-file-modal-image-layout {
            flex-direction: column !important;
          }
          .center-workspace-file-modal-preview {
            flex: 1 1 auto;
            border-right: 0;
            border-bottom: 1px solid var(--workspace-border);
          }
          .center-workspace-file-modal-image-layout .center-workspace-file-modal-details {
            flex: 0 0 min(38vh, 22rem);
          }
        }
      `}</style>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.45rem",
          padding: "0.55rem 0.65rem",
          borderBottom: "1px solid var(--workspace-border)",
          flexShrink: 0,
        }}
      >
        <span
          title={file.fileName}
          style={{
            flex: "1 1 10rem",
            minWidth: 0,
            color: "var(--workspace-text)",
            fontSize: "0.9rem",
            fontWeight: 760,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {baseName}
        </span>
        <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.76rem" }}>
          {file.contentType || "File"} / {formatBytes(file.size)}
        </span>
        {headerEnd}
      </div>
      <div
        className={isImage ? "center-workspace-file-modal-image-layout" : undefined}
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflowY: isImage ? "hidden" : "auto",
        }}
      >
        {signedPreviewLoading ? (
          <div
            className="center-workspace-file-modal-preview"
            style={{ display: "grid", minHeight: "18rem", placeItems: "center" }}
          >
            <WorkspaceInlineLoading label="Loading preview" />
          </div>
        ) : signedUrlQuery.isError && !signedPreviewUrl ? (
          <WorkspaceErrorToast actionName="workspace.files.preview" message="Preview unavailable." />
        ) : signedPreviewUrl && isImage ? (
          <div className="center-workspace-file-modal-preview" style={{ display: "flex", minHeight: 0 }}>
            <WorkspaceFileAnnotationImage
              file={file}
              url={signedPreviewUrl}
              annotations={annotations}
              contractSessionId={contractSessionId}
              onChange={() => void annotationsQuery.refetch()}
            />
          </div>
        ) : signedPreviewUrl && isVideo ? (
          <div
            className="center-workspace-file-modal-preview"
            style={{
              minHeight: "18rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.65rem",
              background: "rgba(15, 23, 42, 0.35)",
            }}
          >
            <video
              src={signedPreviewUrl}
              controls
              playsInline
              preload="metadata"
              style={{ maxWidth: "100%", maxHeight: "min(68vh, 42rem)" }}
            />
          </div>
        ) : (
          <div
            className="center-workspace-file-modal-preview"
            style={{ minHeight: "18rem", borderBottom: "1px solid var(--workspace-border)" }}
          >
            <WorkspaceFileTileVisual
              fileId={file.id}
              fileName={file.fileName}
              contentType={file.contentType}
              size={file.size}
              iconScale={2.2}
              isAuthReady={session.isAuthReady}
              isAuthenticated={session.isAuthenticated}
              frame="bare"
              mediaFit="contain"
            />
          </div>
        )}
        <div
          className="center-workspace-file-modal-details"
          style={{
            borderTop: "1px solid var(--workspace-border)",
            background: "var(--workspace-panel)",
          }}
        >
          <div
            className="center-workspace-file-modal-details-scroll"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.7rem",
              padding: "0.75rem",
            }}
          >
            {description ? (
              <section style={{ display: "grid", gap: "0.35rem", flexShrink: 0 }}>
                {sectionTitle("Description")}
                <p style={{ margin: 0, color: "var(--workspace-text)", fontSize: "0.82rem", lineHeight: 1.48 }}>
                  {description}
                </p>
              </section>
            ) : null}
            <section style={{ display: "grid", gap: "0.35rem", flexShrink: 0 }}>
              {sectionTitle("Metadata")}
              {fileDetailQuery.isLoading && file.entityMetadata == null ? (
                <WorkspaceInlineLoading label="Loading metadata" style={{ margin: 0 }} />
              ) : (
                <WorkspaceEntityMetadataTable metadata={file.entityMetadata} limit={12} />
              )}
            </section>
            {isImage ? (
              <section style={{ display: "grid", gap: "0.45rem", flexShrink: 0 }}>
                {sectionTitle("Comments")}
                {annotationsQuery.isLoading ? (
                  <p style={mutedTextStyle}>Loading comments...</p>
                ) : annotationsQuery.isError ? (
                  <WorkspaceErrorToast actionName="workspace.files.comments" message="Comments unavailable." />
                ) : annotations.length === 0 ? (
                  <p style={mutedTextStyle}>No comments yet.</p>
                ) : (
                  <ol
                    style={{
                      display: "grid",
                      gap: "0.4rem",
                      margin: 0,
                      padding: 0,
                      listStyle: "none",
                    }}
                  >
                    {annotations.map((annotation, index) => (
                      <li
                        key={annotation.id}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1.45rem minmax(0, 1fr)",
                          gap: "0.45rem",
                          alignItems: "start",
                          color: "var(--workspace-text)",
                          fontSize: "0.82rem",
                          lineHeight: 1.45,
                        }}
                      >
                        <span
                          style={{
                            display: "grid",
                            placeItems: "center",
                            width: "1.35rem",
                            height: "1.35rem",
                            borderRadius: "999px",
                            background: "rgba(34, 211, 238, 0.14)",
                            color: "#67e8f9",
                            fontSize: "0.7rem",
                            fontWeight: 800,
                          }}
                        >
                          {index + 1}
                        </span>
                        <div style={{ display: "grid", gap: "0.45rem", minWidth: 0 }}>
                          <div
                            className="center-workspace-annotation-rich-content"
                            dangerouslySetInnerHTML={{ __html: annotationBodyHtml(annotation) }}
                          />
                          <WorkspaceDocumentAttachmentsSection
                            documentId={annotation.id}
                            readOnly={false}
                            navigate={navigate}
                            search={search}
                          >
                            <div
                              style={{
                                width: "100%",
                                minHeight: "2.25rem",
                                display: "grid",
                                placeItems: "center",
                                border: "1px dashed rgba(148, 163, 184, 0.26)",
                                borderRadius: "0.3rem",
                                color: "var(--workspace-text-muted)",
                                fontSize: "0.74rem",
                              }}
                            >
                              Drop attachments here
                            </div>
                          </WorkspaceDocumentAttachmentsSection>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceFileEntityModalRenderer() {
  useWorkspaceEntityModalRenderer(
    "center.file",
    useCallback((context) => {
      if (normalizeWorkspaceEntityType(context.entity.entityType) !== "center.file") {
        return null;
      }
      return {
        title: "File",
        ariaLabel: "File",
        panelStyle: {
          width: "min(98vw, 92rem)",
          maxWidth: "92rem",
          height: "min(94vh, 58rem)",
          borderRadius: "0.85rem",
        },
        body: (
          <WorkspaceFileEntitySurface
            entity={context.entity}
            navigate={context.navigate}
            search={typeof window === "undefined" ? "" : window.location.search}
          />
        ),
      };
    }, []),
  );
  return null;
}
