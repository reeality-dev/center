import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent as ReactFormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from "react";
import { FiMessageCircle, FiSend, FiTerminal, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  buildWorkspaceFilePath,
} from "./parseWorkspacePath.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  WorkspaceMessageComposer,
  type WorkspaceComposerAttachment,
  type WorkspaceComposerEntityAttachment,
  type WorkspaceComposerFileAttachment,
  type WorkspaceComposerSlashCommandAttachment,
} from "./WorkspaceMessageComposer.js";
import { DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL } from "./WorkspaceAgentModels.js";
import type { WorkspaceAssistantContextSnapshot } from "./WorkspaceAssistantContext.js";
import {
  buildWorkspaceEntityPath,
  normalizeWorkspaceEntityType,
  workspaceEntityTypeLabel,
} from "./workspaceEntityRegistry.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

function isWorkspaceMetaPressed(event: KeyboardEvent): boolean {
  return event.metaKey || event.getModifierState("Meta");
}

export type WorkspaceAgentPromptLaunchDetail = {
  title?: string;
  label?: string;
  initialMessage?: string;
  contextMessage?: string;
  workspaceContext?: WorkspaceAssistantContextSnapshot;
  sources?: Array<Record<string, unknown>>;
  related?: Array<{ entityType: string; entityId: string }>;
  messageMetadata?: Record<string, unknown>;
  inlineCanvasResult?: {
    canvasId?: string | null;
    flowPosition?: { x: number; y: number } | null;
    sourceNodeId?: string | null;
    label?: string | null;
  };
  toolNames?: string[];
  presetId?: string;
};

type AgentPromptFileListEntry = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded?: boolean;
  author?: string;
  updatedAt?: string;
};

type AgentPromptRelatedEntity = {
  entityType: string;
  entityId: string;
};

function isAgentPromptFileAttachment(attachment: WorkspaceComposerAttachment): attachment is WorkspaceComposerFileAttachment {
  return attachment.kind === "file" || attachment.kind == null;
}

function isAgentPromptEntityAttachment(attachment: WorkspaceComposerAttachment): attachment is WorkspaceComposerEntityAttachment {
  return attachment.kind === "entity";
}

function isAgentPromptSlashCommandAttachment(
  attachment: WorkspaceComposerAttachment,
): attachment is WorkspaceComposerSlashCommandAttachment {
  return attachment.kind === "slash-command";
}

function agentPromptAttachmentArtifacts(attachments: WorkspaceComposerAttachment[]): unknown[] {
  const fileAttachments = attachments.filter(isAgentPromptFileAttachment);
  const entityAttachments = attachments.filter(isAgentPromptEntityAttachment);
  if (fileAttachments.length === 0 && entityAttachments.length === 0) {
    return [];
  }
  return [
    {
      type: "entityCards",
      cards: [
        ...entityAttachments.map((attachment) => {
          const card = attachment.card;
          return {
            entity: {
              entityType: attachment.entity.entityType,
              entityId: attachment.entity.entityId,
            },
            rendererId: card?.rendererId ?? "center.workspace.entity.attachment",
            title: card?.title ?? (attachment.entity.title || `@${attachment.entity.handle}`),
            subtitle: card?.subtitle ?? `@${attachment.entity.handle}`,
            body: card?.body ?? attachment.entity.subtitle ?? attachment.entity.text ?? attachment.entity.path ?? "",
            status: card?.status,
            path: card?.path ?? attachment.entity.path,
            data: card?.data ?? {
              kind: attachment.entity.kind,
              handle: attachment.entity.handle,
              ...(attachment.entity.metadata ? { entityMetadata: attachment.entity.metadata } : {}),
            },
          };
        }),
        ...fileAttachments.map((attachment) => ({
          entity: {
            entityType: "center.file",
            entityId: attachment.id,
          },
          rendererId: "center.workspace.file.attachment",
          title: attachment.fileName,
          subtitle: attachment.contentType,
          status: `${Math.max(0, Math.round(attachment.size / 1024))} KB`,
          path: buildWorkspaceFilePath(attachment.id),
          data: {
            fileName: attachment.fileName,
            contentType: attachment.contentType,
            size: attachment.size,
            author: attachment.author,
            thumbnailFiles: [
              {
                id: attachment.id,
                fileName: attachment.fileName,
                contentType: attachment.contentType,
                size: attachment.size,
              },
            ],
          },
        })),
      ],
    },
  ];
}

