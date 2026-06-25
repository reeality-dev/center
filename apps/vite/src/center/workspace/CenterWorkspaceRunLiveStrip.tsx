import { runAction } from "@center/center/action-client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CenterRuntimeRunMessage } from "@center/openclaw/features/core/types/center-api-runtime-run";

import { resolvePhase1ActionEndpointUrl, openclawStreamsWsUrlFromActionUrl } from "../../phase1WebEnv.js";
import { centerBrandSemanticColor } from "./centerBrandPalette.js";
import { parseCenterRunLiveWirePayload } from "./parseCenterRunLiveEnvelope.js";
import { useCenterSession } from "./CenterSessionContext.js";

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.85rem" };
const liveLabelStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  borderRadius: "999px",
  border: "1px solid #252528",
  padding: "0.05rem 0.4rem",
  fontSize: "0.72rem",
  lineHeight: 1.3,
  color: "#cbd5e1",
  background: "rgba(15, 23, 42, 0.65)",
};

const MAX_RECONNECT_ATTEMPTS = 5;
const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 8000;

type SubscribeOk = {
  sid: string;
  wsPath?: string;
  envelopeVersion?: number;
  initialMessages?: unknown[];
  /** Hub seq watermark from subscribe (TRF-028); avoids seeding dedupe from snapshot length alone. */
  initialLiveSeqMax?: number;
};

/** Max `seq` from subscribe `initialMessages` entries shaped as envelopes (`{ seq, event }` / v1). */
function maxSeqFromInitialMessagesPayload(raw: unknown): number {
  if (!Array.isArray(raw)) return 0;
  let max = 0;
  for (const m of raw) {
    if (m != null && typeof m === "object") {
      const seq = (m as { seq?: unknown }).seq;
      if (typeof seq === "number" && Number.isFinite(seq) && seq > max) {
        max = seq;
      }
    }
  }
  return max;
}

function normalizeInitialMessages(raw: unknown): CenterRuntimeRunMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: CenterRuntimeRunMessage[] = [];
  for (const m of raw) {
    if (m != null && typeof m === "object" && typeof (m as { kind?: unknown }).kind === "string") {
      out.push(m as CenterRuntimeRunMessage);
    }
  }
  return out;
}

type LiveStripPresentation = "default" | "research";

type TranscriptRow = {
  id: string;
  label: string;
  title?: string;
  text: string;
  at?: string;
  tone?: "default" | "accent" | "good" | "warn" | "bad";
};

function includeResearchTranscriptMessage(msg: CenterRuntimeRunMessage): boolean {
  switch (msg.kind) {
    case "acknowledge":
    case "start":
    case "progress":
    case "assistant":
    case "artifact":
    case "complete":
    case "fail":
    case "reject":
      return true;
    default:
      return false;
  }
}

function lineToneFromMessage(
  msg: CenterRuntimeRunMessage,
): TranscriptRow["tone"] {
  switch (msg.kind) {
    case "assistant":
    case "complete":
      return "good";
    case "progress":
    case "event":
    case "artifact":
      return "accent";
    case "tool":
      return "warn";
    case "fail":
    case "reject":
      return "bad";
    default:
      return "default";
  }
}

function lineLabelFromMessage(msg: CenterRuntimeRunMessage): string {
  switch (msg.kind) {
    case "assistant":
      return "Agent";
    case "progress":
      return "Update";
    case "event":
      return "Event";
    case "tool":
      return "Step";
    case "artifact":
      return "Output";
    case "complete":
      return "Complete";
    case "fail":
    case "reject":
      return "Issue";
    case "acknowledge":
    case "start":
      return "Start";
    default:
      return "Update";
  }
}

