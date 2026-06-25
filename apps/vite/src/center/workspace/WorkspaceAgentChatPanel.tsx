import { type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type WheelEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FaChevronLeft, FaChevronRight, FaPaperPlane } from "react-icons/fa";
import { FiAlertCircle, FiCheck, FiTool } from "react-icons/fi";

import "./WorkspaceAgentChatPanel.css";
import {
  WorkspaceEntityReferenceMenu,
  replaceTextareaEntityMention,
  useTextareaEntityMention,
  useWorkspaceEntityReferenceMenuState,
  useWorkspaceEntityReferenceStyles,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityReferences.js";
import { useWorkspaceSlashCommandStyles } from "./WorkspaceSlashCommands.js";
import { WORKSPACE_AGENT_COMPOSER_MODELS } from "./WorkspaceAgentModels.js";
import { CenterSelect } from "./WorkspaceUiPrimitives.js";

export type AgentChatMessageRole = "user" | "assistant";

export type AgentChatToolCall = {
  requestId: string;
  name: string;
  status: "running" | "completed" | "error";
  input?: unknown;
  output?: unknown;
  error?: unknown;
};

export type AgentChatMessage = {
  id: string;
  role: AgentChatMessageRole;
  text: string;
  createdAt?: Date | string;
  artifacts?: unknown[];
  toolCalls?: AgentChatToolCall[];
};

type AgentChatSubagentSummary = {
  kind: string;
  objective?: string;
  status: string;
  finalText?: string;
  messages: Array<{ role: string; text: string }>;
};

export type AgentChatThread = {
  id: string;
  title: string;
  preview?: string;
  updatedAt?: Date | string;
};

export type AgentChatPanelProps = {
  title?: string;
  headerActions?: ReactNode;
  threads?: AgentChatThread[];
  activeThreadId?: string | null;
  onSelectThread?: (threadId: string) => void;
  messages: AgentChatMessage[];
  pendingUserMessage?: AgentChatMessage | null;
  streamingText?: string;
  streamingToolCalls?: AgentChatToolCall[];
  isStreaming?: boolean;
  inputDisabled?: boolean;
  inputPlaceholder?: string;
  composerSize?: "default" | "compact";
  fontScale?: number;
  messagesClassName?: string;
  onMessagesWheelCapture?: (event: WheelEvent<HTMLDivElement>) => void;
  scrollStateKey?: string;
  model?: string;
  onModelChange?: (model: string) => void;
  hideHeader?: boolean;
  hideComposer?: boolean;
  emptyState?: ReactNode;
  onSubmit: (message: string) => void;
  defaultThreadsOpen?: boolean;
  renderMessageExtras?: (message: AgentChatMessage) => ReactNode;
};

function isNearBottom(container: HTMLDivElement | null): boolean {
  if (!container) return true;
  const distanceFromBottom = container.scrollHeight - container.clientHeight - container.scrollTop;
  return distanceFromBottom < 96;
}

type AgentChatScrollSnapshot = {
  scrollTop: number;
  autoFollow: boolean;
};

const agentChatScrollSnapshots = new Map<string, AgentChatScrollSnapshot>();

function formatThreadTime(value: Date | string | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatMessageTime(value: Date | string | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatToolPayload(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    const serialized = JSON.stringify(value, null, 2);
    return serialized.length > 2400 ? `${serialized.slice(0, 2400)}\n...` : serialized;
  } catch {
    return String(value);
  }
}

function toolCallsSummaryLabel(toolCalls: AgentChatToolCall[]): string {
  const count = toolCalls.length;
  if (count === 0) return "Called 0 tools";
  let runningCount = 0;
  let errorCount = 0;
  for (const toolCall of toolCalls) {
    if (toolCall.status === "running") {
      runningCount += 1;
    } else if (toolCall.status === "error") {
      errorCount += 1;
    }
  }
  const noun = count === 1 ? "tool" : "tools";
  if (runningCount > 0) {
    return `Calling ${count} ${noun}...`;
  }
  if (errorCount > 0) {
    return `Called ${count} ${noun} with ${errorCount} ${errorCount === 1 ? "error" : "errors"}`;
  }
  return `Called ${count} ${noun}`;
}

function toolStatusLabel(status: AgentChatToolCall["status"]): string {
  if (status === "completed") return "Completed";
  if (status === "error") return "Error";
  return "Running";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function isSubagentToolName(name: string): boolean {
  return name === "agent_spawn_subagent" || name.startsWith("agent_subagent_") || name.endsWith("_spawn_subagent");
}

function subagentSummary(toolCall: AgentChatToolCall): AgentChatSubagentSummary | null {
  if (!isSubagentToolName(toolCall.name)) return null;
  const input = isRecord(toolCall.input) ? toolCall.input : {};
  const output = isRecord(toolCall.output) ? toolCall.output : {};
  const exportedState = isRecord(output.exportedState) ? output.exportedState : {};
  const rawMessages = Array.isArray(exportedState.messages) ? exportedState.messages : [];
  return {
    kind: nonEmptyString(output.kind) ?? nonEmptyString(input.kind) ?? nonEmptyString(input.specialist) ?? "subagent",
    objective: nonEmptyString(output.objective) ?? nonEmptyString(input.objective),
    status: nonEmptyString(output.status) ?? (toolCall.status === "running" ? "running" : toolCall.status),
    finalText: nonEmptyString(output.finalText),
    messages: rawMessages.flatMap((message) => {
      const record = isRecord(message) ? message : {};
      const role = nonEmptyString(record.role);
      const text = nonEmptyString(record.content) ?? nonEmptyString(record.text);
      return role && text ? [{ role, text }] : [];
    }),
  };
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return [];
  return trimmed
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line: string): boolean {
  const cells = splitMarkdownTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isMarkdownTableStart(lines: string[], index: number): boolean {
  const header = lines[index]?.trim() ?? "";
  const separator = lines[index + 1]?.trim() ?? "";
  return header.includes("|") && isMarkdownTableSeparator(separator);
}

function isInlineSlashCommandBoundary(value: string | undefined): boolean {
  return value == null || value === "" || /\s|\u00a0/.test(value);
}

function hasInlineSlashCommandBoundaries(value: string, start: number, end: number): boolean {
  return isInlineSlashCommandBoundary(value[start - 1]) && isInlineSlashCommandBoundary(value[end]);
}

function isInlineEntityMentionBoundary(value: string | undefined): boolean {
  return value == null || value === "" || /\s|\u00a0/.test(value);
}

function hasInlineEntityMentionBoundaries(value: string, start: number): boolean {
  return isInlineEntityMentionBoundary(value[start - 1]);
}

function renderInlineMarkdown(value: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenPattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+|@[A-Za-z0-9_.:/-]+|\/[A-Za-z0-9_-]+)/g;
  let cursor = 0;
  let match: RegExpExecArray | null = null;

  while ((match = tokenPattern.exec(value)) != null) {
    const token = match[0];
    if (match.index > cursor) {
      nodes.push(value.slice(cursor, match.index));
    }

    const key = `${keyPrefix}-${match.index}`;
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={key} className="agent-chat__inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("[") && token.includes("](") && token.endsWith(")")) {
      const labelEnd = token.indexOf("](");
      const label = token.slice(1, labelEnd);
      const href = token.slice(labelEnd + 2, -1);
      nodes.push(
        <a key={key} href={href} target="_blank" rel="noreferrer">
          {label}
        </a>,
      );
    } else if (token.startsWith("@") && hasInlineEntityMentionBoundaries(value, match.index)) {
      const handle = token.slice(1);
      nodes.push(
        <span
          key={key}
          className="center-workspace-entity-reference center-workspace-entity-reference--token"
          aria-label={`Entity reference ${token}`}
          data-center-entity-reference="true"
          data-entity-handle={handle}
          data-entity-title={token}
          data-entity-subtitle="Entity reference"
        >
          {token}
        </span>,
      );
    } else if (token.startsWith("@")) {
      nodes.push(token);
    } else if (token.startsWith("/") && hasInlineSlashCommandBoundaries(value, match.index, match.index + token.length)) {
      nodes.push(
        <span
          key={key}
          className="center-workspace-slash-command-valid"
          aria-label={`Slash command ${token}`}
          data-workspace-slash-command-label={token}
          data-workspace-slash-command-description="Workspace slash command"
          data-workspace-slash-command-kind="command"
        >
          {token}
        </span>,
      );
    } else if (token.startsWith("/")) {
      nodes.push(token);
    } else {
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noreferrer">
          {token}
        </a>,
      );
    }
    cursor = match.index + token.length;
  }

  if (cursor < value.length) {
    nodes.push(value.slice(cursor));
  }

  return nodes.length > 0 ? nodes : [value];
}

function renderMarkdownTable(header: string[], rows: string[][], key: string): ReactNode {
  if (header.length === 0) return null;
  return (
    <div key={key} className="agent-chat__markdown-table-wrap">
      <table className="agent-chat__markdown-table">
        <thead>
          <tr>
            {header.map((cell, index) => (
              <th key={`header-${index}`}>
                {renderInlineMarkdown(cell, `${key}-header-${index}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              {header.map((_, cellIndex) => (
                <td key={`row-${rowIndex}-cell-${cellIndex}`}>
                  {renderInlineMarkdown(row[cellIndex] ?? "", `${key}-row-${rowIndex}-${cellIndex}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderMarkdownLines(text: string, keyPrefix: string): ReactNode[] {
  const lines = text.split("\n");
  const output: ReactNode[] = [];
  let index = 0;

  const nextBlockKey = () => `${keyPrefix}-${output.length}`;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();
    if (trimmed === "") {
      index += 1;
      continue;
    }

    if (isMarkdownTableStart(lines, index)) {
      const header = splitMarkdownTableRow(lines[index] ?? "");
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length) {
        const rowLine = lines[index]?.trim() ?? "";
        if (!rowLine || !rowLine.includes("|")) break;
        const row = splitMarkdownTableRow(rowLine);
        if (row.length === 0) break;
        rows.push(row);
        index += 1;
      }
      output.push(renderMarkdownTable(header, rows, nextBlockKey()));
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      const key = nextBlockKey();
      const className = `agent-chat__markdown-heading agent-chat__markdown-heading--h${level}`;
      const children = renderInlineMarkdown(heading[2], key);
      if (level === 1) {
        output.push(<h1 key={key} className={className}>{children}</h1>);
      } else if (level === 2) {
        output.push(<h2 key={key} className={className}>{children}</h2>);
      } else if (level === 3) {
        output.push(<h3 key={key} className={className}>{children}</h3>);
      } else if (level === 4) {
        output.push(<h4 key={key} className={className}>{children}</h4>);
      } else if (level === 5) {
        output.push(<h5 key={key} className={className}>{children}</h5>);
      } else {
        output.push(<h6 key={key} className={className}>{children}</h6>);
      }
      index += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      output.push(<hr key={nextBlockKey()} className="agent-chat__markdown-rule" />);
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const key = nextBlockKey();
      const quoteLines: string[] = [];
      while (index < lines.length && (lines[index]?.trim() ?? "").startsWith(">")) {
        quoteLines.push((lines[index] ?? "").trim().replace(/^>\s?/, ""));
        index += 1;
      }
      output.push(
        <blockquote key={key} className="agent-chat__markdown-quote">
          {quoteLines.map((quoteLine, quoteIndex) => (
            <p key={`${key}-line-${quoteIndex}`}>
              {renderInlineMarkdown(quoteLine, `${key}-${quoteIndex}`)}
            </p>
          ))}
        </blockquote>,
      );
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const key = nextBlockKey();
      const items: string[] = [];
      while (index < lines.length) {
        const itemLine = lines[index]?.trim() ?? "";
        const itemMatch = ordered ? /^\d+\.\s+(.+)$/.exec(itemLine) : /^[-*+]\s+(.+)$/.exec(itemLine);
        if (!itemMatch) break;
        items.push(itemMatch[1]);
        index += 1;
      }
      const children = items.map((item, itemIndex) => (
        <li key={`${key}-item-${itemIndex}`}>
          {renderInlineMarkdown(item, `${key}-${itemIndex}`)}
        </li>
      ));
      output.push(
        ordered ? (
          <ol key={key} className="agent-chat__markdown-list">
            {children}
          </ol>
        ) : (
          <ul key={key} className="agent-chat__markdown-list">
            {children}
          </ul>
        ),
      );
      continue;
    }

    const paragraphLines: string[] = [];
    while (index < lines.length) {
      const paragraphLine = lines[index] ?? "";
      const paragraphTrimmed = paragraphLine.trim();
      if (
        paragraphTrimmed === "" ||
        isMarkdownTableStart(lines, index) ||
        /^(#{1,6})\s+(.+)$/.test(paragraphTrimmed) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(paragraphTrimmed) ||
        paragraphTrimmed.startsWith(">") ||
        /^[-*+]\s+/.test(paragraphTrimmed) ||
        /^\d+\.\s+/.test(paragraphTrimmed)
      ) {
        break;
      }
      paragraphLines.push(paragraphLine.trim());
      index += 1;
    }

    const key = nextBlockKey();
    output.push(
      <p key={key} className="agent-chat__markdown-paragraph">
        {renderInlineMarkdown(paragraphLines.join(" "), key)}
      </p>,
    );
  }

  return output;
}

function renderMessageText(text: string, options?: { user?: boolean; streaming?: boolean }): ReactNode {
  if (options?.user) {
    return <p className="agent-chat__message-text">{renderInlineMarkdown(text, "user-message")}</p>;
  }

  const fenceSegments = text.split("```");
  return fenceSegments.map((segment, index) => {
    if (index % 2 === 1) {
      const normalized = segment.replace(/^\w+\n/, "").trim();
      return (
        <pre key={`code-${index}`} className="agent-chat__code-block">
          <code>{normalized}</code>
        </pre>
      );
    }

    return renderMarkdownLines(segment, `markdown-${index}`);
  });
}

export function AgentChatMarkdownContent({
  text,
  user = false,
}: {
  text: string;
  user?: boolean;
}) {
  useWorkspaceEntityReferenceStyles();
  useWorkspaceSlashCommandStyles();
  const rendered = useMemo(() => renderMessageText(text, { user }), [text, user]);
  return <>{rendered}</>;
}

function ToolCallsSection({ toolCalls }: { toolCalls: AgentChatToolCall[] }) {
  if (toolCalls.length === 0) return null;

  return (
    <div className="agent-chat__tool-calls" data-testid="agent-chat-tool-calls">
      <div className="agent-chat__tool-calls-summary">{toolCallsSummaryLabel(toolCalls)}</div>
      <div className="agent-chat__tool-calls-list">
        {toolCalls.map((toolCall) => {
          const error = formatToolPayload(toolCall.error);
          const subagent = subagentSummary(toolCall);
          const Icon =
            toolCall.status === "completed" ? FiCheck : toolCall.status === "error" ? FiAlertCircle : FiTool;
          return (
            <div
              key={toolCall.requestId}
              className={[
                "agent-chat__tool-call",
                `agent-chat__tool-call--${toolCall.status}`,
              ].join(" ")}
              data-testid="agent-chat-tool-call"
            >
              <span className="agent-chat__tool-call-icon" aria-hidden="true">
                <Icon size={14} />
              </span>
              <span className="agent-chat__tool-call-body">
                <span className="agent-chat__tool-call-name">
                  {subagent?.objective ?? toolCall.name}
                </span>
                <span className="agent-chat__tool-call-status">
                  {subagent ? `${subagent.kind} · ${subagent.status}` : toolStatusLabel(toolCall.status)}
                </span>
                {toolCall.status === "error" && error ? (
                  <span className="agent-chat__tool-call-error">{error}</span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MessageRow({
  message,
  extras,
}: {
  message: AgentChatMessage;
  extras?: ReactNode;
}) {
  const isUserMessage = message.role === "user";
  const toolCalls = isUserMessage ? [] : (message.toolCalls ?? []);
  return (
    <div
      className={[
        "agent-chat__row",
        isUserMessage ? "agent-chat__row--user" : "agent-chat__row--assistant",
      ].join(" ")}
    >
      <article
        className="agent-chat__message"
        aria-label={`${isUserMessage ? "You" : "Assistant"}${message.createdAt ? `, ${formatMessageTime(message.createdAt)}` : ""}`}
      >
        {!isUserMessage ? <ToolCallsSection toolCalls={toolCalls} /> : null}
        {message.text.trim() !== "" ? (
          <div className="agent-chat__bubble">{renderMessageText(message.text, { user: isUserMessage })}</div>
        ) : null}
        {extras ? <div className="agent-chat__message-extras">{extras}</div> : null}
      </article>
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="agent-chat__thinking" aria-live="polite">
      <span className="agent-chat__thinking-gradient">Thinking</span>
    </div>
  );
}

export function AgentChatPanel({
  title = "Conversation",
  headerActions,
  threads = [],
  activeThreadId = null,
  onSelectThread,
  messages,
  pendingUserMessage = null,
  streamingText = "",
  streamingToolCalls = [],
  isStreaming = false,
  inputDisabled = false,
  inputPlaceholder = "Write a message",
  composerSize = "default",
  fontScale = 1,
  messagesClassName,
  onMessagesWheelCapture,
  scrollStateKey,
  model,
  onModelChange,
  hideHeader = false,
  hideComposer = false,
  emptyState,
  onSubmit,
  defaultThreadsOpen = false,
  renderMessageExtras,
}: AgentChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [threadsOpen, setThreadsOpen] = useState(defaultThreadsOpen);
  const [autoFollow, setAutoFollow] = useState(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [composerSelectionStart, setComposerSelectionStart] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const messagesInnerRef = useRef<HTMLDivElement | null>(null);
  const skipAutoScrollForRestoredKeyRef = useRef<string | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const entityMenuRef = useRef<HTMLDivElement>(null);
  const hasThreads = threads.length > 0 && typeof onSelectThread === "function";
  const effectiveScrollStateKey = scrollStateKey ?? activeThreadId ?? null;
  const showModelControl = typeof model === "string" && typeof onModelChange === "function";
  const entityMentionMatch = useTextareaEntityMention({
    value: draft,
    selectionStart: composerSelectionStart,
  });
  const entityMentionMenu = useWorkspaceEntityReferenceMenuState(entityMentionMatch?.query ?? null);
  useWorkspaceEntityReferenceStyles();
  useWorkspaceSlashCommandStyles();

  const scrollToLatest = useCallback((behavior: ScrollBehavior = "auto") => {
    const container = scrollRef.current;
    if (!container) return;
    if (behavior === "auto") {
      container.scrollTop = container.scrollHeight;
    } else {
      container.scrollTo({ top: container.scrollHeight, behavior });
    }
    if (effectiveScrollStateKey) {
      agentChatScrollSnapshots.set(effectiveScrollStateKey, {
        scrollTop: container.scrollHeight,
        autoFollow: true,
      });
    }
  }, [effectiveScrollStateKey]);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container || !effectiveScrollStateKey) {
      setAutoFollow(true);
      setShowJumpToLatest(false);
      return;
    }
    const snapshot = agentChatScrollSnapshots.get(effectiveScrollStateKey);
    if (!snapshot) {
      setAutoFollow(true);
      setShowJumpToLatest(false);
      return;
    }
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
    container.scrollTop = Math.min(snapshot.scrollTop, maxScrollTop);
    const nextAutoFollow = snapshot.autoFollow || isNearBottom(container);
    if (!nextAutoFollow) {
      skipAutoScrollForRestoredKeyRef.current = effectiveScrollStateKey;
    }
    setAutoFollow(nextAutoFollow);
    setShowJumpToLatest(!nextAutoFollow);
  }, [effectiveScrollStateKey]);

  useEffect(() => {
    return () => {
      const container = scrollRef.current;
      if (!container || !effectiveScrollStateKey) return;
      agentChatScrollSnapshots.set(effectiveScrollStateKey, {
        scrollTop: container.scrollTop,
        autoFollow: isNearBottom(container),
      });
    };
  }, [effectiveScrollStateKey]);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    if (skipAutoScrollForRestoredKeyRef.current === effectiveScrollStateKey) {
      skipAutoScrollForRestoredKeyRef.current = null;
      if (!isNearBottom(container)) return;
    }
    if (!autoFollow) return;
    scrollToLatest("auto");
  }, [autoFollow, effectiveScrollStateKey, messages.length, pendingUserMessage?.id, scrollToLatest, streamingText, streamingToolCalls.length, isStreaming]);

  useEffect(() => {
    const inner = messagesInnerRef.current;
    if (!inner || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!autoFollow) return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => scrollToLatest("auto"));
    });
    observer.observe(inner);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [autoFollow, scrollToLatest]);

  useEffect(() => {
    if (autoFollow) {
      setShowJumpToLatest(false);
      return;
    }
    if (!isStreaming && streamingText.trim() === "" && streamingToolCalls.length === 0) return;
    setShowJumpToLatest(true);
  }, [autoFollow, isStreaming, streamingText, streamingToolCalls.length]);

  const hasVisibleTranscript =
    messages.length > 0 ||
    pendingUserMessage != null ||
    streamingText.trim() !== "" ||
    streamingToolCalls.length > 0 ||
    isStreaming;

  const submit = () => {
    const trimmed = draft.trim();
    if (trimmed === "" || inputDisabled || isStreaming) return;
    onSubmit(trimmed);
    setDraft("");
    setAutoFollow(true);
    setShowJumpToLatest(false);
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (entityMentionMatch) {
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
      if (event.key === "Escape") {
        setComposerSelectionStart(null);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const handleScroll = () => {
    const container = scrollRef.current;
    const nextAutoFollow = isNearBottom(container);
    if (container && effectiveScrollStateKey) {
      agentChatScrollSnapshots.set(effectiveScrollStateKey, {
        scrollTop: container.scrollTop,
        autoFollow: nextAutoFollow,
      });
    }
    setAutoFollow(nextAutoFollow);
    if (nextAutoFollow) {
      setShowJumpToLatest(false);
    }
  };

  const jumpToLatest = () => {
    scrollToLatest("smooth");
    setAutoFollow(true);
    setShowJumpToLatest(false);
  };

  const insertComposerEntityReference = (entity: WorkspaceEntityReference) => {
    if (!entityMentionMatch) return;
    const nextDraft = replaceTextareaEntityMention({
      value: draft,
      match: entityMentionMatch,
      entity,
    });
    const nextSelectionStart =
      entityMentionMatch.from + entity.handle.length + 2;
    setDraft(nextDraft);
    setComposerSelectionStart(nextSelectionStart);
    window.requestAnimationFrame(() => {
      composerInputRef.current?.focus();
      composerInputRef.current?.setSelectionRange(nextSelectionStart, nextSelectionStart);
    });
  };

  const threadRows = useMemo(
    () =>
      threads.map((thread) => {
        const isActive = thread.id === activeThreadId;
        return (
          <li key={thread.id} className="agent-chat__thread-item">
            <button
              type="button"
              className={[
                "agent-chat__thread-button",
                isActive ? "agent-chat__thread-button--active" : "",
              ].join(" ").trim()}
              onClick={() => {
                onSelectThread?.(thread.id);
                setThreadsOpen(false);
              }}
            >
              <span className="agent-chat__thread-title">{thread.title}</span>
              {thread.preview ? (
                <span className="agent-chat__thread-preview">{thread.preview}</span>
              ) : null}
              {thread.updatedAt ? (
                <span className="agent-chat__thread-time">{formatThreadTime(thread.updatedAt)}</span>
              ) : null}
            </button>
          </li>
        );
      }),
    [activeThreadId, onSelectThread, threads],
  );

  return (
    <section
      className={[
        "agent-chat",
        composerSize === "compact" ? "agent-chat--compact-composer" : "",
      ].join(" ").trim()}
      style={{ "--agent-chat-font-scale": fontScale } as CSSProperties}
      aria-label="Agent chat"
    >
      <div className="agent-chat__conversation">
        {!hideHeader ? (
          <header className="agent-chat__header">
            <h1 className="agent-chat__title">{title}</h1>
            {headerActions ? <div className="agent-chat__header-actions">{headerActions}</div> : null}
          </header>
        ) : null}

        <div className="agent-chat__body">
          {hasThreads ? (
            <button
              type="button"
              className="agent-chat__thread-toggle"
              onClick={() => setThreadsOpen((current) => !current)}
              aria-label={threadsOpen ? "Hide conversations" : "Show conversations"}
              aria-expanded={threadsOpen}
            >
              {threadsOpen ? <FaChevronRight /> : <FaChevronLeft />}
            </button>
          ) : null}

          <div
            ref={scrollRef}
            className={["agent-chat__messages", messagesClassName ?? ""].join(" ").trim()}
            onScroll={handleScroll}
            onWheelCapture={onMessagesWheelCapture}
          >
            <div ref={messagesInnerRef} className="agent-chat__messages-inner">
              {!hasVisibleTranscript
                ? emptyState ?? (
                    <div className="agent-chat__empty">
                      <p className="agent-chat__empty-title">Start a conversation</p>
                      <p className="agent-chat__empty-note">Ask for a plan, draft, or analysis.</p>
                    </div>
                  )
                : null}

              <AnimatePresence initial={false}>
                {messages.map((message, index) => (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(index, 8) * 0.02,
                    }}
                  >
                    <MessageRow message={message} extras={renderMessageExtras?.(message)} />
                  </motion.div>
                ))}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {pendingUserMessage ? (
                  <motion.div
                    key={pendingUserMessage.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <MessageRow message={pendingUserMessage} />
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {streamingText.trim() !== "" ? (
                  <motion.div
                    key="streaming-response"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="agent-chat__row agent-chat__row--assistant">
                      <article className="agent-chat__message">
                        <div className="agent-chat__bubble">{renderMessageText(streamingText, { streaming: true })}</div>
                      </article>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {streamingToolCalls.length > 0 ? (
                <div className="agent-chat__row agent-chat__row--assistant">
                  <article className="agent-chat__message" aria-label="Assistant tools running">
                    <ToolCallsSection toolCalls={streamingToolCalls} />
                  </article>
                </div>
              ) : null}

              {isStreaming && streamingText.trim() === "" && streamingToolCalls.length === 0 ? <ThinkingIndicator /> : null}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {threadsOpen && hasThreads ? (
              <motion.aside
                key="thread-list"
                className="agent-chat__threads"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.22 }}
              >
                <div className="agent-chat__threads-header">
                  <p className="agent-chat__threads-title">Conversations</p>
                </div>
                <ul className="agent-chat__threads-list">{threadRows}</ul>
              </motion.aside>
            ) : null}
          </AnimatePresence>

          {showJumpToLatest ? (
            <button type="button" className="agent-chat__jump" onClick={jumpToLatest}>
              Jump to latest
            </button>
          ) : null}
        </div>

        {!hideComposer ? (
        <div className="agent-chat__composer-wrap">
          <div className="agent-chat__composer-inner">
            <form className="agent-chat__composer" onSubmit={handleFormSubmit}>
              <WorkspaceEntityReferenceMenu
                query={entityMentionMatch?.query ?? ""}
                open={entityMentionMatch != null && !inputDisabled}
                selectedIndex={entityMentionMenu.selectedIndex}
                anchor={{ left: 12, top: -236 }}
                menuRef={entityMenuRef}
                onSelectedIndexChange={entityMentionMenu.setSelectedIndex}
                onSelect={insertComposerEntityReference}
              />
              <textarea
                ref={composerInputRef}
                className="agent-chat__composer-input"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setComposerSelectionStart(event.target.selectionStart);
                }}
                onSelect={(event) => setComposerSelectionStart(event.currentTarget.selectionStart)}
                onClick={(event) => setComposerSelectionStart(event.currentTarget.selectionStart)}
                onKeyUp={(event) => setComposerSelectionStart(event.currentTarget.selectionStart)}
                onKeyDown={handleComposerKeyDown}
                placeholder={inputPlaceholder}
                disabled={inputDisabled}
                rows={composerSize === "compact" ? 2 : 4}
              />
              <div className="agent-chat__composer-footer">
                <div className="agent-chat__composer-meta">
                  {showModelControl ? (
                    <div className="agent-chat__composer-model">
                      <span>Model</span>
                      <CenterSelect
                        value={model}
                        onChange={onModelChange}
                        disabled={inputDisabled}
                        ariaLabel="Model"
                        options={WORKSPACE_AGENT_COMPOSER_MODELS}
                        size="sm"
                        appearance="inline"
                      />
                    </div>
                  ) : null}
                </div>
                <button
                  type="submit"
                  className="agent-chat__composer-submit"
                  disabled={draft.trim() === "" || inputDisabled || isStreaming}
                  aria-label="Send message"
                >
                  <FaPaperPlane className="agent-chat__composer-submit-icon" />
                </button>
              </div>
            </form>
          </div>
        </div>
        ) : null}
      </div>
    </section>
  );
}

export default AgentChatPanel;