function builtinEntityCardRendererId(entityType: string): string {
  const normalized = normalizeWorkspaceEntityType(entityType);
  if (normalized === "center.document" || normalized === "center.form" || normalized === "center.formSubmission") {
    return "builtin-entity-card-document";
  }
  if (normalized === "center.file" || normalized === "center.folder") {
    return "builtin-entity-card-file";
  }
  if (normalized === "center.asset") {
    return "builtin-entity-card-asset";
  }
  if (normalized === "center.canvas" || normalized === "center.canvasRevision") {
    return "builtin-entity-card-canvas";
  }
  if (normalized === "center.chat") {
    return "builtin-entity-card-chat";
  }
  if (normalized === "center.query" || normalized === "center.query.result") {
    return "builtin-entity-card-query";
  }
  if (normalized.startsWith("center.widget.")) {
    return "builtin-entity-card-widget";
  }
  if (normalized === "center.request") {
    return "builtin-entity-card-request";
  }
  return "builtin-entity-card";
}

function agentPromptLaunchEntityArtifacts(input: {
  related?: AgentPromptRelatedEntity[];
  workspaceContext?: WorkspaceAssistantContextSnapshot | null;
}): unknown[] {
  const related = input.related ?? [];
  if (related.length === 0) {
    return [];
  }
  const titleByEntityKey = new Map<string, string>();
  const route = input.workspaceContext?.route;
  const activeEntity = input.workspaceContext?.activeEntity;
  if (activeEntity && route?.title?.trim()) {
    titleByEntityKey.set(
      `${normalizeWorkspaceEntityType(activeEntity.entityType)}:${activeEntity.entityId}`,
      route.title.trim(),
    );
  }

  const seen = new Set<string>();
  const cards = related.flatMap((entity) => {
    const entityType = normalizeWorkspaceEntityType(entity.entityType);
    const entityId = entity.entityId.trim();
    const key = `${entityType}:${entityId}`;
    if (!entityId || seen.has(key)) {
      return [];
    }
    seen.add(key);
    const path = buildWorkspaceEntityPath({ entityType, entityId }) ?? undefined;
    const typeLabel = workspaceEntityTypeLabel(entityType);
    return [
      {
        entity: { entityType, entityId },
        rendererId: builtinEntityCardRendererId(entityType),
        title: titleByEntityKey.get(key) ?? typeLabel,
        subtitle: typeLabel,
        path,
        data: { source: "workspace.agent-prompt.launch" },
      },
    ];
  });

  return cards.length > 0
    ? [
        {
          type: "entityCards",
          cards,
        },
      ]
    : [];
}

function workspaceAgentPromptSubmitMessage(message: string, contextMessage?: string, attachments: WorkspaceComposerAttachment[] = []): string {
  const trimmedMessage = message.trim();
  const trimmedContext = contextMessage?.trim();
  const slashSections = attachments
    .filter(isAgentPromptSlashCommandAttachment)
    .map((attachment) => attachment.content.trim())
    .filter(Boolean);
  return [trimmedMessage, ...slashSections, trimmedContext ? `Context:\n${trimmedContext}` : ""]
    .filter((line) => line.trim() !== "")
    .join("\n\n");
}

