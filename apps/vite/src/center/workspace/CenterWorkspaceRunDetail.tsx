import { useActionQuery } from "@center/center";
import { useEffect, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { centerBrandSemanticColor } from "./centerBrandPalette.js";
import { buildWorkspacePreviewSearch, getWorkspaceArtifactPreviewTarget } from "./workspacePreviewRouting.js";
import { CenterWorkspaceRunLiveStrip } from "./CenterWorkspaceRunLiveStrip.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspacePersistedColumnSplit } from "./WorkspacePersistedColumnSplit.js";
import {
  WorkspaceListDetailLoadingState,
  WorkspaceListEmptyState,
} from "./WorkspaceUiPrimitives.js";
import { WORKSPACE_NAV_LINK_CLASS } from "./WorkspaceButton.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

type RunMessageRow = {
  kind: string;
  at?: string;
  content: string;
};

type RunArtifactRow = {
  artifactId?: unknown;
  kind?: unknown;
  label?: unknown;
  registeredAt?: unknown;
  phase?: unknown;
  persistenceStatus?: unknown;
  failureMessage?: unknown;
  navigationUris?: unknown;
  navigationPaths?: unknown;
};

type RunDetailPayload = {
  durableRunId: string | null;
  tenantId: string | null;
  lifecycleStatus: string | null;
  phase: string | null;
  terminalAt: string | null;
  lastFailureReason: { code?: string; message?: string; reasonKind?: string } | null;
  harnessSummary: {
    harnessKind: string;
    label?: string;
    model?: string;
    provider?: string;
    workflowFamilyId?: string;
    promptBundleVersionId?: string;
  } | null;
  usageSummary: {
    model?: string;
    provider?: string;
    promptTokens: number;
    completionTokens: number;
    cachedPromptTokens: number;
    estimatedCostUsd: number;
    providerCallCount: number;
    cacheHitCount: number;
    cacheMissCount: number;
    turnCount: number;
  } | null;
  usageTurns: {
    label?: string;
    at?: string;
    model?: string;
    provider?: string;
    promptTokens: number;
    completionTokens: number;
    cachedPromptTokens?: number;
    estimatedCostUsd: number;
    providerCallCount: number;
    cacheHit: boolean;
  }[];
  submission: {
    goal: string;
    workspaceFileIds: string[];
    workspaceId: string;
  } | null;
  workspaceComputer: {
    status?: string;
    summary?: string;
    launchRequestedAt?: string;
    claimedAt?: string;
    lastHeartbeatAt?: string;
    lastKeepaliveAt?: string;
    lastFailureAt?: string;
    lastFailureMessage?: string;
    lastFailureLogTail?: string;
    lastShutdownAt?: string;
    lastShutdownReason?: string;
    runnerKind?: string;
    runnerHandle?: string;
    processId?: number;
    containerId?: string;
    publishedPreviewHost?: string;
    publishedPreviewPort?: number;
    publishedPreviewUrl?: string;
    idleExpiresAt?: string;
  } | null;
  inspectableArtifacts: {
    promptSession?: {
      command: string[];
      cwd: string;
      exitCode: number | null;
      durationMs?: number;
      stdout?: string;
      stderr?: string;
    };
    worldnewsSessions?: {
      fetch: {
        command: string[];
        cwd: string;
        exitCode: number | null;
        durationMs?: number;
        stdout?: string;
        stderr?: string;
      };
      jokes: {
        command: string[];
        cwd: string;
        exitCode: number | null;
        durationMs?: number;
        stdout?: string;
        stderr?: string;
      };
    };
    rawAgentJson?: unknown;
    openClawExecutionTarget?: {
      kind: string;
      detail: string;
      workspaceId?: string;
    };
  } | null;
  executionInspection: {
    summary: string;
    executionKind: string;
    heartbeatStatus: "fresh" | "stale" | "missing" | "unknown" | "completed";
    handle?: string;
    owner?: string;
    pid?: string;
    heartbeatAt?: string;
    startedAt?: string;
    updatedAt?: string;
    executionState?: string;
    phase2Progress: Array<{
      at: string;
      message: string;
    }>;
  } | null;
  messages: RunMessageRow[];
  artifacts: RunArtifactRow[];
  createdAt: string | null;
  updatedAt: string | null;
  error?: string;
};

const sectionStyle: CSSProperties = {
  marginTop: "0.65rem",
  maxWidth: "48rem",
};

const scrollStyle: CSSProperties = {
  maxHeight: "220px",
  overflowY: "auto",
  border: "1px solid #252528",
  borderRadius: "0.35rem",
  padding: "0.5rem 0.55rem",
  background: "rgba(15, 23, 42, 0.6)",
  fontSize: "0.82rem",
};

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.9rem" };

const addressInputStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  border: "1px solid rgba(148, 163, 184, 0.18)",
  background: "rgba(15, 23, 42, 0.85)",
  color: "#e2e8f0",
  font: "inherit",
  fontSize: "0.82rem",
  padding: "0.3rem 0.45rem",
};

const previewStateStyle: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.78rem",
};

function formatShortContent(s: string, max = 200): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0.00";
  return `$${value.toFixed(value >= 1 ? 2 : 4)}`;
}

function persistenceLabel(
  status: unknown,
): "ok" | "missing" | "failed" | "unknown" {
  if (status === "ok" || status === "missing" || status === "failed") return status;
  return "unknown";
}

function looksLikeHttpUrl(s: string): boolean {
  return /^https?:\/\//i.test(s.trim());
}

function stringArrayFromUnknown(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string");
}

function persistenceColor(
  status: "ok" | "missing" | "failed" | "unknown",
): string {
  switch (status) {
    case "ok":
      return centerBrandSemanticColor("success");
    case "failed":
      return centerBrandSemanticColor("error");
    case "missing":
      return "var(--workspace-accent-pink)";
    default:
      return centerBrandSemanticColor("neutral");
  }
}

function formatWorkspaceRuntimePreviewEndpoint(
  snapshot: RunDetailPayload["workspaceComputer"],
): string | null {
  if (snapshot == null) return null;
  if (
    typeof snapshot.publishedPreviewHost === "string" &&
    snapshot.publishedPreviewHost.trim() !== "" &&
    typeof snapshot.publishedPreviewPort === "number" &&
    Number.isFinite(snapshot.publishedPreviewPort)
  ) {
    return `${snapshot.publishedPreviewHost}:${snapshot.publishedPreviewPort}`;
  }
  if (typeof snapshot.publishedPreviewUrl === "string" && snapshot.publishedPreviewUrl.trim() !== "") {
    return snapshot.publishedPreviewUrl;
  }
  return null;
}

