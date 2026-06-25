import { useState, type CSSProperties, type ReactNode } from "react";
import { normalizeCenterQueryViewData } from "@center/center/workspace/workspaceQueryViewData";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  normalizeWorkspaceDocumentEmbed,
  WorkspaceDocumentEmbedPreview,
} from "./WorkspaceDocumentEmbeds.js";
import {
  normalizeWorkspaceEntityCardsArtifact,
  WorkspaceEntityCardsArtifactView,
} from "./WorkspaceEntityCards.js";
import { AgentChatMarkdownContent } from "./WorkspaceAgentChatPanel.js";
import {
  GeneratedImagesArtifactView,
  normalizeGeneratedImagesArtifact,
} from "./WorkspaceGeneratedImagesArtifact.js";
import {
  normalizeWorkspaceVisualisationArtifact,
  WorkspaceVisualisationArtifactView,
} from "./WorkspaceVisualisationArtifact.js";
import { WorkspaceQueryViewDataRenderer } from "./WorkspaceQueryViewDataRenderer.js";

export type WorkspaceAgentSessionMessage = {
  id: string;
  role: "system" | "user" | "assistant" | "tool";
  text: string;
  createdAt: string;
  toolCallId?: string;
  toolName?: string;
  artifacts?: unknown[];
};

export type WorkspaceAgentSessionTool = {
  name: string;
  description?: string;
};

export type WorkspaceAgentSessionTrigger = {
  source: string;
  label?: string;
  entityType?: string;
  entityId?: string;
};

export type WorkspaceAgentLocation = {
  surface: string;
  label?: string;
  entityType?: string;
  entityId?: string;
  pathname?: string;
  search?: string;
  updatedAt: string;
};

export type WorkspaceAgentSession = {
  id: string;
  title: string;
  kind: string;
  status: "idle" | "running" | "complete" | "error";
  trigger: WorkspaceAgentSessionTrigger;
  location?: WorkspaceAgentLocation;
  model?: string | null;
  createdAt: string;
  updatedAt: string;
  input?: unknown;
  output?: unknown;
  tools?: WorkspaceAgentSessionTool[];
  messages: WorkspaceAgentSessionMessage[];
  lastError?: string | null;
};

const mutedStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const subtlePanelStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.75rem",
  background: "rgba(15, 23, 42, 0.34)",
  padding: "0.7rem",
};

function normalizeTrigger(value: unknown): WorkspaceAgentSessionTrigger {
  if (!value || typeof value !== "object") {
    return { source: "unknown" };
  }
  return {
    source:
      typeof (value as { source?: unknown }).source === "string"
        ? (value as { source: string }).source
        : "unknown",
    label:
      typeof (value as { label?: unknown }).label === "string"
        ? (value as { label: string }).label
        : undefined,
    entityType:
      typeof (value as { entityType?: unknown }).entityType === "string"
        ? (value as { entityType: string }).entityType
        : undefined,
    entityId:
      typeof (value as { entityId?: unknown }).entityId === "string"
        ? (value as { entityId: string }).entityId
        : undefined,
  };
}

function normalizeMessages(value: unknown): WorkspaceAgentSessionMessage[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((message) => {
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
    if (role !== "system" && role !== "user" && role !== "assistant" && role !== "tool") {
      return [];
    }
    return [
      {
        id: (message as { id: string }).id,
        role,
        text: (message as { text: string }).text,
        createdAt: (message as { createdAt: string }).createdAt,
        toolCallId:
          typeof (message as { toolCallId?: unknown }).toolCallId === "string"
            ? (message as { toolCallId: string }).toolCallId
            : undefined,
        toolName:
          typeof (message as { toolName?: unknown }).toolName === "string"
            ? (message as { toolName: string }).toolName
            : undefined,
        artifacts: Array.isArray((message as { artifacts?: unknown }).artifacts)
          ? (message as { artifacts: unknown[] }).artifacts
          : [],
      } satisfies WorkspaceAgentSessionMessage,
    ];
  });
}