function prettifyMachineLabel(raw: string): string {
  return raw
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function prettifyToolName(toolName: string): string {
  const normalized = toolName.trim();
  if (normalized === "") {
    return "Tool";
  }
  if (/web.*search|search.*web/i.test(normalized)) {
    return "Web search";
  }
  if (/web.*open|browser.*open|page.*open/i.test(normalized)) {
    return "Open source";
  }
  if (/read.*file|file.*read/i.test(normalized)) {
    return "Read file";
  }
  if (/write.*file|file.*write/i.test(normalized)) {
    return "Write file";
  }
  if (/render|preview/i.test(normalized)) {
    return "Render result";
  }
  return prettifyMachineLabel(normalized);
}

function formatCompactTimestamp(at?: string): string | null {
  if (typeof at !== "string" || at.trim() === "") {
    return null;
  }
  const parsed = new Date(at);
  if (Number.isNaN(parsed.getTime())) {
    return at;
  }
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

function stableOneLine(value: unknown): string {
  if (value == null) {
    return "";
  }
  try {
    const json = JSON.stringify(value);
    if (typeof json !== "string") {
      return "";
    }
    return json.replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

function formatPersistedLine(msg: CenterRuntimeRunMessage): string {
  switch (msg.kind) {
    case "progress":
      return msg.message ? msg.message : "Working…";
    case "assistant":
      return msg.text ? msg.text : "Agent replied.";
    case "fail":
    case "reject":
      return msg.reason?.message ?? msg.reason?.code ?? "Run failed.";
    case "event":
      return msg.name ? msg.name : "Event recorded.";
    case "tool": {
      const detail = [msg.toolName, msg.phase].filter(Boolean).join(" · ");
      return detail || "Step recorded.";
    }
    case "artifact":
      return msg.artifact.label ?? msg.artifact.artifactId ?? "Output saved.";
    case "acknowledge":
      return "Research accepted.";
    case "start":
      return msg.phase ? `Started ${msg.phase}.` : "Research started.";
    case "complete":
      return msg.summary ? msg.summary : "Research complete.";
    default:
      return msg.kind;
  }
}

function formatLiveLine(msg: CenterRuntimeRunMessage): string {
  switch (msg.kind) {
    case "progress": {
      const parts = [msg.message, typeof msg.percent === "number" ? `${msg.percent}%` : ""].filter(Boolean);
      return parts.length > 0 ? parts.join(" · ") : "Working…";
    }
    case "assistant":
      return msg.text ? msg.text : "Agent replied.";
    case "fail":
    case "reject":
      return msg.reason?.message ?? msg.reason?.code ?? msg.kind;
    case "event":
      return msg.name ? msg.name : "Event recorded.";
    case "tool": {
      const detail = [msg.toolName, msg.phase].filter(Boolean).join(" · ");
      return detail || "Step recorded.";
    }
    case "artifact":
      return msg.artifact.label ?? msg.artifact.artifactId ?? "Output saved.";
    case "complete":
      return msg.summary ? msg.summary : "Research complete.";
    case "acknowledge":
      return "Research accepted.";
    case "start":
      return msg.phase ? `Started ${msg.phase}.` : "Research started.";
    default:
      return msg.kind;
  }
}

function simplifyResearchProgressText(text: string | undefined): string | null {
  const trimmed = text?.trim() ?? "";
  if (trimmed === "") {
    return null;
  }
  if (/run accepted|research submit acceptance/i.test(trimmed)) {
    return "Research accepted.";
  }
  if (/starting .*fetch session|gathering source material|broker probe complete/i.test(trimmed)) {
    return "The agent started gathering source material.";
  }
  if (/run failed|failed:/i.test(trimmed)) {
    return "The run stopped before the result was ready.";
  }
  if (
    /center api runtime dispatch|durableRunId=|tenant=|workflowFamily=|bundle=|userRef=/i.test(
      trimmed,
    )
  ) {
    return null;
  }
  if (
    /detached|nexus-go|openclaw|built-modules\/|gateway to apply|plugin|heartbeat/i.test(
      trimmed,
    )
  ) {
    return null;
  }
  return trimmed;
}

function shouldHideResearchEvent(name: string, data: Record<string, unknown> | undefined): boolean {
  const haystack = `${name} ${stableOneLine(data)}`.trim();
  if (haystack === "") {
    return true;
  }
  return /tools\.web\.search\.provider|detached|heartbeat|transport|bundle|durablerunid|workflowfamily|tenant=|userref=|openclaw|nexus-go|gateway to apply|plugin/i.test(
    haystack,
  );
}

function buildResearchTranscriptRow(
  msg: CenterRuntimeRunMessage,
): TranscriptRow | null {
  switch (msg.kind) {
    case "acknowledge":
      return null;
    case "start":
      return {
        id: "",
        label: "Start",
        title: "Research started",
        text: "The agent has begun working on the question.",
        at: msg.at,
        tone: "accent",
      };
    case "progress": {
      const text = simplifyResearchProgressText(msg.message);
      if (text == null) {
        return null;
      }
      return {
        id: "",
        label: "Update",
        title: "Research step",
        text,
        at: msg.at,
        tone: "accent",
      };
    }
    case "assistant":
      return msg.text?.trim()
        ? {
            id: "",
            label: "Agent",
            title: "Research note",
            text: msg.text.trim(),
            at: msg.at,
            tone: "good",
          }
        : null;
    case "tool":
      return {
        id: "",
        label: "Tool",
        title: prettifyToolName(msg.toolName),
        text:
          msg.phase === "started"
            ? "Started"
            : msg.phase === "failed"
              ? "Failed"
              : "Completed",
        at: msg.at,
        tone: msg.phase === "failed" ? "bad" : "warn",
      };
    case "event": {
      const eventName = msg.name?.trim() ?? "";
      const eventData = msg.data as Record<string, unknown> | undefined;
      if (shouldHideResearchEvent(eventName, eventData)) {
        return null;
      }
      const dataSummary = stableOneLine(eventData);
      const looksLikeSubagent =
        /subagent|branch|delegate/i.test(eventName) ||
        /subagent|branch|delegate/i.test(dataSummary);
      return {
        id: "",
        label: looksLikeSubagent ? "Subagent" : "Event",
        title: prettifyMachineLabel(eventName || "event"),
        text: dataSummary !== "" ? dataSummary : "Activity recorded.",
        at: msg.at,
        tone: looksLikeSubagent ? "warn" : "accent",
      };
    }
    case "artifact": {
      const label = msg.artifact.label?.trim() || msg.artifact.artifactId?.trim() || "";
      if (label === "" || /acceptance/i.test(label)) {
        return null;
      }
      return {
        id: "",
        label: "Result",
        title: "Output updated",
        text: label,
        at: msg.at,
        tone: "good",
      };
    }
    case "complete":
      return {
        id: "",
        label: "Synthesis",
        title: "Research finished",
        text: msg.summary?.trim() || "Research finished.",
        at: msg.at,
        tone: "good",
      };
    case "fail":
    case "reject":
      return {
        id: "",
        label: "Issue",
        title: "Research stopped",
        text: "The run stopped before the result was ready.",
        at: msg.at,
        tone: "bad",
      };
    default:
      return null;
  }
}

function researchStatusLabel(status: string): string {
  switch (status) {
    case "Connecting live updates…":
      return "Connecting…";
    case "Live updates connected.":
      return "Listening";
    case "Live updates dropped. Retrying…":
      return "Reconnecting…";
    case "Live stream stopped after max reconnect attempts.":
      return "Live updates paused";
    default:
      return status.replace(/^Trying again in .*?\)\u2026$/, "Reconnecting…");
  }
}

function researchEmptyStateMessage(status: string): string {
  const normalized = researchStatusLabel(status);
  if (normalized === "Connecting…" || normalized === "Reconnecting…") {
    return "Connecting to the live research trail…";
  }
  if (normalized === "Live updates paused") {
    return "Live updates paused. Plan, source work, and findings will appear again when the connection resumes.";
  }
  return "No readable research steps yet. The plan, source work, findings, and synthesis will appear here as soon as the run starts surfacing them.";
}

/**
 * TRF-028/029 minimal transport: subscribe via `center.run.subscribe`, then ActionStream WS with typed `d`.
 * Seeds from `initialMessages`, appends live frames, reconnects with backoff after WS close/error.
 */
export function CenterWorkspaceRunLiveStrip({
  runId,
  tenantId,
  presentation = "default",
  question,
}: {
  runId: string;
  tenantId: string | null;
  presentation?: LiveStripPresentation;
  question?: string;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const [transcript, setTranscript] = useState<TranscriptRow[]>([]);
  const [status, setStatus] = useState<string>("Connecting live updates…");
  const wsRef = useRef<WebSocket | null>(null);
  const lastSeqRef = useRef(0);
  const establishGenRef = useRef(0);

  useEffect(() => {
    if (!isAuthReady || !isAuthenticated || tenantId == null || tenantId === "") {
      return;
    }
    let cancelled = false;
    let reconnectAttempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const actionUrl = resolvePhase1ActionEndpointUrl();
    const wsUrl = openclawStreamsWsUrlFromActionUrl(actionUrl);

    const clearRetry = () => {
      if (retryTimer != null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      reconnectAttempts += 1;
      if (reconnectAttempts > MAX_RECONNECT_ATTEMPTS) {
        setStatus("Live stream stopped after max reconnect attempts.");
        return;
      }
      const exp = Math.min(BASE_BACKOFF_MS * 2 ** (reconnectAttempts - 1), MAX_BACKOFF_MS);
        setStatus(`Trying again in ${Math.round(exp / 100) / 10}s (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})…`);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void establish();
      }, exp);
    };

    const establish = async () => {
      if (cancelled) return;
      const gen = ++establishGenRef.current;
      try {
        try {
          wsRef.current?.close();
        } catch {
          /* ignore */
        }
        wsRef.current = null;

        setStatus(
          reconnectAttempts === 0
            ? "Connecting live updates…"
            : `Reconnecting (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})…`,
        );
        const raw = (await runAction({
          action: "center.run.subscribe",
          opts: {
            durableRunId: runId,
            tenantId,
          },
        })) as SubscribeOk;
        if (cancelled || gen !== establishGenRef.current) return;
        const sid = typeof raw.sid === "string" ? raw.sid : "";
        if (!sid) {
          if (!cancelled) {
            setStatus("Subscribe response missing sid.");
            scheduleReconnect();
          }
          return;
        }
        if (cancelled || gen !== establishGenRef.current) return;

        const initial = normalizeInitialMessages(raw.initialMessages);
        const seedRows: TranscriptRow[] = initial.flatMap((message, i) => {
          if (presentation === "research" && !includeResearchTranscriptMessage(message)) {
            return [];
          }
          if (presentation === "research") {
            const row = buildResearchTranscriptRow(message);
            if (row == null) {
              return [];
            }
            return [
              {
                ...row,
                id: `p-${runId}-${i}`,
              },
            ];
          }
          const text = formatPersistedLine(message);
          if (text == null || text.trim() === "") return [];
          return [
            {
              id: `p-${runId}-${i}`,
              label: lineLabelFromMessage(message),
              text,
              at: message.at,
              tone: lineToneFromMessage(message),
            },
          ];
        });
        const seqFromPayload = maxSeqFromInitialMessagesPayload(raw.initialMessages);
        const seqWatermark =
          typeof raw.initialLiveSeqMax === "number" && Number.isFinite(raw.initialLiveSeqMax)
            ? raw.initialLiveSeqMax
            : 0;
        // When subscribe includes per-frame `seq` (envelopes), trust max(seq, watermark). Otherwise cap by
        // Mongo snapshot length so hub seq > message count (e.g. artifact live publishes) does not suppress
        // ring replay; restart (watermark 0) still yields 0 via min(length, 0).
        lastSeqRef.current =
          seqFromPayload > 0
            ? Math.max(seqFromPayload, seqWatermark)
            : Math.min(initial.length, seqWatermark);

        if (!cancelled && gen === establishGenRef.current) {
          setTranscript(seedRows);
          setStatus("Live updates connected.");
        }

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled || gen !== establishGenRef.current) return;
          reconnectAttempts = 0;
          ws.send(JSON.stringify({ t: "open", sid }));
        };

        ws.onmessage = (ev) => {
          if (cancelled || gen !== establishGenRef.current) return;
          try {
            const frame = JSON.parse(String(ev.data)) as {
              sid?: string;
              t?: string;
              d?: unknown;
            };
            if (frame.sid !== sid || frame.t !== "data") return;
            const parsed = parseCenterRunLiveWirePayload(frame.d);
            if (parsed == null) return;
            if (parsed.seq <= lastSeqRef.current) return;
            lastSeqRef.current = parsed.seq;
            if (presentation === "research" && !includeResearchTranscriptMessage(parsed.event)) {
              return;
            }
            if (presentation === "research") {
              const row = buildResearchTranscriptRow(parsed.event);
              if (row == null) {
                return;
              }
              setTranscript((prev) => [
                ...prev,
                {
                  ...row,
                  id: `s-${runId}-${parsed.seq}`,
                },
              ]);
              return;
            }
            const text = formatLiveLine(parsed.event);
            if (text == null || text.trim() === "") {
              return;
            }
            const row: TranscriptRow = {
              id: `s-${runId}-${parsed.seq}`,
              label: lineLabelFromMessage(parsed.event),
              text,
              at: parsed.event.at,
              tone: lineToneFromMessage(parsed.event),
            };
            setTranscript((prev) => [...prev, row]);
          } catch {
            // ignore bad frames
          }
        };

        ws.onerror = () => {
          if (!cancelled && gen === establishGenRef.current) {
            setStatus("Live updates dropped. Retrying…");
          }
        };

        ws.onclose = () => {
          if (cancelled || gen !== establishGenRef.current) return;
          try {
            if (wsRef.current === ws) wsRef.current = null;
          } catch {
            /* ignore */
          }
          scheduleReconnect();
        };
      } catch (e) {
        if (!cancelled) {
          setStatus(e instanceof Error ? e.message : String(e));
          scheduleReconnect();
        }
      }
    };

    void establish();

    return () => {
      cancelled = true;
      clearRetry();
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    };
  }, [isAuthReady, isAuthenticated, runId, tenantId]);

  if (!isAuthReady) {
    return <p style={{ ...muted, margin: "0.75rem 0 0" }}>Live tail: session loading…</p>;
  }
  if (!isAuthenticated) {
    return null;
  }
  if (tenantId == null || tenantId === "") {
    return null;
  }

  return (
    <div style={{ marginTop: "0.5rem" }} aria-live="polite">
      <p style={{ margin: "0 0 0.35rem", fontSize: "0.76rem", color: "#64748b" }}>
        <span style={{ ...muted, fontSize: "0.76rem" }}>
          {presentation === "research" ? "Research trail" : "Live"}
        </span>{" "}
        · {presentation === "research" ? researchStatusLabel(status) : status}
      </p>
      <div
        style={{
          maxHeight: presentation === "research" ? "16rem" : "11rem",
          overflowY: "auto",
          borderRadius: "4px",
          padding: presentation === "research" ? "0.6rem 0.65rem" : "0.4rem 0.5rem",
          background: presentation === "research" ? "rgba(15, 23, 42, 0.6)" : "rgba(15, 23, 42, 0.45)",
          fontSize: presentation === "research" ? "0.84rem" : "0.8rem",
          color: "#cbd5e1",
          lineHeight: 1.3,
          border: presentation === "research" ? "1px solid #252528" : undefined,
        }}
      >
        {presentation === "research" && question?.trim() ? (
          <div
            style={{
              marginBottom: transcript.length > 0 ? "0.55rem" : "0.35rem",
              display: "grid",
              gap: "0.25rem",
              border: "1px solid rgba(51, 65, 85, 0.9)",
              background: "rgba(2, 6, 23, 0.66)",
              padding: "0.6rem 0.65rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
              <span style={{ ...liveLabelStyle, color: centerBrandSemanticColor("info") }}>Question</span>
            </div>
            <div style={{ color: "#e2e8f0", lineHeight: 1.45 }}>{question.trim()}</div>
          </div>
        ) : null}
        {transcript.length === 0 ? (
          <span style={{ color: "#64748b" }}>
            {presentation === "research" ? researchEmptyStateMessage(status) : "No messages yet."}
          </span>
        ) : (
          <>
            {transcript.map((row) => (
            <div
              key={row.id}
              style={{
                marginBottom: presentation === "research" ? "0.45rem" : "0.2rem",
                display: "grid",
                gap: "0.18rem",
                ...(presentation === "research"
                  ? {
                      border: "1px solid rgba(51, 65, 85, 0.9)",
                      background: "rgba(2, 6, 23, 0.58)",
                      padding: "0.6rem 0.65rem",
                    }
                  : {}),
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                <span
                  style={{
                    ...liveLabelStyle,
                    color:
                      row.tone === "good"
                        ? centerBrandSemanticColor("success")
                        : row.tone === "bad"
                          ? centerBrandSemanticColor("error")
                          : row.tone === "warn"
                            ? centerBrandSemanticColor("warning")
                            : row.tone === "accent"
                              ? centerBrandSemanticColor("info")
                              : "var(--workspace-text-soft)",
                  }}
                >
                  {row.label}
                </span>
                {presentation === "research" && row.title ? (
                  <strong style={{ color: "#e2e8f0", fontSize: "0.84rem" }}>{row.title}</strong>
                ) : null}
                {presentation === "research" && row.at ? (
                  <span style={{ color: "#64748b", fontSize: "0.76rem" }}>
                    {formatCompactTimestamp(row.at) ?? row.at}
                  </span>
                ) : null}
              </div>
              <div>{row.text}</div>
            </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