function renderInspectableSession(
  label: string,
  session:
    | NonNullable<RunDetailPayload["inspectableArtifacts"]>["promptSession"]
    | NonNullable<NonNullable<RunDetailPayload["inspectableArtifacts"]>["worldnewsSessions"]>["fetch"],
) {
  if (session == null) return null;
  return (
    <details style={{ marginTop: "0.45rem" }}>
      <summary style={{ cursor: "pointer", color: "#e2e8f0" }}>
        {label}
        {session.exitCode != null ? ` · exit ${String(session.exitCode)}` : ""}
        {session.durationMs != null ? ` · ${String(session.durationMs)}ms` : ""}
      </summary>
      <div style={{ marginTop: "0.45rem" }}>
        <div style={{ ...muted, fontSize: "0.78rem" }}>Command</div>
        <pre style={{ ...scrollStyle, margin: "0.2rem 0 0", whiteSpace: "pre-wrap" }}>
          {session.command.join(" ")}
        </pre>
        <div style={{ ...muted, marginTop: "0.45rem", fontSize: "0.78rem" }}>Working directory</div>
        <pre style={{ ...scrollStyle, margin: "0.2rem 0 0", whiteSpace: "pre-wrap" }}>{session.cwd}</pre>
        {session.stderr ? (
          <>
            <div style={{ ...muted, marginTop: "0.45rem", fontSize: "0.78rem" }}>stderr</div>
            <pre style={{ ...scrollStyle, margin: "0.2rem 0 0", whiteSpace: "pre-wrap" }}>{session.stderr}</pre>
          </>
        ) : null}
        {session.stdout ? (
          <>
            <div style={{ ...muted, marginTop: "0.45rem", fontSize: "0.78rem" }}>stdout</div>
            <pre style={{ ...scrollStyle, margin: "0.2rem 0 0", whiteSpace: "pre-wrap" }}>{session.stdout}</pre>
          </>
        ) : null}
      </div>
    </details>
  );
}

type ResearchSurfaceRow = {
  id: string;
  label: string;
  detail: string;
  meta?: string;
  state: "complete" | "active" | "upcoming" | "failed";
};

const researchHeroStyle: CSSProperties = {
  display: "grid",
  gap: "0.7rem",
  minHeight: 0,
};

const researchPanelStyle: CSSProperties = {
  border: "1px solid #252528",
  borderRadius: "0.75rem",
  background: "rgba(15, 23, 42, 0.58)",
  padding: "0.9rem 1rem",
};

const researchLabelStyle: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.76rem",
  textTransform: "none",
  letterSpacing: "0.08em",
};

const researchStatusPillStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  borderRadius: "999px",
  border: "1px solid #252528",
  padding: "0.18rem 0.55rem",
  fontSize: "0.76rem",
  color: "#cbd5e1",
  background: "rgba(15, 23, 42, 0.75)",
};

const researchTimelineGridStyle: CSSProperties = {
  display: "grid",
  gap: "0.55rem",
};

const researchStageCardStyle: CSSProperties = {
  border: "1px solid rgba(51, 65, 85, 0.9)",
  borderRadius: "0.65rem",
  background: "rgba(2, 6, 23, 0.66)",
  padding: "0.65rem 0.7rem",
  display: "grid",
  gap: "0.2rem",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  alignItems: "start",
};

const researchSignalGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(8rem, 1fr))",
  gap: "0.55rem",
};

const researchSignalCardStyle: CSSProperties = {
  border: "1px solid rgba(51, 65, 85, 0.9)",
  borderRadius: "0.65rem",
  background: "rgba(2, 6, 23, 0.66)",
  padding: "0.65rem 0.7rem",
  display: "grid",
  gap: "0.18rem",
};

const researchNoticeStyle: CSSProperties = {
  border: "1px solid rgba(125, 211, 252, 0.35)",
  borderRadius: "0.65rem",
  background: "rgba(8, 47, 73, 0.28)",
  padding: "0.75rem 0.8rem",
  display: "grid",
  gap: "0.22rem",
};

const researchPreviewShellStyle: CSSProperties = {
  border: "1px solid rgba(51, 65, 85, 0.9)",
  borderRadius: "0.75rem",
  background: "rgba(2, 6, 23, 0.8)",
  minHeight: "36rem",
  display: "grid",
  gridTemplateRows: "auto auto minmax(0, 1fr)",
};

const researchPreviewHeaderStyle: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  alignItems: "center",
  flexWrap: "wrap",
  padding: "0.8rem 0.9rem 0.65rem",
  borderBottom: "1px solid rgba(51, 65, 85, 0.9)",
};

const researchPreviewBarStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  gap: "0.45rem",
  alignItems: "center",
  padding: "0.65rem 0.9rem",
  borderBottom: "1px solid rgba(51, 65, 85, 0.9)",
};

const researchPreviewFrameStyle: CSSProperties = {
  width: "100%",
  height: "100%",
  minHeight: "28rem",
  border: "none",
  background: "#ffffff",
};

const researchPreviewPlaceholderStyle: CSSProperties = {
  padding: "1rem 0.9rem",
  display: "grid",
  gap: "0.85rem",
  alignContent: "start",
};

const researchOutputCardStyle: CSSProperties = {
  border: "1px solid rgba(51, 65, 85, 0.85)",
  borderRadius: "0.65rem",
  background: "rgba(15, 23, 42, 0.52)",
  padding: "0.7rem 0.75rem",
  display: "grid",
  gap: "0.35rem",
};