function normalizeAgentLocation(value: unknown): WorkspaceAgentLocation | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    typeof (value as { surface?: unknown }).surface !== "string" ||
    typeof (value as { updatedAt?: unknown }).updatedAt !== "string"
  ) {
    return undefined;
  }
  return {
    surface: (value as { surface: string }).surface,
    label:
      typeof (value as { label?: unknown }).label === "string"
        ? (value as { label: string }).label
        : undefined,
    entityType:
      typeof (value as { entityType?: unknown }).entityType === "string"
        ? (value as { entityType: string }).entityType
        : undefined,
    entityId:
      typeof (value as { entityId?: unknown }).entityId === "string"
        ? (value as { entityId: string }).entityId
        : undefined,
    pathname:
      typeof (value as { pathname?: unknown }).pathname === "string"
        ? (value as { pathname: string }).pathname
        : undefined,
    search:
      typeof (value as { search?: unknown }).search === "string"
        ? (value as { search: string }).search
        : undefined,
    updatedAt: (value as { updatedAt: string }).updatedAt,
  };
}

function normalizeTools(value: unknown): WorkspaceAgentSessionTool[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((tool) => {
    if (!tool || typeof tool !== "object" || typeof (tool as { name?: unknown }).name !== "string") {
      return [];
    }
    return [
      {
        name: (tool as { name: string }).name,
        description:
          typeof (tool as { description?: unknown }).description === "string"
            ? (tool as { description: string }).description
            : undefined,
      } satisfies WorkspaceAgentSessionTool,
    ];
  });
}

export function normalizeAgentSession(value: unknown): WorkspaceAgentSession | null {
  if (
    !value ||
    typeof value !== "object" ||
    typeof (value as { id?: unknown }).id !== "string" ||
    typeof (value as { title?: unknown }).title !== "string" ||
    typeof (value as { kind?: unknown }).kind !== "string" ||
    typeof (value as { status?: unknown }).status !== "string" ||
    typeof (value as { createdAt?: unknown }).createdAt !== "string" ||
    typeof (value as { updatedAt?: unknown }).updatedAt !== "string"
  ) {
    return null;
  }
  const status = (value as { status: string }).status;
  if (status !== "idle" && status !== "running" && status !== "complete" && status !== "error") {
    return null;
  }
  return {
    id: (value as { id: string }).id,
    title: (value as { title: string }).title,
    kind: (value as { kind: string }).kind,
    status,
    trigger: normalizeTrigger((value as { trigger?: unknown }).trigger),
    location: normalizeAgentLocation((value as { location?: unknown }).location),
    model:
      typeof (value as { model?: unknown }).model === "string" ||
      (value as { model?: unknown }).model == null
        ? ((value as { model?: string | null }).model ?? null)
        : null,
    createdAt: (value as { createdAt: string }).createdAt,
    updatedAt: (value as { updatedAt: string }).updatedAt,
    input: (value as { input?: unknown }).input,
    output: (value as { output?: unknown }).output,
    tools: normalizeTools((value as { tools?: unknown }).tools),
    messages: normalizeMessages((value as { messages?: unknown }).messages),
    lastError:
      typeof (value as { lastError?: unknown }).lastError === "string" ||
      (value as { lastError?: unknown }).lastError == null
        ? ((value as { lastError?: string | null }).lastError ?? null)
        : null,
  };
}

export function normalizeAgentSessions(value: unknown): WorkspaceAgentSession[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const session = normalizeAgentSession(entry);
    return session ? [session] : [];
  });
}