export function WorkspaceAgentPromptDialog({
  open,
  launch,
  defaultWorkspaceContext,
  onClose,
}: {
  open: boolean;
  launch: WorkspaceAgentPromptLaunchDetail;
  defaultWorkspaceContext: WorkspaceAssistantContextSnapshot | null;
  onClose: () => void;
}) {
  const [message, setMessage] = useState(launch.initialMessage ?? "");
  const [model, setModel] = useState(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
  const [attachments, setAttachments] = useState<WorkspaceComposerAttachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const composerFocusKey = useId();
  const promptDialogRef = useRef<HTMLDivElement | null>(null);
  const label = launch.label?.trim() || "Ask";
  const filesQuery = useActionQuery<
    "center.workspace.files.list",
    Record<string, never>,
    { files?: AgentPromptFileListEntry[] }
  >("center.workspace.files.list", {}, { enabled: open });

  useEffect(() => {
    if (!open) {
      return;
    }
    setMessage(launch.initialMessage ?? "");
    setModel(DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL);
    setAttachments([]);
    setErrorText(null);
    setIsSubmitting(false);
  }, [launch, open]);

  const submit = useCallback(async (submittedMessage?: string) => {
    const draftMessage = typeof submittedMessage === "string" ? submittedMessage : message;
    const generatedSubmitMessage = workspaceAgentPromptSubmitMessage(draftMessage, launch.contextMessage, attachments);
    const submitMessage =
      generatedSubmitMessage.trim() ||
      (attachments.length > 0 ? "Use the attached workspace context." : "");
    if (submitMessage.trim() === "" || isSubmitting) {
      return;
    }
    const fileAttachments = attachments.filter(isAgentPromptFileAttachment);
    const entityAttachments = attachments.filter(isAgentPromptEntityAttachment);
    const launchArtifacts = agentPromptLaunchEntityArtifacts({
      related: launch.related,
      workspaceContext: launch.workspaceContext ?? defaultWorkspaceContext,
    });
    setIsSubmitting(true);
    setErrorText(null);
    try {
      const response = (await runAction({
        action: "center.workspace.assistant.send",
        opts: {
          message: submitMessage,
          model,
          presetId: launch.presetId ?? "workspace-api",
          toolNames: launch.toolNames,
          workspaceContext: launch.workspaceContext ?? defaultWorkspaceContext ?? undefined,
          sources: launch.sources ?? [],
          related: [
            ...(launch.related ?? []),
            ...entityAttachments.map((attachment) => ({
              entityType: attachment.entity.entityType,
              entityId: attachment.entity.entityId,
            })),
            ...fileAttachments.map((attachment) => ({
              entityType: "center.file",
              entityId: attachment.id,
            })),
          ],
          attachmentFileIds: fileAttachments.map((attachment) => attachment.id),
          entityAttachments: entityAttachments.map((attachment) => ({
            entityType: attachment.entity.entityType,
            entityId: attachment.entity.entityId,
            ...(attachment.transform ? { attachmentTransform: attachment.transform } : {}),
          })),
          artifacts: [...launchArtifacts, ...agentPromptAttachmentArtifacts(attachments)],
          messageMetadata: {
            ...(launch.messageMetadata ?? {}),
            composerAttachments: attachments.map((attachment) => ({
              id: attachment.id,
              kind: attachment.kind ?? "file",
            })),
          },
        },
      })) as { thread?: { id?: string; title?: string; status?: string; model?: string | null }; sid?: string; wsPath?: string } | undefined;
      const sessionId = response?.thread?.id?.trim();
      if (sessionId && launch.inlineCanvasResult) {
        window.dispatchEvent(
          new CustomEvent("center:canvas-agent-session-started", {
            detail: {
              sessionId,
              title: response?.thread?.title ?? submitMessage.slice(0, 80),
              status: response?.thread?.status,
              model: response?.thread?.model ?? model,
              assistantSid: response?.sid,
              assistantWsPath: response?.wsPath,
              inlineCanvasResult: launch.inlineCanvasResult,
            },
          }),
        );
      }
      onClose();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : String(error));
      setIsSubmitting(false);
    }
  }, [attachments, defaultWorkspaceContext, isSubmitting, launch, message, model, onClose]);

  const readPromptDialogMessage = useCallback(() => {
    const editor = promptDialogRef.current?.querySelector<HTMLElement>(".center-workspace-chat-composer-prosemirror");
    return editor?.innerText ?? message;
  }, [message]);

  const handlePromptDialogKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (
        event.repeat ||
        event.key !== "Enter" ||
        event.shiftKey ||
        (!isWorkspaceMetaPressed(event.nativeEvent) && !event.ctrlKey)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      void submit(readPromptDialogMessage());
    },
    [readPromptDialogMessage, submit],
  );

  const handlePromptDialogClickCapture = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      if (!target.closest("button[aria-label='Run agent prompt']")) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      void submit(readPromptDialogMessage());
    },
    [readPromptDialogMessage, submit],
  );

  const handlePromptDialogSubmitCapture = useCallback(
    (event: ReactFormEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      void submit(readPromptDialogMessage());
    },
    [readPromptDialogMessage, submit],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.repeat ||
        event.key !== "Enter" ||
        event.shiftKey ||
        (!isWorkspaceMetaPressed(event) && !event.ctrlKey)
      ) {
        return;
      }
      if (!(event.target instanceof Element)) {
        return;
      }
      const root = promptDialogRef.current;
      const eventRoot = event.target.closest<HTMLElement>("[data-workspace-agent-prompt-dialog]");
      if (!root || eventRoot !== root) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      void submit(readPromptDialogMessage());
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open, readPromptDialogMessage, submit]);

  const addAttachment = useCallback((attachment: WorkspaceComposerAttachment) => {
    setAttachments((current) => {
      const index = current.findIndex((entry) => entry.id === attachment.id);
      if (index === -1) {
        return [...current, attachment];
      }
      return current.map((entry, entryIndex) => (entryIndex === index ? attachment : entry));
    });
  }, []);

  const removeAttachment = useCallback((attachmentId: string) => {
    setAttachments((current) => current.filter((attachment) => attachment.id !== attachmentId));
  }, []);

  const attachFileIds = useCallback(
    (fileIds: string[]) => {
      const filesById = new Map((filesQuery.data?.files ?? []).map((file) => [file.id, file] as const));
      for (const fileId of fileIds) {
        const file = filesById.get(fileId);
        if (file) {
          addAttachment({
            id: file.id,
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
            uploaded: file.uploaded ?? true,
            author: file.author ?? "Workspace",
            ...(file.updatedAt ? { updatedAt: file.updatedAt } : {}),
            kind: "file",
          });
        }
      }
    },
    [addAttachment, filesQuery.data?.files],
  );

  return (
    <WorkspaceModalDialog
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      ariaLabel={launch.title?.trim() || "Agent prompt"}
      panelStyle={{
        width: "min(100%, 30rem)",
        maxWidth: "30rem",
        padding: "0.65rem",
        borderRadius: "0.55rem",
      }}
    >
      <div
        ref={promptDialogRef}
        data-workspace-agent-prompt-dialog=""
        onClickCapture={handlePromptDialogClickCapture}
        onKeyDownCapture={handlePromptDialogKeyDownCapture}
        onSubmitCapture={handlePromptDialogSubmitCapture}
        style={{ display: "grid", gap: "0.5rem" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <FiMessageCircle size={14} aria-hidden />
          <div style={{ minWidth: 0, flex: 1, fontSize: "0.78rem", fontWeight: 700 }}>{label}</div>
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close agent prompt"
            title="Close"
          >
            <FiX size={14} aria-hidden />
          </WorkspaceButton>
        </div>
        <WorkspaceMessageComposer
          value={message}
          model={model}
          attachments={attachments}
          mode="assistant"
          placeholder="Tell the agent what to do..."
          isSubmitting={isSubmitting}
          errorText={errorText}
          clearOnSubmit={false}
          submitAriaLabel="Run agent prompt"
          composerFocusKey={composerFocusKey}
          focusInsideModal
          onChange={setMessage}
          onModelChange={setModel}
          onSubmit={submit}
          onAddAttachment={addAttachment}
          onUpdateAttachment={addAttachment}
          onRemoveAttachment={removeAttachment}
          onAttachmentFileIds={attachFileIds}
        />
      </div>
    </WorkspaceModalDialog>
  );
}

export type WorkspaceCodexFeedbackRouteContext = {
  pathname: string;
  search?: string;
  href?: string;
  routeKind?: string;
  routeTitle?: string;
};

export function WorkspaceCodexFeedbackDialog({
  open,
  routeContext,
  onClose,
}: {
  open: boolean;
  routeContext: WorkspaceCodexFeedbackRouteContext;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setMessage("");
    setIsSubmitting(false);
    setErrorText(null);
  }, [open]);

  const submit = useCallback(async () => {
    const trimmed = message.trim();
    if (!trimmed || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    setErrorText(null);
    try {
      await runAction({
        action: "center.workspace.inAppFeedback.submit",
        opts: {
          message: trimmed,
          route: routeContext,
        },
      });
      onClose();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : String(error));
      setIsSubmitting(false);
    }
  }, [isSubmitting, message, onClose, routeContext]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (
        event.key !== "Enter" ||
        event.shiftKey ||
        (!isWorkspaceMetaPressed(event.nativeEvent) && !event.ctrlKey)
      ) {
        return;
      }
      event.preventDefault();
      void submit();
    },
    [submit],
  );

  return (
    <WorkspaceModalDialog
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      ariaLabel="Codex feedback"
      defaultFocusRef={textareaRef as RefObject<HTMLElement | null>}
      panelStyle={{
        width: "min(100%, 34rem)",
        maxWidth: "34rem",
        padding: "0.7rem",
        borderRadius: "0.55rem",
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        style={{ display: "grid", gap: "0.55rem" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <FiTerminal size={14} aria-hidden />
          <div style={{ minWidth: 0, flex: 1, fontSize: "0.78rem", fontWeight: 700 }}>Codex</div>
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close Codex feedback"
            title="Close"
          >
            <FiX size={14} aria-hidden />
          </WorkspaceButton>
        </div>
        <textarea
          ref={textareaRef}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Tell Codex what to fix..."
          disabled={isSubmitting}
          rows={7}
          style={{
            width: "100%",
            resize: "vertical",
            minHeight: "9rem",
            maxHeight: "42dvh",
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.45rem",
            background: "rgba(15, 23, 42, 0.72)",
            color: "var(--workspace-text)",
            padding: "0.65rem",
            font: "inherit",
            fontSize: "0.84rem",
            lineHeight: 1.45,
            outline: "none",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.5rem" }}>
          <WorkspaceButton
            type="submit"
            appearance="primary"
            size="sm"
            icon={<FiSend size={13} aria-hidden />}
            disabled={isSubmitting || message.trim() === ""}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
          >
            {isSubmitting ? "Sending" : "Send"}
          </WorkspaceButton>
        </div>
        <WorkspaceErrorToast actionName="workspace.codexFeedback" message={errorText} />
      </form>
    </WorkspaceModalDialog>
  );
}