function humanizeRuntimeLabel(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  if (value === "") {
    return "Unknown";
  }
  return value
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatElapsed(startAt: string | null, endAt?: string | null): string | null {
  if (typeof startAt !== "string" || startAt.trim() === "") {
    return null;
  }
  const start = Date.parse(startAt);
  const end = Date.parse(endAt?.trim() || "") || Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }
  const totalSeconds = Math.floor((end - start) / 1000);
  if (totalSeconds <= 0) {
    return null;
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

function normalizeMeaningfulArtifacts(artifacts: RunArtifactRow[]): RunArtifactRow[] {
  return artifacts.filter((artifact) => {
    const label = typeof artifact.label === "string" ? artifact.label.trim() : "";
    const kind = typeof artifact.kind === "string" ? artifact.kind.trim() : "";
    if (/acceptance/i.test(label)) {
      return false;
    }
    return label !== "" || kind !== "";
  });
}

function stageAccentColor(state: ResearchSurfaceRow["state"]): string {
  switch (state) {
    case "complete":
      return centerBrandSemanticColor("success");
    case "active":
      return centerBrandSemanticColor("info");
    case "failed":
      return centerBrandSemanticColor("error");
    default:
      return "var(--workspace-text-subtle)";
  }
}

function isResearchWorkspacePresentation(detail: RunDetailPayload): boolean {
  if ((detail.submission?.goal?.trim() ?? "") !== "") {
    return true;
  }
  if (typeof window === "undefined") {
    return false;
  }
  return (
    window.location.pathname === "/workspace" || window.location.pathname === "/workspace/"
  );
}

function buildResearchStageRows(detail: RunDetailPayload): ResearchSurfaceRow[] {
  const toolCount = detail.messages.filter((message) => message.kind === "tool").length;
  const assistantCount = detail.messages.filter((message) => message.kind === "assistant").length;
  const meaningfulArtifacts = normalizeMeaningfulArtifacts(detail.artifacts);
  const outputCount = meaningfulArtifacts.length;
  const previewReady =
    (detail.workspaceComputer?.publishedPreviewUrl?.trim() ?? "") !== "" ||
    meaningfulArtifacts.some((artifact) => {
      const target = getWorkspaceArtifactPreviewTarget({
        label: artifact.label,
        navigationUris: artifact.navigationUris,
        navigationPaths: artifact.navigationPaths,
      });
      return Boolean(target.previewUrl);
    });
  const progressHaystack = [
    ...detail.messages
      .filter((message) => message.kind === "progress" || message.kind === "event")
      .map((message) => message.content),
    ...(detail.executionInspection?.phase2Progress.map((entry) => entry.message) ?? []),
  ]
    .join(" ")
    .toLowerCase();
  const hasStarted = detail.messages.some(
    (message) => message.kind === "start" || message.kind === "acknowledge",
  );
  const hasSearchSignal =
    toolCount > 0 || /search|gather|fetch|source material|web/.test(progressHaystack);
  const hasReadSignal =
    assistantCount > 0 || /read|page|source|open/.test(progressHaystack);
  const hasCompareSignal =
    assistantCount > 1 || /compare|evidence|synth|analysis|finding/.test(progressHaystack);
  const hasWriteSignal =
    outputCount > 0 ||
    detail.lifecycleStatus === "completed" ||
    /write|output|summary|draft|result|artifact/.test(progressHaystack);
  const failed =
    detail.lastFailureReason != null ||
    detail.lifecycleStatus === "failed" ||
    detail.lifecycleStatus === "cancelled";

  let activeIndex = 0;
  if (previewReady) {
    activeIndex = 6;
  } else if (hasWriteSignal) {
    activeIndex = 5;
  } else if (hasCompareSignal) {
    activeIndex = 4;
  } else if (hasReadSignal) {
    activeIndex = 3;
  } else if (hasSearchSignal) {
    activeIndex = 2;
  } else if (hasStarted) {
    activeIndex = 1;
  }

  const baseRows: Array<Omit<ResearchSurfaceRow, "state">> = [
    {
      id: "queued",
      label: "Queued",
      detail: "Run accepted and waiting for the research workspace to begin.",
    },
    {
      id: "planning",
      label: "Planning",
      detail: "The agent is turning the question into an approach.",
    },
    {
      id: "searching",
      label: "Searching",
      detail: "The run is looking for relevant sources and starting tool work.",
      ...(toolCount > 0 ? { meta: `${toolCount} operation${toolCount === 1 ? "" : "s"}` } : {}),
    },
    {
      id: "reading",
      label: "Reading sources",
      detail: "The agent is opening material and pulling out relevant detail.",
    },
    {
      id: "comparing",
      label: "Comparing evidence",
      detail: "Findings are being checked against each other before synthesis.",
      ...(assistantCount > 0
        ? { meta: `${assistantCount} research note${assistantCount === 1 ? "" : "s"}` }
        : {}),
    },
    {
      id: "writing",
      label: "Writing output",
      detail: "The result is being assembled into a shareable answer or artifact.",
      ...(outputCount > 0 ? { meta: `${outputCount} output${outputCount === 1 ? "" : "s"}` } : {}),
    },
    {
      id: "rendering",
      label: "Rendering result",
      detail: previewReady
        ? "A live result is available on the right."
        : "The result surface will appear here once previewable output exists.",
      ...(previewReady ? { meta: "Preview available" } : {}),
    },
  ];

  return baseRows.map((row, index) => ({
    ...row,
    state:
      failed && index === activeIndex
        ? "failed"
        : index < activeIndex || (detail.lifecycleStatus === "completed" && index <= activeIndex)
          ? "complete"
          : index === activeIndex
            ? "active"
            : "upcoming",
  }));
}

function formatResearchHeading(detail: RunDetailPayload): string {
  const goal = detail.submission?.goal?.trim() ?? "";
  if (goal !== "") {
    return goal;
  }
  if (detail.lastFailureReason != null) return "Research failed";
  if (detail.lifecycleStatus === "completed") return "Research complete";
  return "Research";
}

function useResearchDevDetailReveal(): boolean {
  const [showDevDetail, setShowDevDetail] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncFromEvent = (event: KeyboardEvent) => {
      setShowDevDetail(event.metaKey || event.ctrlKey);
    };
    const clear = () => setShowDevDetail(false);

    window.addEventListener("keydown", syncFromEvent);
    window.addEventListener("keyup", syncFromEvent);
    window.addEventListener("blur", clear);

    return () => {
      window.removeEventListener("keydown", syncFromEvent);
      window.removeEventListener("keyup", syncFromEvent);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return showDevDetail;
}

function CenterWorkspaceResearchRunPresentation({
  detail,
  runId,
  navigate,
  previewPath,
  onStartNewResearch,
}: {
  detail: RunDetailPayload;
  runId: string;
  navigate?: (pathname: string, search?: string) => void;
  previewPath?: string;
  onStartNewResearch?: () => void;
}) {
  const meaningfulArtifacts = normalizeMeaningfulArtifacts(detail.artifacts);
  const firstPreviewableArtifact = meaningfulArtifacts
    .map((artifact) => ({
      artifact,
      preview: getWorkspaceArtifactPreviewTarget({
        label: artifact.label,
        navigationUris: artifact.navigationUris,
        navigationPaths: artifact.navigationPaths,
      }),
    }))
    .find((entry) => entry.preview.previewUrl);
  const inlinePreviewUrl =
    detail.workspaceComputer?.publishedPreviewUrl?.trim() ||
    firstPreviewableArtifact?.preview.previewUrl ||
    "";
  const inlinePreviewLabel =
    firstPreviewableArtifact?.preview.label ??
    (detail.workspaceComputer?.publishedPreviewUrl ? "Current research result" : undefined);
  const stageRows = buildResearchStageRows(detail);
  const activeStage = stageRows.find((stage) => stage.state === "active" || stage.state === "failed");
  const elapsed = formatElapsed(detail.createdAt, detail.terminalAt ?? detail.updatedAt);
  const hasTechnicalDetails =
    detail.workspaceComputer != null ||
    detail.executionInspection != null ||
    detail.inspectableArtifacts != null ||
    detail.harnessSummary != null ||
    detail.usageSummary != null ||
    detail.usageTurns.length > 0;
  const question = detail.submission?.goal?.trim() ?? "";
  const showDevDetail = useResearchDevDetailReveal();
  const actionCount = detail.messages.filter((message) => message.kind === "tool").length;
  const findingCount = detail.messages.filter((message) => message.kind === "assistant").length;
  const livePreviewWithoutNamedResult =
    inlinePreviewUrl !== "" && meaningfulArtifacts.length === 0 && detail.lastFailureReason == null;
  const heroLabel = question !== "" ? "Research question" : "Research run";
  const researchSignals = [
    actionCount > 0
      ? {
          label: "Actions",
          value: String(actionCount),
          detail: "Visible tool work",
        }
      : null,
    findingCount > 0
      ? {
          label: "Findings",
          value: String(findingCount),
          detail: "Readable research notes",
        }
      : null,
    {
      label: meaningfulArtifacts.length > 0 ? "Outputs" : inlinePreviewUrl !== "" ? "Preview" : "Result",
      value:
        meaningfulArtifacts.length > 0
          ? String(meaningfulArtifacts.length)
          : inlinePreviewUrl !== ""
            ? "Live"
            : "Waiting",
      detail: inlinePreviewUrl !== "" ? "Live result available" : "Still being assembled",
    },
  ].filter((signal): signal is { label: string; value: string; detail: string } => signal != null);

  return (
    <div style={researchHeroStyle}>
      <div style={researchPanelStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "0.9rem",
            flexWrap: "wrap",
            alignItems: "flex-start",
          }}
        >
          <div style={{ display: "grid", gap: "0.55rem", minWidth: 0 }}>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ ...researchStatusPillStyle, color: centerBrandSemanticColor("info") }}>
                {humanizeRuntimeLabel(detail.lifecycleStatus)}
              </span>
              {elapsed ? <span style={researchStatusPillStyle}>{elapsed}</span> : null}
              {activeStage ? <span style={researchStatusPillStyle}>{activeStage.label}</span> : null}
              {showDevDetail && detail.workspaceComputer?.status ? (
                <span style={researchStatusPillStyle}>
                  Workspace {humanizeRuntimeLabel(detail.workspaceComputer.status)}
                </span>
              ) : null}
              {showDevDetail && detail.phase ? (
                <span style={researchStatusPillStyle}>{humanizeRuntimeLabel(detail.phase)}</span>
              ) : null}
            </div>
            <div style={researchLabelStyle}>{heroLabel}</div>
            <h2 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 600, lineHeight: 1.25 }}>
              {formatResearchHeading(detail)}
            </h2>
            <p style={{ ...muted, margin: 0, maxWidth: "58rem" }}>
              {detail.lastFailureReason != null
                ? detail.lastFailureReason.message ?? detail.lastFailureReason.code ?? "The run needs attention before the result is ready."
                : inlinePreviewUrl !== ""
                  ? "The result workspace is live. Use the transcript to follow the research while the output takes shape."
                  : "Watch the stages and research trail on the left while the result takes shape on the right."}
            </p>
          </div>
          <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", alignItems: "center" }}>
            {previewPath && inlinePreviewUrl !== "" ? (
              <WorkspaceButton
                type="button"
                appearance="previewChrome"
                onClick={() =>
                  navigate?.(
                    previewPath,
                    buildWorkspacePreviewSearch({
                      previewUrl: inlinePreviewUrl,
                      label: inlinePreviewLabel ?? "Current research result",
                      fileLinks: firstPreviewableArtifact?.preview.fileLinks ?? [],
                    }),
                  )
                }
              >
                Open preview
              </WorkspaceButton>
            ) : null}
            {onStartNewResearch ? (
              <WorkspaceButton type="button" appearance="previewChrome" onClick={onStartNewResearch}>
                New research
              </WorkspaceButton>
            ) : null}
          </div>
        </div>
        <div style={researchSignalGridStyle}>
          {researchSignals.map((signal) => (
            <div key={signal.label} style={researchSignalCardStyle}>
              <div style={researchLabelStyle}>{signal.label}</div>
              <strong style={{ color: "#e2e8f0", fontSize: "1rem" }}>{signal.value}</strong>
              <span style={{ ...muted, fontSize: "0.8rem" }}>{signal.detail}</span>
            </div>
          ))}
        </div>
      </div>

      <WorkspacePersistedColumnSplit
        storageKey="research-surface"
        initialSizes={[46, 54]}
        minWidths={[320, 320]}
        contentPanel="right"
        primaryPanel="right"
        collapseSupportingBelowPx={720}
        leftPanel={
          <div style={{ display: "grid", gap: "0.7rem", minHeight: 0 }}>
            <section style={researchPanelStyle}>
              <div style={researchLabelStyle}>Research timeline</div>
              <div style={{ ...researchTimelineGridStyle, marginTop: "0.75rem" }}>
                {stageRows.map((row) => (
                  <div key={row.id} style={researchStageCardStyle}>
                    <span
                      style={{
                        width: "0.52rem",
                        height: "0.52rem",
                        borderRadius: "999px",
                        background: stageAccentColor(row.state),
                        flexShrink: 0,
                        marginTop: "0.28rem",
                      }}
                    />
                    <div style={{ display: "grid", gap: "0.16rem", minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                        <strong style={{ color: "#e2e8f0", fontSize: "0.86rem" }}>{row.label}</strong>
                        <span style={{ ...muted, fontSize: "0.74rem" }}>
                          {row.state === "complete"
                            ? "Done"
                            : row.state === "active"
                              ? "Now"
                              : row.state === "failed"
                                ? "Stopped"
                                : "Later"}
                        </span>
                      </div>
                      <p style={{ ...muted, margin: 0, fontSize: "0.82rem" }}>{row.detail}</p>
                    </div>
                    {row.meta ? (
                      <span style={{ ...researchStatusPillStyle, width: "fit-content", fontSize: "0.72rem" }}>
                        {row.meta}
                      </span>
                    ) : (
                      <span
                        style={{
                          ...muted,
                          fontSize: "0.74rem",
                          alignSelf: "center",
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section style={{ ...researchPanelStyle, minHeight: 0, display: "grid", gridTemplateRows: "auto minmax(0, 1fr)" }}>
              <div style={researchLabelStyle}>Research trail</div>
              <CenterWorkspaceRunLiveStrip
                runId={runId}
                tenantId={detail.tenantId}
                presentation="research"
                question={question}
              />
            </section>
          </div>
        }
        rightPanel={
          <section style={researchPreviewShellStyle}>
            <div style={researchPreviewHeaderStyle}>
              <div style={{ display: "grid", gap: "0.25rem" }}>
                <div style={researchLabelStyle}>Live result</div>
                <strong style={{ color: "#e2e8f0", fontSize: "0.96rem" }}>
                  {inlinePreviewUrl !== "" ? "Current result" : "Result is being assembled"}
                </strong>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                {inlinePreviewUrl !== "" ? (
                  <span style={researchStatusPillStyle}>Live workspace</span>
                ) : (
                  <span style={researchStatusPillStyle}>Waiting for output</span>
                )}
                {showDevDetail && inlinePreviewUrl !== "" ? (
                  <span style={researchStatusPillStyle}>Preview host visible</span>
                ) : null}
              </div>
              {previewPath && inlinePreviewUrl !== "" ? (
                <WorkspaceButton
                  type="button"
                  appearance="previewChrome"
                  onClick={() =>
                    navigate?.(
                      previewPath,
                      buildWorkspacePreviewSearch({
                        previewUrl: inlinePreviewUrl,
                        label: inlinePreviewLabel ?? "Current research result",
                        fileLinks: firstPreviewableArtifact?.preview.fileLinks ?? [],
                      }),
                    )
                  }
                >
                  Open full preview
                </WorkspaceButton>
              ) : null}
            </div>
            {showDevDetail ? (
              <div style={researchPreviewBarStyle}>
                <span style={{ ...muted, margin: 0, fontSize: "0.78rem" }}>Preview</span>
                <input
                  aria-label="Research preview address"
                  readOnly
                  value={inlinePreviewUrl !== "" ? inlinePreviewUrl : "Waiting for a previewable result"}
                  style={addressInputStyle}
                />
                {inlinePreviewUrl !== "" ? (
                  <a
                    href={inlinePreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${WORKSPACE_NAV_LINK_CLASS} no-underline`}
                  >
                    Open in tab
                  </a>
                ) : (
                  <span style={{ ...muted, fontSize: "0.78rem" }}>Assembling</span>
                )}
              </div>
            ) : null}
            {inlinePreviewUrl !== "" ? (
              <div style={{ display: "grid", gap: "0.75rem", padding: "0.85rem" }}>
                {livePreviewWithoutNamedResult ? (
                  <div style={researchNoticeStyle}>
                    <strong style={{ color: "#e2e8f0", fontSize: "0.9rem" }}>
                      The workspace is live, but the research result has not surfaced here yet.
                    </strong>
                    <p style={{ ...muted, margin: 0, fontSize: "0.82rem" }}>
                      You can watch the research trail on the left while this column catches up. A live preview alone does not mean the run has produced a finished result.
                    </p>
                  </div>
                ) : null}
                <div style={{ minHeight: "28rem" }}>
                  <iframe
                    key={inlinePreviewUrl}
                    title="Research result preview"
                    src={inlinePreviewUrl}
                    sandbox="allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
                    style={researchPreviewFrameStyle}
                  />
                </div>
              </div>
            ) : (
              <div style={researchPreviewPlaceholderStyle}>
                <p style={{ margin: 0, color: "#e2e8f0" }}>
                  The result surface will appear here as soon as the run produces a previewable page, space, topic, or tab inside the workspace.
                </p>
                {meaningfulArtifacts.length > 0 ? (
                  <div style={{ display: "grid", gap: "0.65rem" }}>
                    {meaningfulArtifacts.map((artifact, index) => {
                      const label =
                        typeof artifact.label === "string" && artifact.label.trim() !== ""
                          ? artifact.label
                          : humanizeRuntimeLabel(typeof artifact.kind === "string" ? artifact.kind : "output");
                      const artifactPreview = getWorkspaceArtifactPreviewTarget({
                        label: artifact.label,
                        navigationUris: artifact.navigationUris,
                        navigationPaths: artifact.navigationPaths,
                      });
                      return (
                        <div key={`research-output-${index}`} style={researchOutputCardStyle}>
                          <strong style={{ color: "#e2e8f0" }}>{label}</strong>
                          <span style={{ ...muted, fontSize: "0.82rem" }}>
                            {artifactPreview.state === "files_only"
                              ? "Files are ready, but there is no live preview yet."
                              : artifactPreview.state === "non_previewable"
                                ? "This output is not previewable in the live result column."
                                : "Preview target is available."}
                          </span>
                          {typeof artifact.failureMessage === "string" && artifact.failureMessage.trim() ? (
                            <span style={{ color: centerBrandSemanticColor("error"), fontSize: "0.82rem" }}>
                              {artifact.failureMessage}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        }
        rightEmpty={<WorkspaceListEmptyState>Waiting for the result surface.</WorkspaceListEmptyState>}
      />

      {hasTechnicalDetails ? (
        <details style={{ ...researchPanelStyle, paddingTop: "0.8rem" }}>
          <summary style={{ cursor: "pointer", color: "#cbd5e1" }}>
            Debug and low-level details {showDevDetail ? "(shown in header)" : "(hold Meta or Ctrl for technical badges)"}
          </summary>
          <div style={{ marginTop: "0.8rem", display: "grid", gap: "0.7rem" }}>
            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.3rem 0.85rem",
                margin: 0,
                fontSize: "0.88rem",
              }}
            >
              <dt style={muted}>Run id</dt>
              <dd style={{ margin: 0 }}>{detail.durableRunId ?? "—"}</dd>
              <dt style={muted}>Status</dt>
              <dd style={{ margin: 0 }}>{detail.lifecycleStatus ?? "—"}</dd>
              <dt style={muted}>Phase</dt>
              <dd style={{ margin: 0 }}>{detail.phase ?? "—"}</dd>
              <dt style={muted}>Model</dt>
              <dd style={{ margin: 0 }}>
                {[detail.usageSummary?.model ?? detail.harnessSummary?.model, detail.usageSummary?.provider ?? detail.harnessSummary?.provider]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
              <dt style={muted}>Workspace runtime</dt>
              <dd style={{ margin: 0 }}>
                {detail.workspaceComputer?.summary ??
                  detail.executionInspection?.summary ??
                  detail.inspectableArtifacts?.openClawExecutionTarget?.detail ??
                  "—"}
              </dd>
            </dl>
            {detail.workspaceComputer?.lastFailureLogTail ? (
              <div>
                <div style={{ ...muted, fontSize: "0.78rem", marginBottom: "0.25rem" }}>
                  Last failure logs
                </div>
                <pre style={{ ...scrollStyle, margin: 0, whiteSpace: "pre-wrap" }}>
                  {detail.workspaceComputer.lastFailureLogTail}
                </pre>
              </div>
            ) : null}
            {detail.inspectableArtifacts?.promptSession ? renderInspectableSession("Prompt session", detail.inspectableArtifacts.promptSession) : null}
            {detail.inspectableArtifacts?.worldnewsSessions?.fetch ? renderInspectableSession("Fetch session", detail.inspectableArtifacts.worldnewsSessions.fetch) : null}
            {detail.inspectableArtifacts?.worldnewsSessions?.jokes ? renderInspectableSession("Jokes session", detail.inspectableArtifacts.worldnewsSessions.jokes) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/**
 * TRF-030/031: loads one persisted Center run from the configured API boundary (`center_runs`).
 */
export function CenterWorkspaceRunDetail({
  runId,
  navigate,
  previewPath,
  onStartNewResearch,
}: {
  runId: string;
  navigate?: (pathname: string, search?: string) => void;
  previewPath?: string;
  onStartNewResearch?: () => void;
}) {
  const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  if (!hasClerk) {
    return (
      <p style={{ ...muted, margin: 0 }}>
        Run detail requires Clerk session. Set <code style={{ color: "#cbd5e1" }}>VITE_CLERK_PUBLISHABLE_KEY</code>.
      </p>
    );
  }
  return (
    <CenterWorkspaceRunDetailInner
      runId={runId}
      navigate={navigate}
      previewPath={previewPath}
      onStartNewResearch={onStartNewResearch}
    />
  );
}

function CenterWorkspaceRunDetailInner({
  runId,
  navigate,
  previewPath,
  onStartNewResearch,
}: {
  runId: string;
  navigate?: (pathname: string, search?: string) => void;
  previewPath?: string;
  onStartNewResearch?: () => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const query = useActionQuery<
    "center.workspace.runs.get",
    { durableRunId: string },
    RunDetailPayload
  >(
    "center.workspace.runs.get",
    { durableRunId: runId },
    {
      enabled: isAuthReady && isAuthenticated && runId.trim() !== "",
    }
  );

  if (!isAuthReady) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="run-detail"
        initialSizes={[46, 54]}
        minWidths={[320, 320]}
        listTitle="Run"
        detailTitle="Output"
        label="Loading session."
      />
    );
  }
  if (!isAuthenticated) {
    return <p style={{ ...muted, margin: 0 }}>Sign in to view this run.</p>;
  }

  if (query.isLoading) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="run-detail"
        initialSizes={[46, 54]}
        minWidths={[320, 320]}
        listTitle="Run"
        detailTitle="Output"
        label="Loading run."
      />
    );
  }
  if (query.error) {
    return <WorkspaceErrorToast actionName="workspace.runs.detail" message={query.error.message} />;
  }

  const d = query.data;
  if (d == null) {
    return <WorkspaceErrorToast actionName="workspace.runs.detail" message="Run not found." />;
  }
  const sub = d.submission;
  const harness = d.harnessSummary;
  const usage = d.usageSummary;
  const usageTurns = Array.isArray(d.usageTurns) ? d.usageTurns : [];
  const workspaceRuntime = d.workspaceComputer;
  const inspectableArtifacts = d.inspectableArtifacts;
  const executionInspection = d.executionInspection;
  const workspaceRuntimePreviewEndpoint = formatWorkspaceRuntimePreviewEndpoint(workspaceRuntime);
  const useResearchPresentation = isResearchWorkspacePresentation(d);

  if (useResearchPresentation) {
    return (
      <CenterWorkspaceResearchRunPresentation
        detail={d}
        runId={runId}
        navigate={navigate}
        previewPath={previewPath}
        onStartNewResearch={onStartNewResearch}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
      {previewPath ? (
        <WorkspaceButton type="button" appearance="previewChrome" onClick={() => navigate?.(previewPath, "")}>
          Open workspace preview
        </WorkspaceButton>
      ) : null}
      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "0.2rem 0.85rem",
          margin: 0,
          fontSize: "0.9rem",
        }}
      >
        <dt style={muted}>Status</dt>
        <dd style={{ margin: 0 }}>{d.lifecycleStatus ?? "—"}</dd>
        <dt style={muted}>Phase</dt>
        <dd style={{ margin: 0 }}>{d.phase ?? "—"}</dd>
        <dt style={muted}>Terminal</dt>
        <dd style={{ margin: 0 }}>{d.terminalAt ?? "—"}</dd>
        <dt style={muted}>Updated</dt>
        <dd style={{ margin: 0 }}>{d.updatedAt ?? "—"}</dd>
      </dl>

      {d.lastFailureReason != null && (
        <div style={sectionStyle}>
          <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Failure</div>
          <div style={{ fontSize: "0.88rem" }}>
            {d.lastFailureReason.message ?? d.lastFailureReason.code ?? "—"}
          </div>
        </div>
      )}

      {workspaceRuntime != null ? (
        <div style={sectionStyle}>
          <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Workspace runtime</div>
          <div style={scrollStyle}>
            <div style={{ color: "#e2e8f0", marginBottom: "0.45rem" }}>{workspaceRuntime.summary ?? "—"}</div>
            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.3rem 0.85rem",
                margin: 0,
              }}
            >
              <dt style={muted}>Status</dt>
              <dd style={{ margin: 0 }}>{workspaceRuntime.status ?? "—"}</dd>
              <dt style={muted}>Runner</dt>
              <dd style={{ margin: 0 }}>
                {workspaceRuntime.runnerHandle ?? workspaceRuntime.runnerKind ?? "—"}
                {workspaceRuntime.runnerHandle && workspaceRuntime.runnerKind ? ` · ${workspaceRuntime.runnerKind}` : ""}
              </dd>
              <dt style={muted}>Process / container</dt>
              <dd style={{ margin: 0 }}>
                {workspaceRuntime.processId != null || workspaceRuntime.containerId ? (
                  <>
                    {workspaceRuntime.processId != null ? `pid ${workspaceRuntime.processId}` : "pid —"}
                    {workspaceRuntime.containerId ? ` · ${workspaceRuntime.containerId}` : ""}
                  </>
                ) : (
                  "—"
                )}
              </dd>
              <dt style={muted}>Preview</dt>
              <dd style={{ margin: 0 }}>{workspaceRuntimePreviewEndpoint ?? "—"}</dd>
              <dt style={muted}>Launch / claim</dt>
              <dd style={{ margin: 0 }}>
                {workspaceRuntime.launchRequestedAt ?? "—"}
                {workspaceRuntime.claimedAt ? ` · ${workspaceRuntime.claimedAt}` : ""}
              </dd>
              <dt style={muted}>Heartbeat / keepalive</dt>
              <dd style={{ margin: 0 }}>
                {workspaceRuntime.lastHeartbeatAt ?? "—"}
                {workspaceRuntime.lastKeepaliveAt ? ` · ${workspaceRuntime.lastKeepaliveAt}` : ""}
              </dd>
              <dt style={muted}>Idle expires</dt>
              <dd style={{ margin: 0 }}>{workspaceRuntime.idleExpiresAt ?? "—"}</dd>
              <dt style={muted}>Failure / shutdown</dt>
              <dd style={{ margin: 0 }}>
                {workspaceRuntime.lastFailureMessage ??
                  workspaceRuntime.lastShutdownReason ??
                  workspaceRuntime.lastFailureAt ??
                  workspaceRuntime.lastShutdownAt ??
                  "—"}
              </dd>
            </dl>
            {workspaceRuntime.lastFailureLogTail ? (
              <details style={{ marginTop: "0.45rem" }}>
                <summary style={{ cursor: "pointer", color: "#e2e8f0" }}>Last failure logs</summary>
                <pre style={{ ...scrollStyle, margin: "0.45rem 0 0", whiteSpace: "pre-wrap" }}>
                  {workspaceRuntime.lastFailureLogTail}
                </pre>
              </details>
            ) : null}
          </div>
        </div>
      ) : null}

      {inspectableArtifacts != null ? (
        <div style={sectionStyle}>
          <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>OpenClaw inspection</div>
          <div style={scrollStyle}>
            {inspectableArtifacts.openClawExecutionTarget != null ? (
              <div style={{ marginBottom: "0.45rem" }}>
                <div style={{ color: "#e2e8f0" }}>
                  {inspectableArtifacts.openClawExecutionTarget.kind}
                  {inspectableArtifacts.openClawExecutionTarget.workspaceId
                    ? ` · ${inspectableArtifacts.openClawExecutionTarget.workspaceId}`
                    : ""}
                </div>
                <div style={muted}>{inspectableArtifacts.openClawExecutionTarget.detail}</div>
              </div>
            ) : null}
            {renderInspectableSession("Prompt session", inspectableArtifacts.promptSession)}
            {inspectableArtifacts.worldnewsSessions != null ? (
              <>
                {renderInspectableSession("Fetch session", inspectableArtifacts.worldnewsSessions.fetch)}
                {renderInspectableSession("Jokes session", inspectableArtifacts.worldnewsSessions.jokes)}
              </>
            ) : null}
            {inspectableArtifacts.rawAgentJson !== undefined ? (
              <details style={{ marginTop: "0.45rem" }}>
                <summary style={{ cursor: "pointer", color: "#e2e8f0" }}>Agent JSON</summary>
                <pre style={{ ...scrollStyle, margin: "0.45rem 0 0", whiteSpace: "pre-wrap" }}>
                  {JSON.stringify(inspectableArtifacts.rawAgentJson, null, 2)}
                </pre>
              </details>
            ) : null}
          </div>
        </div>
      ) : null}

      {executionInspection != null ? (
        <div style={sectionStyle}>
          <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Detached execution</div>
          <div style={scrollStyle}>
            <div style={{ color: "#e2e8f0", marginBottom: "0.45rem" }}>{executionInspection.summary}</div>
            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.3rem 0.85rem",
                margin: 0,
              }}
            >
              <dt style={muted}>Execution kind</dt>
              <dd style={{ margin: 0 }}>{executionInspection.executionKind}</dd>
              <dt style={muted}>Heartbeat</dt>
              <dd style={{ margin: 0 }}>
                {executionInspection.heartbeatStatus}
                {executionInspection.heartbeatAt ? ` · ${executionInspection.heartbeatAt}` : ""}
              </dd>
              <dt style={muted}>Handle / owner</dt>
              <dd style={{ margin: 0 }}>
                {executionInspection.handle ?? "—"}
                {executionInspection.owner ? ` · ${executionInspection.owner}` : ""}
              </dd>
              <dt style={muted}>PID / state</dt>
              <dd style={{ margin: 0 }}>
                {executionInspection.pid ?? "—"}
                {executionInspection.executionState ? ` · ${executionInspection.executionState}` : ""}
              </dd>
              <dt style={muted}>Started / updated</dt>
              <dd style={{ margin: 0 }}>
                {executionInspection.startedAt ?? "—"}
                {executionInspection.updatedAt ? ` · ${executionInspection.updatedAt}` : ""}
              </dd>
            </dl>
            {executionInspection.phase2Progress.length > 0 ? (
              <div style={{ marginTop: "0.55rem" }}>
                <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Progress log</div>
                <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
                  {executionInspection.phase2Progress.map((entry, index) => (
                    <li key={`${entry.at}-${index}`} style={{ marginBottom: "0.45rem" }}>
                      <span style={{ color: centerBrandSemanticColor("info") }}>{entry.at}</span>
                      <div style={{ marginTop: "0.15rem", color: "#e2e8f0" }}>{entry.message}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {sub != null && (
        <div style={sectionStyle}>
          <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Prompt</div>
          <p style={{ margin: "0 0 0.35rem", fontSize: "0.9rem" }}>{sub.goal}</p>
          <p style={{ ...muted, margin: 0, fontSize: "0.8rem" }}>
            {sub.workspaceFileIds.length} files ·{" "}
            <code style={{ color: "#cbd5e1" }}>{sub.workspaceId}</code>
          </p>
        </div>
      )}

      <div style={sectionStyle}>
        <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Harness / usage</div>
        <div style={scrollStyle}>
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "0.35rem 1rem",
              margin: 0,
            }}
          >
            <dt style={muted}>Harness</dt>
            <dd style={{ margin: 0 }}>{harness?.label ?? harness?.harnessKind ?? "—"}</dd>
            <dt style={muted}>Workflow</dt>
            <dd style={{ margin: 0 }}>
              {harness?.workflowFamilyId ?? "—"}
              {harness?.promptBundleVersionId ? ` · ${harness.promptBundleVersionId}` : ""}
            </dd>
            <dt style={muted}>Model / provider</dt>
            <dd style={{ margin: 0 }}>
              {[usage?.model ?? harness?.model, usage?.provider ?? harness?.provider]
                .filter(Boolean)
                .join(" · ") || "—"}
            </dd>
            <dt style={muted}>Tokens</dt>
            <dd style={{ margin: 0 }}>
              {usage != null
                ? `${usage.promptTokens} prompt · ${usage.completionTokens} completion`
                : "No persisted usage summary yet."}
            </dd>
            <dt style={muted}>Cost / calls</dt>
            <dd style={{ margin: 0 }}>
              {usage != null
                ? `${formatUsd(usage.estimatedCostUsd)} · ${usage.providerCallCount} provider call(s)`
                : "—"}
            </dd>
            <dt style={muted}>Cache</dt>
            <dd style={{ margin: 0 }}>
              {usage != null
                ? `${usage.cacheHitCount} hit · ${usage.cacheMissCount} miss · ${usage.turnCount} turn(s)`
                : "—"}
            </dd>
          </dl>

          {usageTurns.length > 0 ? (
            <div style={{ marginTop: "0.55rem" }}>
              <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Turns</div>
              <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
                {usageTurns.map((turn, index) => (
                  <li key={`${turn.at ?? "turn"}-${index}`} style={{ marginBottom: "0.4rem" }}>
                    <span style={{ color: "#e2e8f0" }}>{turn.label ?? `Turn ${index + 1}`}</span>
                    <span style={muted}>
                      {" "}
                      · {turn.promptTokens}/{turn.completionTokens} tokens · {formatUsd(turn.estimatedCostUsd)} ·{" "}
                      {turn.cacheHit ? "cache hit" : "provider call"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      <CenterWorkspaceRunLiveStrip runId={runId} tenantId={d.tenantId} />

      <div style={sectionStyle}>
        <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Messages</div>
        <div style={scrollStyle} aria-label="Run messages">
          {d.messages.length === 0 ? (
            <span style={muted}>No messages.</span>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
              {d.messages.map((m, i) => (
                <li key={i} style={{ marginBottom: "0.5rem" }}>
                  <span style={{ color: centerBrandSemanticColor("info") }}>{m.kind}</span>
                  {m.at != null ? (
                    <span style={muted}> · {m.at}</span>
                  ) : null}
                  {m.content ? (
                    <div style={{ marginTop: "0.2rem", color: "#e2e8f0" }}>
                      {formatShortContent(m.content)}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.78rem" }}>Artifacts</div>
        <div style={scrollStyle} aria-label="Run artifacts">
          {d.artifacts.length === 0 ? (
            <span style={muted}>No artifacts.</span>
          ) : (
            <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
              {d.artifacts.map((a, i) => {
                const label =
                  typeof a.label === "string" ? a.label : String(a.artifactId ?? "artifact");
                const st = persistenceLabel(a.persistenceStatus);
                const uris = stringArrayFromUnknown(a.navigationUris);
                const paths = stringArrayFromUnknown(a.navigationPaths);
                const artifactPreview = getWorkspaceArtifactPreviewTarget({
                  label: a.label,
                  navigationUris: a.navigationUris,
                  navigationPaths: a.navigationPaths,
                });
                return (
                  <li key={i} style={{ marginBottom: "0.5rem" }}>
                    <span style={{ color: "#e2e8f0" }}>{label}</span>
                    {typeof a.kind === "string" ? (
                      <span style={muted}> · {a.kind}</span>
                    ) : null}
                    <span style={{ color: persistenceColor(st), marginLeft: "0.35rem" }}>
                      [{st}]
                    </span>
                    <div style={{ marginTop: "0.25rem", display: "flex", flexWrap: "wrap", gap: "0.35rem 0.5rem" }}>
                      {previewPath && artifactPreview.previewUrl ? (
                        <WorkspaceButton
                          type="button"
                          appearance="previewChrome"
                          onClick={() =>
                            navigate?.(
                              previewPath,
                              buildWorkspacePreviewSearch({
                                previewUrl: artifactPreview.previewUrl,
                                label: artifactPreview.label ?? label,
                                fileLinks: artifactPreview.fileLinks,
                              }),
                            )
                          }
                        >
                          Preview in Center
                        </WorkspaceButton>
                      ) : null}
                      {artifactPreview.state === "files_only" ? (
                        <span style={previewStateStyle}>Files only</span>
                      ) : null}
                      {artifactPreview.state === "non_previewable" ? (
                        <span style={previewStateStyle}>Non-previewable</span>
                      ) : null}
                    </div>
                    {uris.length > 0 ? (
                      <div style={{ marginTop: "0.25rem", display: "flex", flexWrap: "wrap", gap: "0.35rem 0.65rem" }}>
                        {uris.map((u, j) => (
                          <span key={`u-${j}`}>
                            {looksLikeHttpUrl(u) ? (
                              <a
                                href={u}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: centerBrandSemanticColor("info"), fontSize: "0.85rem", wordBreak: "break-all" }}
                              >
                                {u}
                              </a>
                            ) : (
                              <span style={{ color: "#94a3b8", fontSize: "0.85rem", wordBreak: "break-all" }}>
                                {u}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {paths.length > 0 ? (
                      <div
                        style={{
                          marginTop: "0.2rem",
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                          fontSize: "0.78rem",
                          color: "#64748b",
                          wordBreak: "break-all",
                        }}
                      >
                        {paths.map((p, k) => (
                          <div key={`p-${k}`}>
                            {looksLikeHttpUrl(p) ? (
                              <a
                                href={p}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: "#64748b" }}
                              >
                                {p}
                              </a>
                            ) : (
                              p
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {typeof a.failureMessage === "string" && a.failureMessage.trim() ? (
                      <div style={{ marginTop: "0.2rem", color: centerBrandSemanticColor("error"), fontSize: "0.85rem" }}>
                        {a.failureMessage}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
