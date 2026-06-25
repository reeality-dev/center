import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  AgentChatPanel,
  type AgentChatMessage,
  type AgentChatToolCall,
  type AgentChatThread,
} from "./WorkspaceAgentChatPanel.js";
import { WorkspaceButton } from "@/core/components/Button.js";
import {
  openclawStreamsWsUrlFromActionUrl,
  resolvePhase1ActionEndpointUrl,
} from "../../phase1WebEnv.js";
import { useRegisterWorkspaceVisibleEntities } from "./WorkspaceAssistantContext.js";
import { DevComponent } from "./WorkspaceUiPrimitives.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

type WorkspaceSearchSessionMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
};

type WorkspaceSearchSessionSource = {
  title: string;
  url: string;
  note: string;
};

type WorkspaceSearchSessionResult = {
  summary: string;
  sources: WorkspaceSearchSessionSource[];
};

type WorkspaceSearchSession = {
  id: string;
  title: string;
  query: string;
  status: "idle" | "running" | "complete" | "error";
  sourceSelectionText?: string | null;
  createdAt: string;
  updatedAt: string;
  messages: WorkspaceSearchSessionMessage[];
  result?: WorkspaceSearchSessionResult | null;
  lastError?: string | null;
};

type WorkspaceSearchSessionsListResponse = {
  exists?: boolean;
  sessions?: WorkspaceSearchSession[];
};

type WorkspaceSearchSessionsSendResponse = {
  session?: WorkspaceSearchSession;
  sid?: string;
  wsPath?: string;
};

type WorkspaceSearchSessionStreamFrame =
  | {
      type: "status";
      message: string;
    }
  | {
      type: "text_delta";
      text: string;
    }
  | {
      type: "tool_call";
      callId: string;
      name: string;
      input: Record<string, unknown>;
    }
  | {
      type: "tool_result";
      callId: string;
      name: string;
      output: unknown;
      isError?: boolean;
    }
  | {
      type: "complete";
      session: WorkspaceSearchSession;
    }
  | {
      type: "error";
      message: string;
    };

type WorkspaceSearchSessionPanelProps = {
  sessionId: string;
  onBack: () => void;
};