export function formatAgentSessionTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown time";
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function agentSessionJsonPreview(value: unknown): string {
  if (value == null) {
    return "None";
  }
  if (typeof value === "string") {
    return value;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function SessionMessageArtifacts({ artifacts }: { artifacts?: unknown[] }) {
  const queryViews = (artifacts ?? []).flatMap((artifact) => {
    if (!artifact || typeof artifact !== "object" || (artifact as { type?: unknown }).type !== "queryViewData") {
      return [];
    }
    const viewData = normalizeCenterQueryViewData((artifact as { viewData?: unknown }).viewData);
    return viewData ? [viewData] : [];
  });
  const embeds = (artifacts ?? []).flatMap((artifact) => {
    if (!artifact || typeof artifact !== "object" || (artifact as { type?: unknown }).type !== "documentEmbed") {
      return [];
    }
    const embed = normalizeWorkspaceDocumentEmbed((artifact as { embed?: unknown }).embed);
    return embed ? [embed] : [];
  });
  const entityCardArtifacts = (artifacts ?? []).flatMap((artifact) => {
    const normalized = normalizeWorkspaceEntityCardsArtifact(artifact);
    return normalized ? [normalized] : [];
  });
  const generatedImageArtifacts = (artifacts ?? []).flatMap((artifact) => {
    const normalized = normalizeGeneratedImagesArtifact(artifact);
    return normalized ? [normalized] : [];
  });
  const visualisationArtifacts = (artifacts ?? []).flatMap((artifact) => {
    const normalized = normalizeWorkspaceVisualisationArtifact(artifact);
    return normalized ? [normalized] : [];
  });
  if (
    queryViews.length === 0 &&
    embeds.length === 0 &&
    entityCardArtifacts.length === 0 &&
    generatedImageArtifacts.length === 0 &&
    visualisationArtifacts.length === 0
  ) {
    return null;
  }
  return (
    <div style={{ display: "grid", gap: "0.55rem", marginTop: "0.6rem" }}>
      {queryViews.map((viewData, index) => (
        <div
          key={`query-view:${index}`}
          style={{
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.75rem",
            background: "rgba(15, 23, 42, 0.28)",
            padding: "0.65rem",
            minWidth: 0,
          }}
        >
          <WorkspaceQueryViewDataRenderer value={viewData} dense />
        </div>
      ))}
      {visualisationArtifacts.map((artifact) => (
        <WorkspaceVisualisationArtifactView
          key={`visualisation:${artifact.visualisation.id}`}
          artifact={artifact}
        />
      ))}
      {generatedImageArtifacts.map((artifact, index) => (
        <GeneratedImagesArtifactView key={`generated-images:${index}`} artifact={artifact} />
      ))}
      {embeds.map((embed) => (
        <div
          key={embed.id}
          style={{
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.75rem",
            background: "rgba(15, 23, 42, 0.28)",
            padding: "0.65rem",
          }}
        >
          <WorkspaceDocumentEmbedPreview embed={embed} />
        </div>
      ))}
      {entityCardArtifacts.map((artifact, index) => (
        <WorkspaceEntityCardsArtifactView key={`entity-cards:${index}`} artifact={artifact} />
      ))}
    </div>
  );
}

function DetailBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        border: "1px solid var(--workspace-border)",
        borderRadius: "0.75rem",
        background: "var(--workspace-panel-soft)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "0.55rem 0.7rem",
          borderBottom: "1px solid var(--workspace-border)",
          color: "var(--workspace-text-soft)",
          fontSize: "0.7rem",
          fontWeight: 700,
          textTransform: "none",
          letterSpacing: "0.06em",
        }}
      >
        {title}
      </div>
      <div style={{ padding: "0.7rem", minWidth: 0 }}>{children}</div>
    </section>
  );
}

function SystemPromptDisclosure({
  message,
}: {
  message: WorkspaceAgentSessionMessage;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <section
      style={{
        border: "1px solid rgba(34, 211, 238, 0.22)",
        borderRadius: "0.5rem",
        background: "rgba(8, 47, 73, 0.18)",
        overflow: "hidden",
      }}
    >
      <WorkspaceButton
        appearance="custom"
        type="button"
        aria-expanded={isOpen}
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((current) => !current);
        }}
        style={{
          width: "100%",
          border: 0,
          background: "transparent",
          cursor: "pointer",
          textAlign: "left",
          padding: "0.55rem 0.7rem",
          color: "var(--workspace-text-soft)",
          fontSize: "0.7rem",
          fontWeight: 700,
          letterSpacing: "0.06em",
          textTransform: "none",
        }}
      >
        System prompt · {isOpen ? "Hide" : "Show"}
      </WorkspaceButton>
      {isOpen ? (
        <pre
          style={{
            maxHeight: "18rem",
            margin: 0,
            overflow: "auto",
            borderTop: "1px solid rgba(34, 211, 238, 0.14)",
            color: "var(--workspace-text-soft)",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "0.72rem",
            lineHeight: 1.5,
            padding: "0.7rem",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {message.text}
        </pre>
      ) : null}
    </section>
  );
}

