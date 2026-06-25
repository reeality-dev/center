import { useActionQuery } from "@center/center";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { FiExternalLink, FiMessageCircle, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  centerBrandAgentChipStatusColor,
  centerBrandSemanticColor,
} from "./centerBrandPalette.js";
import { AgentChatMarkdownContent } from "./WorkspaceAgentChatPanel.js";
import {
  clearWorkspaceEntityDragData,
  writeWorkspaceEntityDragData,
} from "./WorkspaceEntityBoundary.js";
import {
  baselineWorkspaceChatReadMarkers,
  isWorkspaceChatUnread,
  subscribeWorkspaceChatReadState,
  type WorkspaceChatReadSnapshot,
} from "./WorkspaceChatUnreadState.js";
import { buildWorkspaceChatsPath, type WorkspaceRoute } from "./parseWorkspacePath.js";
import { type WorkspaceAgentSession } from "./CenterWorkspaceAgents.js";

type WorkspaceAgentSessionChromeSummary = {
  id: string;
  title?: string;
  status?: string;
  model?: string | null;
  updatedAt?: string;
  lastError?: string | null;
  lastMessagePreview?: string | null;
  messageCount?: number;
  location?: {
    surface?: string;
    label?: string;
    entityType?: string;
    entityId?: string;
  };
};

type WorkspaceAgentSessionGetResponse = {
  session?: WorkspaceAgentSession;
};

const WORKSPACE_DISMISSED_AGENT_CHIPS_STORAGE_KEY = "center.workspace.dismissedAgentLocationChips.v1";
const WORKSPACE_AGENT_CHIP_VISIBLE_STATUSES = new Set(["running", "complete", "error"]);

function readDismissedWorkspaceAgentChipIds(): Set<string> {
  if (typeof window === "undefined") {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_DISMISSED_AGENT_CHIPS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : []);
  } catch {
    return new Set();
  }
}

function writeDismissedWorkspaceAgentChipIds(ids: Set<string>): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(WORKSPACE_DISMISSED_AGENT_CHIPS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Local dismissal is convenience state; ignore storage failures.
  }
}

function workspaceAgentChipStatusRank(status?: string): number {
  switch (status) {
    case "running":
      return 0;
    case "error":
      return 1;
    case "complete":
      return 2;
    default:
      return 3;
  }
}

function workspaceAgentChipStatusLabel(status?: string): string {
  switch (status) {
    case "running":
      return "Running";
    case "error":
      return "Needs attention";
    case "complete":
      return "Ready";
    default:
      return "Agent";
  }
}

function workspaceAgentChipStatusColor(status?: string): string {
  return centerBrandAgentChipStatusColor(status);
}

function workspaceAgentChromeChatReadSnapshot(
  session: WorkspaceAgentSessionChromeSummary,
): WorkspaceChatReadSnapshot {
  return {
    id: session.id,
    updatedAt: session.updatedAt,
    messageCount: session.messageCount,
  };
}

function workspaceAgentConversationMessages(
  summary: WorkspaceAgentSessionChromeSummary,
  session: WorkspaceAgentSession | null | undefined,
): Array<{ role: string; text: string }> {
  const messages = (session?.messages ?? [])
    .filter((message) => message.role !== "system" && message.role !== "tool" && message.text.trim() !== "")
    .map((message) => ({
      role: message.role,
      text: message.text.trim(),
    }));
  if (messages.length > 0) {
    return messages;
  }
  const fallback = (session?.lastError ?? session?.lastMessagePreview ?? summary.lastError ?? summary.lastMessagePreview ?? "").trim();
  return fallback ? [{ role: "assistant", text: fallback }] : [];
}

function shouldShowWorkspaceAgentChip(session: WorkspaceAgentSessionChromeSummary): boolean {
  return WORKSPACE_AGENT_CHIP_VISIBLE_STATUSES.has(session.status ?? "");
}