function truncateText(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxLength - 1))}…`;
}

function sortSessions(sessions: WorkspaceSearchSession[]): WorkspaceSearchSession[] {
  return [...sessions].sort((left, right) => {
    const leftTime = Date.parse(left.updatedAt);
    const rightTime = Date.parse(right.updatedAt);
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
      return rightTime - leftTime;
    }
    return right.id.localeCompare(left.id);
  });
}

function normalizeSessions(value: unknown): WorkspaceSearchSession[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return sortSessions(
    value.flatMap((entry) => {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof (entry as { id?: unknown }).id !== "string" ||
        typeof (entry as { title?: unknown }).title !== "string" ||
        typeof (entry as { query?: unknown }).query !== "string" ||
        typeof (entry as { status?: unknown }).status !== "string" ||
        typeof (entry as { createdAt?: unknown }).createdAt !== "string" ||
        typeof (entry as { updatedAt?: unknown }).updatedAt !== "string" ||
        !Array.isArray((entry as { messages?: unknown[] }).messages)
      ) {
        return [];
      }
      const rawStatus = (entry as { status: string }).status;
      if (
        rawStatus !== "idle" &&
        rawStatus !== "running" &&
        rawStatus !== "complete" &&
        rawStatus !== "error"
      ) {
        return [];
      }
      const messages = (entry as { messages: unknown[] }).messages.flatMap((message) => {
        if (
          !message ||
          typeof message !== "object" ||
          typeof (message as { id?: unknown }).id !== "string" ||
          typeof (message as { role?: unknown }).role !== "string" ||
          typeof (message as { text?: unknown }).text !== "string" ||
          typeof (message as { createdAt?: unknown }).createdAt !== "string"
        ) {
          return [];
        }
        const role = (message as { role: string }).role;
        if (role !== "user" && role !== "assistant") {
          return [];
        }
        return [
          {
            id: (message as { id: string }).id,
            role,
            text: (message as { text: string }).text,
            createdAt: (message as { createdAt: string }).createdAt,
          } satisfies WorkspaceSearchSessionMessage,
        ];
      });
      const rawResult = (entry as { result?: unknown }).result;
      const normalizedResult =
        rawResult && typeof rawResult === "object" && Array.isArray((rawResult as { sources?: unknown[] }).sources)
          ? {
              summary:
                typeof (rawResult as { summary?: unknown }).summary === "string"
                  ? (rawResult as { summary: string }).summary
                  : "",
              sources: (rawResult as { sources: unknown[] }).sources.flatMap((source) => {
                if (
                  !source ||
                  typeof source !== "object" ||
                  typeof (source as { title?: unknown }).title !== "string" ||
                  typeof (source as { url?: unknown }).url !== "string" ||
                  typeof (source as { note?: unknown }).note !== "string"
                ) {
                  return [];
                }
                return [
                  {
                    title: (source as { title: string }).title,
                    url: (source as { url: string }).url,
                    note: (source as { note: string }).note,
                  } satisfies WorkspaceSearchSessionSource,
                ];
              }),
            }
          : null;
      return [
        {
          id: (entry as { id: string }).id,
          title: (entry as { title: string }).title,
          query: (entry as { query: string }).query,
          status: rawStatus,
          sourceSelectionText:
            typeof (entry as { sourceSelectionText?: unknown }).sourceSelectionText === "string" ||
            (entry as { sourceSelectionText?: unknown }).sourceSelectionText == null
              ? ((entry as { sourceSelectionText?: string | null }).sourceSelectionText ?? null)
              : null,
          createdAt: (entry as { createdAt: string }).createdAt,
          updatedAt: (entry as { updatedAt: string }).updatedAt,
          messages,
          result: normalizedResult,
          lastError:
            typeof (entry as { lastError?: unknown }).lastError === "string" ||
            (entry as { lastError?: unknown }).lastError == null
              ? ((entry as { lastError?: string | null }).lastError ?? null)
              : null,
        } satisfies WorkspaceSearchSession,
      ];
    }),
  );
}

function mergeSession(
  sessions: WorkspaceSearchSession[],
  nextSession: WorkspaceSearchSession,
): WorkspaceSearchSession[] {
  return sortSessions(
    sessions.some((session) => session.id === nextSession.id)
      ? sessions.map((session) => (session.id === nextSession.id ? nextSession : session))
      : [nextSession, ...sessions],
  );
}

function buildSessionPreview(session: WorkspaceSearchSession): string {
  if (session.result?.summary?.trim()) {
    return truncateText(session.result.summary, 88);
  }
  const latestMessage = session.messages[session.messages.length - 1];
  if (latestMessage) {
    return truncateText(latestMessage.text, 88);
  }
  return truncateText(session.query, 88) || "No activity yet";
}

function toAgentChatMessages(session: WorkspaceSearchSession | null): AgentChatMessage[] {
  return (session?.messages ?? []).map((message) => ({
    id: message.id,
    role: message.role,
    text: message.text,
    createdAt: message.createdAt,
  }));
}

function resolveSearchSessionWsUrl(wsPath: string | undefined): string {
  const actionUrl = resolvePhase1ActionEndpointUrl();
  if (!wsPath || wsPath.trim() === "" || wsPath === "/streams/ws") {
    return openclawStreamsWsUrlFromActionUrl(actionUrl);
  }
  const actionEndpoint = new URL(actionUrl);
  const wsUrl = new URL(wsPath, `${actionEndpoint.protocol}//${actionEndpoint.host}`);
  wsUrl.protocol = actionEndpoint.protocol === "https:" ? "wss:" : "ws:";
  return wsUrl.toString();
}