export function WorkspaceAgentSessionSummary({
  session,
  showConversation = false,
}: {
  session: WorkspaceAgentSession;
  showConversation?: boolean;
}) {
  const systemMessage = session.messages.find((message) => message.role === "system") ?? null;
  const conversationMessages = session.messages.filter((message) => message.role !== "system");
  let latestReadableMessage: WorkspaceAgentSessionMessage | null = null;
  for (let index = session.messages.length - 1; index >= 0; index -= 1) {
    const message = session.messages[index];
    if (message.role !== "system") {
      latestReadableMessage = message;
      break;
    }
  }
  const hasAdvancedDetails = Boolean(session.output != null || session.tools?.length || session.input != null);
  return (
    <div style={{ display: "grid", gap: "0.7rem", minWidth: 0 }}>
      <header style={{ display: "grid", gap: "0.25rem", minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.88rem" }}>
            Agent run
          </strong>
          <span style={mutedStyle}>{session.status}</span>
        </div>
        <span style={mutedStyle}>
          {session.title.trim() || "Untitled agent"} · Updated {formatAgentSessionTime(session.updatedAt)}
        </span>
      </header>

      {latestReadableMessage ? (
        <section style={subtlePanelStyle}>
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <span style={{ ...mutedStyle, textTransform: "none", fontWeight: 700 }}>
              Latest message
            </span>
            <div style={{ color: "var(--workspace-text-soft)", lineHeight: 1.5 }}>
              <AgentChatMarkdownContent
                text={latestReadableMessage.text}
                user={latestReadableMessage.role === "user"}
              />
            </div>
            <SessionMessageArtifacts artifacts={latestReadableMessage.artifacts} />
          </div>
        </section>
      ) : (
        <section style={subtlePanelStyle}>
          <span style={mutedStyle}>The chat was created, but no readable message has landed yet.</span>
        </section>
      )}

      {session.lastError ? (
        <section style={{ ...subtlePanelStyle, borderColor: "rgba(248, 113, 113, 0.35)" }}>
          <div style={{ display: "grid", gap: "0.3rem" }}>
            <strong style={{ color: "var(--workspace-accent-red)", fontSize: "0.82rem" }}>
              Run needs attention
            </strong>
            <span style={{ color: "var(--workspace-text-soft)", lineHeight: 1.45 }}>
              {session.lastError}
            </span>
          </div>
        </section>
      ) : null}

      <a
        href="/workspace/chats"
        style={{
          color: "var(--workspace-accent-cyan)",
          fontSize: "0.78rem",
          textDecoration: "none",
          fontWeight: 700,
        }}
      >
        Open full chat history
      </a>

      {hasAdvancedDetails ? (
        <details>
          <summary style={{ ...mutedStyle, cursor: "pointer" }}>Run details</summary>
          <div style={{ display: "grid", gap: "0.7rem", marginTop: "0.7rem" }}>
            <DetailBlock title="Output">
              <pre style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--workspace-text-soft)" }}>
                {agentSessionJsonPreview(session.output)}
              </pre>
            </DetailBlock>
            {session.input != null ? (
              <DetailBlock title="Input">
                <pre style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--workspace-text-soft)" }}>
                  {agentSessionJsonPreview(session.input)}
                </pre>
              </DetailBlock>
            ) : null}
            {session.tools?.length ? (
              <DetailBlock title="Tools">
                <div style={{ display: "grid", gap: "0.45rem" }}>
                  {session.tools.map((tool) => (
                    <div key={tool.name} style={{ display: "grid", gap: "0.15rem" }}>
                      <strong style={{ color: "var(--workspace-text)", fontSize: "0.8rem" }}>
                        {tool.name}
                      </strong>
                      {tool.description ? (
                        <span style={{ ...mutedStyle, lineHeight: 1.45 }}>{tool.description}</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </DetailBlock>
            ) : null}
          </div>
        </details>
      ) : null}

      {showConversation ? (
        <DetailBlock title="Conversation">
          {systemMessage || conversationMessages.length ? (
            <div style={{ display: "grid", gap: "0.55rem" }}>
              {systemMessage ? <SystemPromptDisclosure message={systemMessage} /> : null}
              {conversationMessages.map((message) => (
                <div
                  key={message.id}
                  style={{
                    display: "grid",
                    gap: "0.2rem",
                    padding: "0.55rem",
                    borderRadius: "0.55rem",
                    background:
                      message.role === "user"
                        ? "rgba(34, 211, 238, 0.08)"
                        : "rgba(148, 163, 184, 0.07)",
                  }}
                >
                  <span style={{ ...mutedStyle, textTransform: "none", fontWeight: 700 }}>
                    {message.role} · {formatAgentSessionTime(message.createdAt)}
                  </span>
                  <div style={{ color: "var(--workspace-text-soft)", lineHeight: 1.45 }}>
                    <AgentChatMarkdownContent text={message.text} user={message.role === "user"} />
                  </div>
                  <SessionMessageArtifacts artifacts={message.artifacts} />
                </div>
              ))}
            </div>
          ) : (
            <span style={mutedStyle}>No conversation messages yet.</span>
          )}
        </DetailBlock>
      ) : null}
    </div>
  );
}