function WorkspaceAgentChipSpinner() {
  return (
    <>
      <style>{`@keyframes center-workspace-agent-chip-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <span
        aria-hidden
        style={{
          position: "absolute",
          right: "0.22rem",
          bottom: "0.2rem",
          width: "0.48rem",
          height: "0.48rem",
          borderRadius: "999px",
          border: "1.5px solid rgba(148, 163, 184, 0.24)",
          borderTopColor: "var(--workspace-accent-cyan)",
          borderRightColor: "var(--workspace-accent-cyan)",
          animation: "center-workspace-agent-chip-spin 0.68s linear infinite",
          transformOrigin: "50% 50%",
        }}
      />
    </>
  );
}

function WorkspaceAgentLocationChip({
  session,
  navigate,
  onDismiss,
  isAltPressed,
  isUnread,
}: {
  session: WorkspaceAgentSessionChromeSummary;
  navigate: (pathname: string, search?: string) => void;
  onDismiss: (sessionId: string) => void;
  isAltPressed: boolean;
  isUnread: boolean;
}) {
  const [open, setOpen] = useState(false);
  const chipRef = useRef<HTMLSpanElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const statusColor = workspaceAgentChipStatusColor(session.status);
  const title = session.title?.trim() || session.location?.label?.trim() || "Agent";
  const isRunning = session.status === "running";
  const sessionQuery = useActionQuery<
    "center.workspace.chats.get",
    { chatId: string; includeSession: true },
    WorkspaceAgentSessionGetResponse
  >("center.workspace.chats.get", { chatId: session.id, includeSession: true }, {
    enabled: open,
    refetchInterval: open && isRunning ? 2500 : undefined,
  });
  const conversationMessages = workspaceAgentConversationMessages(session, sessionQuery.data?.session ?? null);
  const handleDragStart = useCallback(
    (event: DragEvent<HTMLElement>) => {
      setOpen(false);
      writeWorkspaceEntityDragData(event.dataTransfer, {
        entity: {
          entityType: "center.chat",
          entityId: session.id,
        },
        label: title,
        path: buildWorkspaceChatsPath(session.id),
        text: `${title}\n${workspaceAgentChipStatusLabel(session.status)}`,
        source: "top-bar-agent-chip",
      });
      event.dataTransfer.effectAllowed = "copyMove";
    },
    [session.id, session.status, title],
  );
  const handleDragEnd = useCallback(
    (event: DragEvent<HTMLElement>) => {
      const wasDroppedOnTarget = event.dataTransfer.dropEffect !== "none";
      clearWorkspaceEntityDragData();
      if (!wasDroppedOnTarget) {
        onDismiss(session.id);
      }
    },
    [onDismiss, session.id],
  );
  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current == null) {
      return;
    }
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }, []);
  const openPreview = useCallback(() => {
    clearCloseTimer();
    setOpen(true);
  }, [clearCloseTimer]);
  const closePreview = useCallback((delay = 0) => {
    clearCloseTimer();
    if (delay > 0) {
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setOpen(false);
      }, delay);
      return;
    }
    setOpen(false);
  }, [clearCloseTimer]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const node = previewScrollRef.current;
    if (!node) {
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [conversationMessages.length, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (chipRef.current?.contains(event.target as Node)) {
        return;
      }
      closePreview();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePreview();
      }
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closePreview, open]);

  return (
    <span
      ref={chipRef}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        flexShrink: 0,
      }}
      onPointerEnter={openPreview}
      onPointerLeave={() => closePreview()}
      onFocusCapture={openPreview}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          closePreview();
        }
      }}
    >
      <WorkspaceButton
        type="button"
        appearance="chrome"
        title={title}
        aria-label={
          isAltPressed
            ? `Remove ${title} from top bar`
            : `${title}, ${workspaceAgentChipStatusLabel(session.status)}`
        }
        aria-expanded={open}
        draggable
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={(event) => {
          if (event.altKey || isAltPressed) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            onDismiss(session.id);
            return;
          }
          setOpen(false);
          navigate(buildWorkspaceChatsPath(session.id));
        }}
        style={{
          position: "relative",
          width: "1.9rem",
          minWidth: "1.9rem",
          height: "1.9rem",
          padding: 0,
          color: statusColor,
        }}
      >
        <FiMessageCircle
          size={15}
          aria-hidden
          style={{
            opacity: isAltPressed ? 0.3 : 1,
          }}
        />
        {isAltPressed ? (
          <FiX
            size={15}
            aria-hidden
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              color: centerBrandSemanticColor("error"),
            }}
          />
        ) : null}
        {isRunning && !isAltPressed ? <WorkspaceAgentChipSpinner /> : null}
        {isUnread && !isAltPressed ? (
          <span
            aria-hidden
            style={{
              position: "absolute",
              right: "0.28rem",
              top: "0.28rem",
              width: "0.42rem",
              height: "0.42rem",
              borderRadius: "999px",
              background: "var(--workspace-accent-cyan)",
              boxShadow: "0 0 0 2px rgba(7, 9, 12, 0.9)",
            }}
          />
        ) : null}
      </WorkspaceButton>
      {open ? (
        <>
          <span
            aria-hidden
            style={{
              position: "absolute",
              right: 0,
              top: "100%",
              width: "min(22rem, calc(100vw - 1.5rem))",
              height: "0.55rem",
              zIndex: 79,
            }}
          />
          <div
            role="dialog"
            aria-label={`${title} conversation preview`}
            style={{
              position: "absolute",
              top: "calc(100% + 0.55rem)",
              right: 0,
              width: "min(22rem, calc(100vw - 1.5rem))",
              height: "min(18rem, calc(100dvh - 7rem))",
              zIndex: 80,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              overflow: "hidden",
              padding: "0.35rem",
              border: "1px solid var(--workspace-border)",
              borderRadius: "0.72rem",
              background: "var(--workspace-panel)",
              boxShadow: "0 18px 45px rgba(15, 23, 42, 0.28)",
            }}
            onPointerEnter={openPreview}
            onPointerLeave={() => closePreview()}
          >
            <div
              className="agent-chat agent-chat--topbar-preview"
              style={{
                "--agent-chat-font-scale": 0.78,
                flex: "1 1 auto",
                height: "auto",
                minHeight: 0,
                maxHeight: "100%",
                borderRadius: "0.5rem",
                overflow: "hidden",
                background: "var(--workspace-bg)",
              } as CSSProperties}
            >
              <div className="agent-chat__conversation">
                <header className="agent-chat__header">
                  <h2 className="agent-chat__title">{title}</h2>
                  <div className="agent-chat__header-actions">
                    <WorkspaceButton
                      type="button"
                      appearance="chrome"
                      size="sm"
                      aria-label={`Open ${title}`}
                      title={`Open ${title}`}
                      icon={<FiExternalLink size={13} aria-hidden />}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setOpen(false);
                        navigate(buildWorkspaceChatsPath(session.id));
                      }}
                    />
                  </div>
                </header>
                <div ref={previewScrollRef} className="agent-chat__messages nowheel">
                  <div className="agent-chat__messages-inner">
                    {sessionQuery.error ? (
                      <div className="agent-chat__row agent-chat__row--assistant">
                        <div className="agent-chat__message">
                          <div className="agent-chat__bubble">
                            <AgentChatMarkdownContent
                              text={sessionQuery.error instanceof Error ? sessionQuery.error.message : "Unable to load conversation."}
                            />
                          </div>
                        </div>
                      </div>
                    ) : conversationMessages.length > 0 ? (
                      conversationMessages.map((message, index) => {
                        const isUser = message.role === "user";
                        return (
                          <div
                            key={`${index}:${message.role}:${message.text.slice(0, 24)}`}
                            className={[
                              "agent-chat__row",
                              isUser ? "agent-chat__row--user" : "agent-chat__row--assistant",
                            ].join(" ")}
                          >
                            <div className="agent-chat__message">
                              <div className="agent-chat__bubble">
                                <AgentChatMarkdownContent text={message.text} user={isUser} />
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="agent-chat__empty">
                        <p className="agent-chat__empty-note">No messages yet.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </span>
  );
}

function routeMatchesAgentLocation(route: WorkspaceRoute, location: WorkspaceAgentSessionChromeSummary["location"]): boolean {
  if (!location?.surface) {
    return false;
  }
  if (location.surface !== route.kind) {
    return false;
  }
  if (!location.entityId) {
    return true;
  }
  switch (route.kind) {
    case "document":
      return location.entityId === route.documentId;
    case "file":
      return location.entityId === route.fileId;
    case "chats":
      return !route.sessionId || location.entityId === route.sessionId;
    case "canvas":
      return !route.canvasId || location.entityId === route.canvasId;
    case "queries":
      return !route.queryId || location.entityId === route.queryId;
    case "widgets":
      return !route.templateId || location.entityId === route.templateId;
    default:
      return true;
  }
}

export function WorkspaceRunningAgentLocationChips({
  route,
  navigate,
}: {
  route: WorkspaceRoute;
  navigate: (pathname: string, search?: string) => void;
}) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => readDismissedWorkspaceAgentChipIds());
  const [isAltPressed, setIsAltPressed] = useState(false);
  const [, setReadStateVersion] = useState(0);
  const readBaselineAppliedRef = useRef(false);
  const query = useActionQuery<
    "center.workspace.chats.list",
    undefined,
    { chats?: WorkspaceAgentSessionChromeSummary[] }
  >("center.workspace.chats.list", undefined, {
    refetchInterval: 2500,
  });
  useEffect(
    () => subscribeWorkspaceChatReadState(() => setReadStateVersion((version) => version + 1)),
    [],
  );
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Alt" || event.altKey) {
        setIsAltPressed(true);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Alt" || !event.altKey) {
        setIsAltPressed(false);
      }
    };
    const handleBlur = () => {
      setIsAltPressed(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);
  useEffect(() => {
    if (readBaselineAppliedRef.current || !query.data?.chats) {
      return;
    }
    readBaselineAppliedRef.current = true;
    baselineWorkspaceChatReadMarkers(
      query.data.chats.map(workspaceAgentChromeChatReadSnapshot),
    );
  }, [query.data?.chats]);
  const visibleHere = (query.data?.chats ?? [])
    .filter((session) =>
      shouldShowWorkspaceAgentChip(session) &&
      routeMatchesAgentLocation(route, session.location) &&
      !dismissedIds.has(session.id)
    )
    .sort((left, right) => {
      const rankDelta = workspaceAgentChipStatusRank(left.status) - workspaceAgentChipStatusRank(right.status);
      if (rankDelta !== 0) {
        return rankDelta;
      }
      const leftTime = Date.parse(left.updatedAt ?? "");
      const rightTime = Date.parse(right.updatedAt ?? "");
      if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
        return rightTime - leftTime;
      }
      return right.id.localeCompare(right.id);
    })
    .slice(0, 10);
  const dismissSession = useCallback((sessionId: string) => {
    setDismissedIds((current) => {
      const next = new Set(current);
      next.add(sessionId);
      writeDismissedWorkspaceAgentChipIds(next);
      return next;
    });
  }, []);
  if (visibleHere.length === 0) {
    return null;
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", flexShrink: 0, minWidth: 0, zIndex: 5 }}>
      {visibleHere.map((session) => (
        <WorkspaceAgentLocationChip
          key={session.id}
          session={session}
          navigate={navigate}
          onDismiss={dismissSession}
          isAltPressed={isAltPressed}
          isUnread={isWorkspaceChatUnread(workspaceAgentChromeChatReadSnapshot(session))}
        />
      ))}
    </span>
  );
}