export function WorkspaceSearchSessionPanel({
  sessionId,
  onBack,
}: WorkspaceSearchSessionPanelProps) {
  const listQuery = useActionQuery<
    "center.workspace.searchSessions.list",
    undefined,
    WorkspaceSearchSessionsListResponse
  >("center.workspace.searchSessions.list", undefined);
  const [sessions, setSessions] = useState<WorkspaceSearchSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(sessionId);
  const [streamingText, setStreamingText] = useState("");
  const [streamingToolCalls, setStreamingToolCalls] = useState<AgentChatToolCall[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [, setStatusText] = useState<string>("Ready.");
  const [, setErrorText] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const activeSidRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveSessionId(sessionId);
  }, [sessionId]);

  useEffect(() => {
    if (!listQuery.isSuccess) {
      return;
    }
    const nextSessions = normalizeSessions(listQuery.data?.sessions);
    setSessions(nextSessions);
    setActiveSessionId((current) => {
      if (sessionId && nextSessions.some((session) => session.id === sessionId)) {
        return sessionId;
      }
      if (current && nextSessions.some((session) => session.id === current)) {
        return current;
      }
      return nextSessions[0]?.id ?? null;
    });
  }, [listQuery.data, listQuery.isSuccess, sessionId]);

  useEffect(() => {
    return () => {
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    };
  }, []);

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeSessionId) ?? null,
    [activeSessionId, sessions],
  );
  useRegisterWorkspaceVisibleEntities(
    activeSessionId ? [{ entityType: "searchSession", entityId: activeSessionId }] : [],
  );

  const sessionRows = useMemo<AgentChatThread[]>(
    () =>
      sessions.map((session) => ({
        id: session.id,
        title: session.title,
        preview: buildSessionPreview(session),
        updatedAt: session.updatedAt,
      })),
    [sessions],
  );

  const attachStream = useCallback((sid: string, wsPath?: string) => {
    activeSidRef.current = sid;
    setStreamingText("");
    setStreamingToolCalls([]);
    setIsStreaming(true);
    setStatusText("Searching…");
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    const ws = new WebSocket(resolveSearchSessionWsUrl(wsPath));
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ t: "open", sid }));
    };

    ws.onmessage = (event) => {
      try {
        const frame = JSON.parse(String(event.data)) as {
          sid?: string;
          t?: string;
          d?: unknown;
        };
        if (frame.sid !== sid || frame.t !== "data" || typeof frame.d !== "object" || frame.d == null) {
          return;
        }
        const payload = frame.d as WorkspaceSearchSessionStreamFrame;
        if (payload.type === "status") {
          setStatusText(payload.message);
          return;
        }
        if (payload.type === "text_delta") {
          setStreamingText((current) => current + payload.text);
          return;
        }
        if (payload.type === "tool_call") {
          setStreamingToolCalls((current) => {
            const nextToolCall: AgentChatToolCall = {
              requestId: payload.callId,
              name: payload.name,
              status: "running",
              input: payload.input,
            };
            return current.some((toolCall) => toolCall.requestId === payload.callId)
              ? current.map((toolCall) =>
                  toolCall.requestId === payload.callId ? { ...toolCall, ...nextToolCall } : toolCall,
                )
              : [...current, nextToolCall];
          });
          setStatusText(`Using ${payload.name}…`);
          return;
        }
        if (payload.type === "tool_result") {
          setStreamingToolCalls((current) =>
            current.some((toolCall) => toolCall.requestId === payload.callId)
              ? current.map((toolCall) =>
                  toolCall.requestId === payload.callId
                    ? {
                        ...toolCall,
                        status: payload.isError ? "error" : "completed",
                        output: payload.isError ? undefined : payload.output,
                        error: payload.isError ? payload.output : undefined,
                      }
                    : toolCall,
                )
              : [
                  ...current,
                  {
                    requestId: payload.callId,
                    name: payload.name,
                    status: payload.isError ? "error" : "completed",
                    output: payload.isError ? undefined : payload.output,
                    error: payload.isError ? payload.output : undefined,
                  },
                ],
          );
          setStatusText(
            payload.isError ? `${payload.name} returned an error.` : `${payload.name} finished.`,
          );
          return;
        }
        if (payload.type === "complete") {
          setSessions((current) => mergeSession(current, payload.session));
          setActiveSessionId(payload.session.id);
          setStreamingText("");
          setStreamingToolCalls([]);
          setIsStreaming(false);
          setStatusText("Ready.");
          setErrorText(null);
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        if (payload.type === "error") {
          setIsStreaming(false);
          setStreamingToolCalls([]);
          setStatusText(payload.message);
          setErrorText(payload.message);
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore bad frames
      }
    };

    ws.onclose = () => {
      if (activeSidRef.current !== sid) {
        return;
      }
      activeSidRef.current = null;
      wsRef.current = null;
      setIsStreaming(false);
    };
  }, []);

  const handleSubmit = useCallback(
    async (message: string) => {
      if (isStreaming) {
        return;
      }
      try {
        setErrorText(null);
        const raw = (await runAction({
          action: "center.workspace.searchSessions.send",
          opts: {
            sessionId: activeSessionId ?? undefined,
            message,
            sourceSelectionText: activeSession?.sourceSelectionText ?? null,
            triggerSource: "workspace-search-panel",
          },
        })) as WorkspaceSearchSessionsSendResponse;
        if (!raw.session || typeof raw.sid !== "string" || raw.sid.trim() === "") {
          throw new Error("Search session did not return a live stream id.");
        }
        setSessions((current) => mergeSession(current, raw.session!));
        setActiveSessionId(raw.session.id);
        attachStream(raw.sid, raw.wsPath);
      } catch (error) {
        setIsStreaming(false);
        setStreamingText("");
        setStreamingToolCalls([]);
        setErrorText(
          error instanceof Error && error.message.trim() !== ""
            ? error.message
            : "Unable to run the search.",
        );
      }
    },
    [activeSession?.sourceSelectionText, activeSessionId, attachStream, isStreaming],
  );

  const resultCard =
    activeSession?.result != null ? (
      <section
        style={{
          border: "1px solid var(--workspace-border)",
          borderRadius: "8px",
          background: "var(--workspace-panel-soft)",
          padding: "0.9rem",
          display: "grid",
          gap: "0.7rem",
        }}
      >
        <div style={{ display: "grid", gap: "0.35rem" }}>
          <span
            style={{
              color: "var(--workspace-text-muted)",
              fontSize: "0.76rem",
              textTransform: "none",
            }}
          >
            Search result
          </span>
          <p style={{ margin: 0, color: "var(--workspace-text)", lineHeight: 1.55 }}>
            {activeSession.result.summary}
          </p>
        </div>
        {activeSession.result.sources.length ? (
          <div style={{ display: "grid", gap: "0.45rem" }}>
            {activeSession.result.sources.map((source) => (
              <a
                key={`${source.url}:${source.title}`}
                href={source.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  color: "var(--workspace-accent-cyan)",
                  textDecoration: "none",
                  display: "grid",
                  gap: "0.18rem",
                }}
              >
                <strong style={{ color: "var(--workspace-text)", fontSize: "0.88rem" }}>
                  {source.title}
                </strong>
                <span
                  style={{
                    color: "var(--workspace-text-soft)",
                    fontSize: "0.8rem",
                    lineHeight: 1.45,
                  }}
                >
                  {source.note}
                </span>
              </a>
            ))}
          </div>
        ) : null}
      </section>
    ) : null;

  if (listQuery.isPending) {
    return (
      <DevComponent name="WorkspaceSearchSessionPanel">
        <div style={{ color: "var(--workspace-text-muted)" }}>Loading search sessions…</div>
      </DevComponent>
    );
  }

  if (listQuery.isError) {
    return (
      <DevComponent name="WorkspaceSearchSessionPanel">
        <WorkspaceErrorToast
          actionName="workspace.searchSessions"
          message={listQuery.error instanceof Error ? listQuery.error.message : "Unable to load search sessions."}
        />
      </DevComponent>
    );
  }

  return (
    <DevComponent name="WorkspaceSearchSessionPanel">
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: "0.8rem" }}>
      {resultCard}
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex" }}>
        <AgentChatPanel
          title={activeSession?.title || "Web search"}
          headerActions={
            <>
              <WorkspaceButton appearance="secondaryOutline" type="button" onClick={onBack}>
                Back
              </WorkspaceButton>
              <WorkspaceButton
                appearance="secondaryOutline"
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  setActiveSessionId(null);
                  setStreamingText("");
                  setStreamingToolCalls([]);
                  setStatusText("Ready.");
                  setErrorText(null);
                }}
              >
                New search
              </WorkspaceButton>
            </>
          }
          threads={sessionRows}
          activeThreadId={activeSessionId}
          onSelectThread={
            isStreaming
              ? undefined
              : (nextSessionId) => {
                  setActiveSessionId(nextSessionId);
                  setStreamingText("");
                  setStreamingToolCalls([]);
                  setErrorText(null);
                  setStatusText("Ready.");
                }
          }
          messages={toAgentChatMessages(activeSession)}
          streamingText={activeSession?.id === activeSessionId ? streamingText : ""}
          streamingToolCalls={activeSession?.id === activeSessionId ? streamingToolCalls : []}
          isStreaming={isStreaming}
          inputPlaceholder="Search the web"
          onSubmit={(message) => {
            void handleSubmit(message);
          }}
          emptyState={
            <div className="agent-chat__empty">
              <p className="agent-chat__empty-title">Search the web</p>
              <p className="agent-chat__empty-note">
                Ask for ingredients, comparisons, sourcing, or a concise summary to insert into a note.
              </p>
            </div>
          }
        />
      </div>
    </div>
    </DevComponent>
  );
}
